"use client";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Pencil, Plus, Trash2, Wand2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { findConflicts, roundRobin, scheduleRounds, type Conflict, type PlayerIdentity } from "@/lib/schedule";
import { dateLabel, timeLabel, toLocalInput } from "@/lib/format";
import { isDate, isTime } from "@/lib/csv";
import type { Game, GameStatus } from "@/lib/types";
import type { TabProps } from "./useLeagueAdmin";
import { Badge, Button, Card, Empty, Field, Input, Notice, Select, Textarea } from "../ui";
import AdvancedGate from "./AdvancedGate";
import CsvImport from "./CsvImport";

export default function ScheduleTab({ data, reload }: TabProps) {
  const { league, teams, games, venues } = data;
  const advanced = league.tier === "advanced";
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "TBD";
  const [editing, setEditing] = useState<Game | null>(null);

  // Conflict warnings look across every league this commissioner runs, so a
  // player on teams in two leagues is caught too.
  const [others, setOthers] = useState<{ games: Game[]; players: PlayerIdentity[]; teamNames: Record<string, string> }>({ games: [], players: [], teamNames: {} });
  useEffect(() => {
    if (!advanced) return;
    (async () => {
      const supabase = supabaseBrowser();
      const { data: mine } = await supabase.from("leagues").select("id").eq("owner_id", league.owner_id).neq("id", league.id);
      const ids = (mine ?? []).map((l) => l.id);
      if (!ids.length) return;
      const [g, p, t] = await Promise.all([
        supabase.from("games").select("*").in("league_id", ids).gte("start_at", new Date(Date.now() - 86400_000).toISOString()),
        supabase.from("players").select("id, team_id, first_name, last_name, email").in("league_id", ids),
        supabase.from("teams").select("id, name").in("league_id", ids),
      ]);
      setOthers({
        games: (g.data ?? []) as Game[],
        players: (p.data ?? []) as PlayerIdentity[],
        teamNames: Object.fromEntries((t.data ?? []).map((x) => [x.id, x.name])),
      });
    })();
  }, [advanced, league.id, league.owner_id]);

  const conflicts: Conflict[] = useMemo(() => {
    if (!advanced) return [];
    const ownIds = new Set(games.map((g) => g.id));
    const all = findConflicts([...games, ...others.games], [...data.players, ...others.players], (id) => teamName(id) !== "TBD" ? teamName(id) : others.teamNames[id ?? ""] ?? "another team");
    // Only show conflicts that involve at least one game in this league.
    return all.filter((c) => c.gameIds.some((id) => ownIds.has(id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advanced, games, data.players, others]);
  const conflictGames = new Set(conflicts.flatMap((c) => c.gameIds));

  async function importSchedule(rows: Record<string, string>[]): Promise<string> {
    const tByName = new Map(teams.map((t) => [t.name.toLowerCase(), t.id]));
    const vByName = new Map(venues.map((v) => [v.name.toLowerCase(), v.id]));
    const issues: string[] = [];
    const inserts = rows.flatMap((r, i) => {
      const row = i + 2;
      const home = tByName.get((r.home ?? "").toLowerCase());
      const away = tByName.get((r.away ?? "").toLowerCase());
      if (!isDate(r.date)) { issues.push(`Row ${row}: date "${r.date}" should look like 2027-01-12.`); return []; }
      if (!isTime(r.time)) { issues.push(`Row ${row}: time "${r.time}" should look like 18:30.`); return []; }
      if (!home || !away) { issues.push(`Row ${row}: team "${!home ? r.home : r.away}" doesn't exist.`); return []; }
      if (home === away) { issues.push(`Row ${row}: a team can't play itself.`); return []; }
      const venue = r.venue ? vByName.get(r.venue.toLowerCase()) : null;
      if (r.venue && !venue) issues.push(`Row ${row}: venue "${r.venue}" doesn't exist; game added without a venue.`);
      const [y, m, d] = r.date.split("-").map(Number);
      const [hh, mm] = r.time.split(":").map(Number);
      return [{ league_id: league.id, home_team_id: home, away_team_id: away, venue_id: venue ?? null, court: r.court ?? "", start_at: new Date(y, m - 1, d, hh, mm).toISOString() }];
    });
    if (inserts.length) {
      const { error } = await supabaseBrowser().from("games").insert(inserts);
      if (error) throw new Error(error.message);
    }
    await reload();
    return [`Imported ${inserts.length} of ${rows.length} games.`, ...issues].join("\n");
  }

  const regular = games.filter((g) => !g.is_playoff);

  return (
    <div className="space-y-6">
      {advanced && conflicts.length > 0 && (
        <Card title={<span className="flex items-center gap-2 text-red-700"><AlertTriangle className="h-5 w-5" /> {conflicts.length} schedule conflict{conflicts.length > 1 ? "s" : ""}</span>}>
          <ul className="space-y-1 text-sm">
            {conflicts.map((c, i) => {
              const g = [...games, ...others.games].filter((x) => c.gameIds.includes(x.id));
              return (
                <li key={i} className="flex flex-wrap gap-2">
                  <Badge tone="red">{c.kind}</Badge> {c.message}
                  <span className="text-slate-500">({g.map((x) => `${teamName(x.away_team_id) !== "TBD" ? teamName(x.away_team_id) : others.teamNames[x.away_team_id ?? ""] ?? "?"} at ${teamName(x.home_team_id) !== "TBD" ? teamName(x.home_team_id) : others.teamNames[x.home_team_id ?? ""] ?? "?"}, ${dateLabel(x.start_at, league.timezone)} ${timeLabel(x.start_at, league.timezone)}`).join(" / ")})</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <AddGame data={data} reload={reload} />
        <Card title={<span className="flex items-center gap-2"><Wand2 className="h-4 w-4" /> Schedule builder</span>}>
          <AdvancedGate league={league} feature="The schedule builder">
            <Generator data={data} reload={reload} />
          </AdvancedGate>
        </Card>
      </div>

      {editing && <GameEditor key={editing.id} game={editing} data={data} reload={reload} onDone={() => setEditing(null)} />}

      <Card title={`Regular season (${regular.length} games)`} action={!advanced ? <span className="text-xs text-slate-500">Conflict warnings come with Advanced</span> : conflicts.length === 0 && regular.length > 0 ? <Badge tone="green">No conflicts</Badge> : null}>
        {regular.length === 0 ? <Empty>No games yet. Add one, or build the whole season at once.</Empty> : (
          <div className="overflow-x-auto">
            <table className="stat-table">
              <thead><tr><th>Date</th><th>Time</th><th>Away</th><th>Home</th><th>Venue</th><th>Status</th><th /></tr></thead>
              <tbody>
                {regular.map((g) => (
                  <tr key={g.id} className={conflictGames.has(g.id) ? "bg-red-50" : ""}>
                    <td>{dateLabel(g.start_at, league.timezone)}</td>
                    <td>{timeLabel(g.start_at, league.timezone)}</td>
                    <td>{teamName(g.away_team_id)}</td>
                    <td>{teamName(g.home_team_id)}</td>
                    <td className="text-xs">{venues.find((v) => v.id === g.venue_id)?.name}{g.court && ` · ${g.court}`}</td>
                    <td>
                      <Badge tone={g.status === "final" ? "slate" : g.status === "scheduled" ? "blue" : "amber"}>{g.status}</Badge>
                      {g.status === "final" && <span className="ml-1 text-xs">{g.away_score}-{g.home_score}</span>}
                      {conflictGames.has(g.id) && <AlertTriangle className="ml-1 inline h-4 w-4 text-red-600" />}
                    </td>
                    <td className="text-right">
                      <button className="p-1 text-slate-500 hover:text-ink" onClick={() => setEditing(g)} title="Edit, postpone, cancel or forfeit"><Pencil className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Import a schedule from a spreadsheet">
        <AdvancedGate league={league} feature="Spreadsheet import">
          <CsvImport kind="schedule" importRows={importSchedule} />
        </AdvancedGate>
      </Card>
    </div>
  );
}

function AddGame({ data, reload }: TabProps) {
  const { league, teams, venues } = data;
  const [f, setF] = useState({ home: "", away: "", when: "", venue: "", court: "", minutes: "60" });
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  async function add() {
    if (!f.home || !f.away || !f.when) return setMsg({ tone: "error", text: "Pick both teams and a date and time." });
    if (f.home === f.away) return setMsg({ tone: "error", text: "A team can't play itself." });
    const { error } = await supabaseBrowser().from("games").insert({
      league_id: league.id, home_team_id: f.home, away_team_id: f.away, start_at: new Date(f.when).toISOString(),
      venue_id: f.venue || null, court: f.court, duration_minutes: Number(f.minutes) || 60,
    });
    if (error) return setMsg({ tone: "error", text: error.message });
    setMsg({ tone: "success", text: "Game added." });
    await reload();
  }
  return (
    <Card title={<span className="flex items-center gap-2"><Plus className="h-4 w-4" /> Add a game</span>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Away team"><Select value={f.away} onChange={(e) => setF({ ...f, away: e.target.value })}><option value="">Choose…</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
        <Field label="Home team"><Select value={f.home} onChange={(e) => setF({ ...f, home: e.target.value })}><option value="">Choose…</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
        <Field label="Date and time (your time)"><Input type="datetime-local" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} /></Field>
        <Field label="Length (minutes)"><Input type="number" value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} /></Field>
        <Field label="Venue"><Select value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })}><option value="">None</option>{venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</Select></Field>
        <Field label="Court or field"><Input value={f.court} onChange={(e) => setF({ ...f, court: e.target.value })} /></Field>
      </div>
      <div className="mt-3 flex items-center gap-3"><Button onClick={add}>Add game</Button>{msg && <Notice tone={msg.tone}>{msg.text}</Notice>}</div>
    </Card>
  );
}

function Generator({ data, reload }: TabProps) {
  const { league, teams, venues } = data;
  const [firstDate, setFirstDate] = useState("");
  const [minutes, setMinutes] = useState("60");
  const [twice, setTwice] = useState(false);
  const [slots, setSlots] = useState([{ time: "18:30", venueId: venues[0]?.id ?? "", court: venues[0]?.courts.split(",")[0]?.trim() ?? "" }]);
  const [msg, setMsg] = useState<{ tone: "error" | "success" | "info"; text: string } | null>(null);

  const rounds = useMemo(() => {
    const r = roundRobin(teams.map((t) => t.id));
    return twice ? [...r, ...r.map((pairs) => pairs.map(([h, a]) => [a, h] as [string, string]))] : r;
  }, [teams, twice]);
  const preview = firstDate ? scheduleRounds(rounds, firstDate, slots.map((s) => ({ ...s, venueId: s.venueId || null })), Number(minutes) || 60) : [];

  async function create() {
    if (teams.length < 2) return setMsg({ tone: "error", text: "Add at least two teams first." });
    if (!firstDate) return setMsg({ tone: "error", text: "Pick the first game day." });
    if (!confirm(`Create ${preview.length} games over ${rounds.length} weeks?`)) return;
    const { error } = await supabaseBrowser().from("games").insert(preview.map((g) => ({ ...g, league_id: league.id, duration_minutes: Number(minutes) || 60 })));
    if (error) return setMsg({ tone: "error", text: error.message });
    setMsg({ tone: "success", text: `Created ${preview.length} games. Check the conflict warnings above.` });
    await reload();
  }

  return (
    <div className="space-y-3 text-sm">
      <p className="text-slate-600">Every team plays every other team{twice ? " twice (home and away)" : " once"}, one round per week. {teams.length % 2 === 1 && "With an odd number of teams, one team has a bye each week."}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="First game day"><Input type="date" value={firstDate} onChange={(e) => setFirstDate(e.target.value)} /></Field>
        <Field label="Game length (minutes)"><Input type="number" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></Field>
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" checked={twice} onChange={(e) => setTwice(e.target.checked)} /> Play everyone twice</label>
      <div>
        <p className="mb-1 font-medium">Time slots each game day</p>
        {slots.map((s, i) => (
          <div key={i} className="mb-2 grid grid-cols-[90px_1fr_100px_auto] gap-2">
            <Input type="time" value={s.time} onChange={(e) => setSlots(slots.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} />
            <Select value={s.venueId} onChange={(e) => setSlots(slots.map((x, j) => (j === i ? { ...x, venueId: e.target.value } : x)))}>
              <option value="">No venue</option>
              {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
            <Input placeholder="Court" value={s.court} onChange={(e) => setSlots(slots.map((x, j) => (j === i ? { ...x, court: e.target.value } : x)))} />
            <Button variant="ghost" onClick={() => setSlots(slots.filter((_, j) => j !== i))} disabled={slots.length === 1}><Trash2 className="h-4 w-4" /></Button>
          </div>
        ))}
        <Button variant="secondary" onClick={() => setSlots([...slots, { ...slots[slots.length - 1] }])}><Plus className="h-4 w-4" /> Add slot</Button>
      </div>
      {preview.length > 0 && (
        <Notice tone="info">
          {preview.length} games over {rounds.length} weeks, {dateLabel(preview[0].start_at)} to {dateLabel(preview[preview.length - 1].start_at)}.
          {Math.ceil(teams.length / 2) > slots.length && " Rounds with more games than slots reuse the slots one game length later."}
        </Notice>
      )}
      <Button onClick={create} disabled={!preview.length}>Create season schedule</Button>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </div>
  );
}

function GameEditor({ game, data, reload, onDone }: { game: Game; onDone: () => void } & TabProps) {
  const { teams, venues } = data;
  const [f, setF] = useState({
    when: toLocalInput(game.start_at), venue: game.venue_id ?? "", court: game.court, status: game.status as GameStatus,
    reason: game.status_reason, forfeit: game.forfeit_winner_id ?? "", minutes: String(game.duration_minutes),
  });
  const [error, setError] = useState<string | null>(null);
  const needsReason = f.status === "postponed" || f.status === "cancelled" || f.status === "forfeit";

  async function save() {
    if (needsReason && !f.reason.trim()) return setError("Please give a reason. Players and families see it on the game page.");
    if (f.status === "forfeit" && !f.forfeit) return setError("Pick the team that wins by forfeit.");
    const { error } = await supabaseBrowser().from("games").update({
      start_at: new Date(f.when).toISOString(), venue_id: f.venue || null, court: f.court, status: f.status,
      status_reason: f.reason, forfeit_winner_id: f.status === "forfeit" ? f.forfeit : null, duration_minutes: Number(f.minutes) || 60,
      ...(f.status === "forfeit" ? { home_score: null, away_score: null } : {}),
    }).eq("id", game.id);
    if (error) return setError(error.message);
    onDone();
    await reload();
  }
  async function remove() {
    if (!confirm("Delete this game and its stats?")) return;
    await supabaseBrowser().from("games").delete().eq("id", game.id);
    onDone();
    await reload();
  }
  const name = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "TBD";

  return (
    <Card title={`Edit: ${name(game.away_team_id)} at ${name(game.home_team_id)}`} action={<Button variant="ghost" onClick={onDone}>Close</Button>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Date and time"><Input type="datetime-local" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} /></Field>
        <Field label="Venue"><Select value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })}><option value="">None</option>{venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</Select></Field>
        <Field label="Court or field"><Input value={f.court} onChange={(e) => setF({ ...f, court: e.target.value })} /></Field>
        <Field label="Status">
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as GameStatus })}>
            <option value="scheduled">Scheduled</option>
            <option value="postponed">Postponed</option>
            <option value="cancelled">Cancelled</option>
            <option value="forfeit">Forfeit</option>
            {game.status === "final" && <option value="final">Final</option>}
          </Select>
        </Field>
        {f.status === "forfeit" && (
          <Field label="Wins by forfeit">
            <Select value={f.forfeit} onChange={(e) => setF({ ...f, forfeit: e.target.value })}>
              <option value="">Choose…</option>
              {[game.home_team_id, game.away_team_id].map((id) => id && <option key={id} value={id}>{name(id)}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Length (minutes)"><Input type="number" value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} /></Field>
      </div>
      <div className="mt-3">
        <Field label={needsReason ? "Reason (required)" : "Note (optional)"} hint="Shown on the game page and sent in the alert, e.g. 'Field flooded'">
          <Textarea rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        </Field>
      </div>
      <p className="mt-2 text-xs text-slate-500">Saving a new time, place or status sends an alert to everyone following either team. Enter final scores in the Scores tab.</p>
      {error && <div className="mt-2"><Notice tone="error">{error}</Notice></div>}
      <div className="mt-3 flex gap-2">
        <Button onClick={save}>Save game</Button>
        <Button variant="danger" className="ml-auto" onClick={remove}>Delete game</Button>
      </div>
    </Card>
  );
}
