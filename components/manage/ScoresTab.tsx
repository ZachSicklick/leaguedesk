"use client";
import { useMemo, useState } from "react";
import { Camera, CheckCircle2, Sparkles } from "lucide-react";
import { callFunction, supabaseBrowser } from "@/lib/supabase/client";
import { checkBoxScore, playerScore, scoreLabel, statFields } from "@/lib/sports";
import { dateLabel, timeLabel, dayKey } from "@/lib/format";
import { isDate } from "@/lib/csv";
import type { Game, Player, StatLine, Team } from "@/lib/types";
import type { TabProps } from "./useLeagueAdmin";
import { Badge, Button, Card, Empty, Notice, Select } from "../ui";
import AdvancedGate from "./AdvancedGate";
import CsvImport from "./CsvImport";

/** Cell values while editing: a number, or blank (null). */
type Grid = Record<string, Record<string, number | null>>;

interface AiResult {
  scoresheet_id: string;
  home_score: number | null;
  away_score: number | null;
  players: { player_id: string; stats: Record<string, number | null> }[];
  unmatched: { jersey: string; note: string }[];
  notes: string;
}

export default function ScoresTab({ data, reload }: TabProps) {
  const { league, games, teams } = data;
  const now = Date.now();
  const needsScore = games.filter((g) => g.status === "scheduled" && new Date(g.start_at).getTime() < now + 3600_000);
  const [gameId, setGameId] = useState<string>(needsScore[0]?.id ?? "");
  const game = games.find((g) => g.id === gameId);
  const name = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "TBD";

  async function importResults(rows: Record<string, string>[]): Promise<string> {
    const tByName = new Map(teams.map((t) => [t.name.toLowerCase(), t.id]));
    const issues: string[] = [];
    let done = 0;
    for (const [i, r] of rows.entries()) {
      const row = i + 2;
      const home = tByName.get((r.home ?? "").toLowerCase());
      const away = tByName.get((r.away ?? "").toLowerCase());
      const hs = Number(r.home_score), as = Number(r.away_score);
      if (!isDate(r.date) || !home || !away) { issues.push(`Row ${row}: check the date and team names.`); continue; }
      if (!Number.isInteger(hs) || !Number.isInteger(as) || hs < 0 || as < 0) { issues.push(`Row ${row}: scores must be whole numbers.`); continue; }
      const g = games.find((x) => x.home_team_id === home && x.away_team_id === away && dayKey(x.start_at) === r.date);
      if (!g) { issues.push(`Row ${row}: no game ${r.away} at ${r.home} on ${r.date}.`); continue; }
      const { error } = await supabaseBrowser().from("games").update({ status: "final", home_score: hs, away_score: as }).eq("id", g.id);
      if (error) issues.push(`Row ${row}: ${error.message}`);
      else done++;
    }
    await reload();
    return [`Recorded ${done} of ${rows.length} results.`, ...issues].join("\n");
  }

  return (
    <div className="space-y-6">
      <Card title="Choose a game">
        <div className="flex flex-wrap items-center gap-3">
          <Select value={gameId} onChange={(e) => setGameId(e.target.value)} className="max-w-xl">
            <option value="">Choose a game…</option>
            {needsScore.length > 0 && (
              <optgroup label="Waiting for a score">
                {needsScore.map((g) => <option key={g.id} value={g.id}>{dateLabel(g.start_at, league.timezone)} {timeLabel(g.start_at, league.timezone)}: {name(g.away_team_id)} at {name(g.home_team_id)}</option>)}
              </optgroup>
            )}
            <optgroup label="Finals (edit)">
              {games.filter((g) => g.status === "final").reverse().map((g) => <option key={g.id} value={g.id}>{dateLabel(g.start_at, league.timezone)}: {name(g.away_team_id)} {g.away_score}, {name(g.home_team_id)} {g.home_score}</option>)}
            </optgroup>
            <optgroup label="Upcoming">
              {games.filter((g) => g.status === "scheduled" && !needsScore.includes(g)).map((g) => <option key={g.id} value={g.id}>{dateLabel(g.start_at, league.timezone)}: {name(g.away_team_id)} at {name(g.home_team_id)}</option>)}
            </optgroup>
          </Select>
          {needsScore.length > 0 && <Badge tone="amber">{needsScore.length} waiting for a score</Badge>}
        </div>
      </Card>
      {game ? <ScoreEntry key={game.id} game={game} data={data} reload={reload} /> : <Card><Empty>Pick a game to enter its score and box score.</Empty></Card>}
      <Card title="Import results from a spreadsheet">
        <AdvancedGate league={league} feature="Spreadsheet import">
          <CsvImport kind="results" importRows={importResults} />
        </AdvancedGate>
      </Card>
    </div>
  );
}

function ScoreEntry({ game, data, reload }: { game: Game } & TabProps) {
  const { league, teams, players, stats } = data;
  const fields = statFields(league.sport);
  const home = teams.find((t) => t.id === game.home_team_id);
  const away = teams.find((t) => t.id === game.away_team_id);
  const rosters = useMemo(() => {
    const sortJ = (a: Player, b: Player) => (parseInt(a.jersey) || 999) - (parseInt(b.jersey) || 999);
    return {
      away: players.filter((p) => p.team_id === away?.id).sort(sortJ),
      home: players.filter((p) => p.team_id === home?.id).sort(sortJ),
    };
  }, [players, home, away]);

  const existing = stats.filter((s) => s.game_id === game.id);
  const [grid, setGrid] = useState<Grid>(() =>
    Object.fromEntries(existing.map((s) => [s.player_id, Object.fromEntries(fields.map((f) => [f.key, s.stats[f.key] ?? null]))]))
  );
  const [homeScore, setHomeScore] = useState<string>(game.home_score?.toString() ?? "");
  const [awayScore, setAwayScore] = useState<string>(game.away_score?.toString() ?? "");
  const [aiBlank, setAiBlank] = useState<Set<string>>(new Set()); // "playerId:key" cells the AI couldn't read
  const [aiInfo, setAiInfo] = useState<AiResult | null>(null);
  const [scoresheetId, setScoresheetId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const lineFor = (pid: string): StatLine =>
    Object.fromEntries(Object.entries(grid[pid] ?? {}).filter(([, v]) => v !== null) as [string, number][]);
  const played = (pid: string) => Object.values(grid[pid] ?? {}).some((v) => v !== null);

  const check = useMemo(() => {
    const lines = (["away", "home"] as const).flatMap((side) =>
      rosters[side].filter((p) => played(p.id)).map((p) => ({
        name: `${p.first_name} ${p.last_name}`.trim(), teamName: (side === "home" ? home : away)?.name ?? "",
        teamSide: side, stats: lineFor(p.id),
      }))
    );
    return checkBoxScore(league.sport, lines, homeScore === "" ? null : Number(homeScore), awayScore === "" ? null : Number(awayScore));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid, homeScore, awayScore, rosters]);

  function setCell(pid: string, key: string, raw: string) {
    const v = raw === "" ? null : Number(raw);
    setGrid((g) => ({ ...g, [pid]: { ...(g[pid] ?? {}), [key]: v } }));
    setAiBlank((s) => { const n = new Set(s); n.delete(`${pid}:${key}`); return n; });
  }

  function fillScoresFromStats() {
    const sum = (side: "home" | "away") => rosters[side].filter((p) => played(p.id)).reduce((a, p) => a + playerScore(league.sport, lineFor(p.id)), 0);
    setHomeScore(String(sum("home")));
    setAwayScore(String(sum("away")));
  }

  async function readSheet(file: File) {
    setBusy(true);
    setMsg({ tone: "info", text: "Uploading the photo…" });
    try {
      const supabase = supabaseBrowser();
      const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase();
      const path = `${league.id}/${game.id}/${Date.now()}.${ext}`;
      const up = await supabase.storage.from("scoresheets").upload(path, file, { contentType: file.type });
      if (up.error) throw new Error(up.error.message);
      const { data: u } = await supabase.auth.getUser();
      const { data: sheet, error } = await supabase.from("scoresheets")
        .insert({ league_id: league.id, game_id: game.id, storage_path: path, created_by: u.user?.id }).select().single();
      if (error) throw new Error(error.message);
      setScoresheetId(sheet.id);
      setMsg({ tone: "info", text: "AI is reading the score sheet… (about 10–30 seconds)" });
      const r = await callFunction<AiResult>("read-scoresheet", { scoresheet_id: sheet.id });
      // Fill the grid. Cells the AI couldn't read stay blank and are highlighted.
      const blanks = new Set<string>();
      setGrid((g) => {
        const next = { ...g };
        for (const p of r.players) {
          next[p.player_id] = Object.fromEntries(fields.map((f) => {
            const v = p.stats[f.key];
            if (v === null || v === undefined) blanks.add(`${p.player_id}:${f.key}`);
            return [f.key, v ?? null];
          }));
        }
        return next;
      });
      setAiBlank(blanks);
      if (r.home_score !== null) setHomeScore(String(r.home_score));
      if (r.away_score !== null) setAwayScore(String(r.away_score));
      setAiInfo(r);
      setMsg({ tone: "success", text: `AI filled in ${r.players.length} players. Review every number, fill the highlighted blanks, then save.` });
    } catch (e: any) {
      setMsg({ tone: "error", text: e.message });
    }
    setBusy(false);
  }

  async function save() {
    setMsg(null);
    const hs = Number(homeScore), as = Number(awayScore);
    if (homeScore === "" || awayScore === "" || !Number.isInteger(hs) || !Number.isInteger(as) || hs < 0 || as < 0) {
      return setMsg({ tone: "error", text: "Enter both final scores as whole numbers." });
    }
    if (game.is_playoff && hs === as) return setMsg({ tone: "error", text: "Playoff games need a winner." });
    if (check.errors.length) return setMsg({ tone: "error", text: "Fix the impossible stats listed below before saving." });
    if (aiBlank.size && !confirm(`${aiBlank.size} cells the AI couldn't read are still blank. Save them as not recorded?`)) return;
    setBusy(true);
    const supabase = supabaseBrowser();
    const rows = (["away", "home"] as const).flatMap((side) =>
      rosters[side].filter((p) => played(p.id)).map((p) => ({
        league_id: league.id, game_id: game.id, player_id: p.id, team_id: (side === "home" ? home : away)!.id, stats: lineFor(p.id),
      }))
    );
    const del = await supabase.from("player_stats").delete().eq("game_id", game.id);
    const ins = rows.length ? await supabase.from("player_stats").insert(rows) : { error: null };
    const upd = await supabase.from("games").update({ status: "final", home_score: hs, away_score: as }).eq("id", game.id);
    const err = del.error ?? ins.error ?? upd.error;
    if (!err && scoresheetId) await supabase.from("scoresheets").update({ status: "applied" }).eq("id", scoresheetId);
    setBusy(false);
    if (err) return setMsg({ tone: "error", text: err.message });
    setMsg({ tone: "success", text: "Final score saved. Standings, stats and leaders are updated, and followers were notified." });
    await reload();
  }

  return (
    <div className="space-y-6">
      <Card title={`${away?.name} at ${home?.name} · ${dateLabel(game.start_at, league.timezone)}`}>
        <div className="flex flex-wrap items-end gap-4">
          <ScoreInput label={`${away?.name} (away)`} value={awayScore} onChange={setAwayScore} />
          <ScoreInput label={`${home?.name} (home)`} value={homeScore} onChange={setHomeScore} />
          <Button variant="secondary" onClick={fillScoresFromStats}>Total from box score</Button>
        </div>
        <div className="mt-4 rounded-lg border border-purple-200 bg-purple-50/50 p-4">
          <p className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-purple-700" /> AI score-sheet reader</p>
          <AdvancedGate league={league} feature="The AI score-sheet reader">
            <p className="mb-2 text-sm text-slate-600">
              Photograph the paper score sheet. The AI matches players by jersey number and fills in the box score for you to review.
              Cells it can&apos;t read stay blank (highlighted): it never guesses. Photos are stored privately.
            </p>
            <label className={`inline-flex cursor-pointer items-center gap-2 rounded-md bg-purple-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-purple-800 ${busy ? "opacity-50" : ""}`}>
              <Camera className="h-4 w-4" /> {busy ? "Working…" : "Upload score sheet photo"}
              <input type="file" accept="image/*" capture="environment" className="hidden" disabled={busy} onChange={(e) => e.target.files?.[0] && readSheet(e.target.files[0])} />
            </label>
          </AdvancedGate>
          {aiInfo && (aiInfo.unmatched.length > 0 || aiInfo.notes) && (
            <div className="mt-3 text-sm">
              {aiInfo.notes && <p className="text-slate-700">AI notes: {aiInfo.notes}</p>}
              {aiInfo.unmatched.map((u, i) => <p key={i} className="text-amber-800">Row with jersey #{u.jersey || "?"} didn&apos;t match the roster: {u.note}</p>)}
            </div>
          )}
        </div>
      </Card>

      {(["away", "home"] as const).map((side) => {
        const team = side === "home" ? home : away;
        return team && (
          <BoxGrid key={side} team={team} roster={rosters[side]} fields={fields} grid={grid} aiBlank={aiBlank} setCell={setCell} sport={league.sport} lineFor={lineFor} />
        );
      })}

      <Card title={<span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Stat error checker</span>}>
        {check.errors.length === 0 && check.warnings.length === 0 ? (
          <Notice tone="success">No problems found.</Notice>
        ) : (
          <div className="space-y-2">
            {check.errors.map((e, i) => <Notice key={i} tone="error">{e}</Notice>)}
            {check.warnings.map((w, i) => <Notice key={i} tone="warn">{w}</Notice>)}
          </div>
        )}
        <div className="mt-4 flex items-center gap-3">
          <Button onClick={save} disabled={busy}>Save final score and stats</Button>
          {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        </div>
      </Card>
    </div>
  );
}

function ScoreInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <input type="number" min={0} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 block w-28 rounded-md border border-slate-300 px-3 py-2 text-2xl font-bold tabular-nums" />
    </label>
  );
}

function BoxGrid({
  team, roster, fields, grid, aiBlank, setCell, sport, lineFor,
}: {
  team: Team; roster: Player[]; fields: { key: string; label: string; name: string }[]; grid: Grid; aiBlank: Set<string>;
  setCell: (pid: string, key: string, v: string) => void; sport: import("@/lib/types").Sport; lineFor: (pid: string) => StatLine;
}) {
  return (
    <Card title={`${team.name} box score`}>
      {roster.length === 0 ? <Empty>No players on this roster.</Empty> : (
        <div className="overflow-x-auto">
          <table className="stat-table">
            <thead>
              <tr>
                <th>Player</th>
                {fields.map((f) => <th key={f.key} className="num" title={f.name}>{f.label}</th>)}
                <th className="num">{scoreLabel(sport)}</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap"><span className="mr-1 text-slate-400">{p.jersey}</span>{p.first_name} {p.last_name}</td>
                  {fields.map((f) => {
                    const v = grid[p.id]?.[f.key];
                    const blank = aiBlank.has(`${p.id}:${f.key}`);
                    return (
                      <td key={f.key} className="p-0.5">
                        <input
                          type="number" min={0} inputMode="numeric"
                          value={v ?? ""} onChange={(e) => setCell(p.id, f.key, e.target.value)}
                          title={blank ? "The AI couldn't read this cell" : f.name}
                          className={`w-12 rounded border px-1 py-1 text-right tabular-nums ${blank ? "border-amber-400 bg-amber-100" : "border-slate-200"}`}
                        />
                      </td>
                    );
                  })}
                  <td className="num font-semibold">{Object.values(grid[p.id] ?? {}).some((x) => x !== null) ? playerScore(sport, lineFor(p.id)) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500">Leave a player&apos;s row empty if they didn&apos;t play.</p>
        </div>
      )}
    </Card>
  );
}
