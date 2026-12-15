"use client";
import { useState } from "react";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Player, Team } from "@/lib/types";
import type { TabProps } from "./useLeagueAdmin";
import { Badge, Button, Card, Empty, Field, Input, Notice, Select, TeamDot } from "../ui";
import LogoUpload from "./LogoUpload";
import CsvImport from "./CsvImport";
import AdvancedGate from "./AdvancedGate";

const PALETTE = ["#1d4ed8", "#dc2626", "#16a34a", "#f59e0b", "#7c3aed", "#0891b2", "#db2777", "#475569", "#ea580c", "#065f46"];

export default function TeamsTab({ data, reload }: TabProps) {
  const { league, teams, players, invites } = data;
  const [selected, setSelected] = useState<string | null>(teams[0]?.id ?? null);
  const [newTeam, setNewTeam] = useState("");
  const [error, setError] = useState<string | null>(null);
  const supabase = supabaseBrowser();
  const team = teams.find((t) => t.id === selected);

  async function addTeam() {
    if (!newTeam.trim()) return;
    const { error } = await supabase.from("teams").insert({
      league_id: league.id, name: newTeam.trim(), color: PALETTE[teams.length % PALETTE.length],
    });
    if (error) return setError(error.message);
    setNewTeam("");
    await reload();
  }

  async function importRoster(rows: Record<string, string>[]): Promise<string> {
    const byName = new Map(teams.map((t) => [t.name.toLowerCase(), t.id]));
    let created = 0;
    for (const r of rows) {
      const name = r.team?.trim();
      if (name && !byName.has(name.toLowerCase())) {
        const { data, error } = await supabase.from("teams")
          .insert({ league_id: league.id, name, color: PALETTE[(teams.length + created) % PALETTE.length] })
          .select().single();
        if (error) throw new Error(`Team "${name}": ${error.message}`);
        byName.set(name.toLowerCase(), data.id);
        created++;
      }
    }
    const issues: string[] = [];
    const inserts = rows.flatMap((r, i) => {
      if (!r.first_name) { issues.push(`Row ${i + 2}: first_name is empty, skipped.`); return []; }
      const by = r.birth_year ? Number(r.birth_year) : null;
      if (by !== null && (!Number.isInteger(by) || by < 1900 || by > 2100)) { issues.push(`Row ${i + 2}: birth_year "${r.birth_year}" isn't a year, skipped.`); return []; }
      return [{
        league_id: league.id,
        team_id: r.team ? byName.get(r.team.trim().toLowerCase()) ?? null : null,
        first_name: r.first_name, last_name: r.last_name ?? "", jersey: r.jersey ?? "",
        email: r.email || null, birth_year: by,
        is_minor: league.is_youth || (by !== null && new Date().getFullYear() - by < 18),
      }];
    });
    if (inserts.length) {
      const { error } = await supabase.from("players").insert(inserts);
      if (error) throw new Error(error.message);
    }
    await reload();
    return [`Imported ${inserts.length} players${created ? ` and created ${created} teams` : ""}.`, ...issues].join("\n");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6">
        <Card title={`Teams (${teams.length})`}>
          <ul className="space-y-1">
            {teams.map((t) => (
              <li key={t.id}>
                <button onClick={() => setSelected(t.id)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${selected === t.id ? "bg-slate-100 font-medium" : "hover:bg-slate-50"}`}>
                  <TeamDot color={t.color} /> <span className="flex-1">{t.name}</span>
                  <span className="text-xs text-slate-400">{players.filter((p) => p.team_id === t.id).length}</span>
                  {t.is_pro && <Badge tone="purple">Pro</Badge>}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <Input placeholder="New team name" value={newTeam} onChange={(e) => setNewTeam(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTeam()} />
            <Button onClick={addTeam}>Add</Button>
          </div>
          {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
        </Card>
        <Card title="Import rosters from a spreadsheet">
          <AdvancedGate league={league} feature="Spreadsheet import">
            <CsvImport kind="roster" importRows={importRoster} />
          </AdvancedGate>
        </Card>
      </div>
      <div className="lg:col-span-2">
        {team ? <TeamEditor key={team.id} team={team} code={invites[team.id]} roster={players.filter((p) => p.team_id === team.id)} data={data} reload={reload} /> : <Card><Empty>Add a team to get started.</Empty></Card>}
      </div>
    </div>
  );
}

function TeamEditor({ team, code, roster, data, reload }: { team: Team; code?: string; roster: Player[] } & TabProps) {
  const { league } = data;
  const supabase = supabaseBrowser();
  const [form, setForm] = useState({ name: team.name, short_name: team.short_name, color: team.color, coach_name: team.coach_name });
  const [msg, setMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState<Player | null>(null);

  async function save() {
    const { error } = await supabase.from("teams").update(form).eq("id", team.id);
    setMsg(error ? error.message : "Saved.");
    if (!error) reload();
  }
  async function remove() {
    if (!confirm(`Delete ${team.name}? Its games and stats are deleted too.`)) return;
    await supabase.from("teams").delete().eq("id", team.id);
    reload();
  }

  return (
    <div className="space-y-6">
      <Card title={<span className="flex items-center gap-2"><TeamDot color={team.color} />{team.name}</span>} action={<Button variant="ghost" onClick={remove}><Trash2 className="h-4 w-4" /></Button>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Short name" hint="Up to 4 letters, e.g. HER"><Input maxLength={4} value={form.short_name} onChange={(e) => setForm({ ...form, short_name: e.target.value.toUpperCase() })} /></Field>
          <Field label="Coach or captain"><Input value={form.coach_name} onChange={(e) => setForm({ ...form, coach_name: e.target.value })} /></Field>
          <Field label="Color"><Input type="color" className="h-10 p-1" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} /></Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button onClick={save}>Save team</Button>
          <LogoUpload leagueId={league.id} name={`team-${team.id}`} onUploaded={async (url) => { await supabase.from("teams").update({ logo_url: url }).eq("id", team.id); await reload(); }} />
          {msg && <span className="text-sm text-slate-600">{msg}</span>}
        </div>
        {code && (
          <div className="mt-4 rounded-md bg-slate-50 p-3 text-sm">
            <p>
              <b>Coach code:</b> <span className="font-mono">{code}</span>{" "}
              <button className="text-blue-700" onClick={() => navigator.clipboard.writeText(code)}><Copy className="inline h-3.5 w-3.5" /></button>
              {team.coach_user_id && <Badge tone="green">Coach linked</Badge>}
            </p>
            <p className="text-xs text-slate-500">Give this to the team&apos;s coach or captain. They sign in and enter it on their dashboard to get coach tools, attendance and coach messages.</p>
          </div>
        )}
      </Card>

      <Card title={`Roster (${roster.length})`}>
        {roster.length === 0 ? <Empty>No players yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="stat-table">
              <thead><tr><th>#</th><th>Name</th><th>Minor</th><th>Account</th><th>Link code</th><th /></tr></thead>
              <tbody>
                {roster.map((p) => (
                  <tr key={p.id}>
                    <td>{p.jersey}</td>
                    <td>{p.first_name} {p.last_name}</td>
                    <td>{p.is_minor ? <Badge tone="blue">{p.show_full_name ? "minor · full name on" : "minor"}</Badge> : ""}</td>
                    <td className="text-xs">{p.user_id ? "player linked" : ""}{p.guardian_user_id ? " guardian linked" : ""}</td>
                    <td className="font-mono text-xs">{p.claim_code}</td>
                    <td className="text-right">
                      <button onClick={() => setEditing(p)} className="p-1 text-slate-500 hover:text-ink"><Pencil className="h-4 w-4" /></button>
                      <button onClick={async () => { if (confirm(`Remove ${p.first_name}?`)) { await supabase.from("players").delete().eq("id", p.id); reload(); } }} className="p-1 text-slate-500 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-slate-500">
          The link code lets a player (13 or older) or a parent or guardian connect their account to this profile, to RSVP and manage privacy.
          Emails and codes are never shown publicly.
        </p>
      </Card>

      <PlayerForm key={editing?.id ?? "new"} player={editing} teamId={team.id} data={data} reload={reload} onDone={() => setEditing(null)} />
    </div>
  );
}

function PlayerForm({ player, teamId, data, reload, onDone }: { player: Player | null; teamId: string; onDone: () => void } & TabProps) {
  const { league, teams } = data;
  const [f, setF] = useState({
    first_name: player?.first_name ?? "", last_name: player?.last_name ?? "", jersey: player?.jersey ?? "",
    email: player?.email ?? "", birth_year: player?.birth_year?.toString() ?? "",
    is_minor: player?.is_minor ?? league.is_youth, team_id: player?.team_id ?? teamId,
  });
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!f.first_name.trim()) return setError("First name is required.");
    const row = {
      ...f, email: f.email || null, birth_year: f.birth_year ? Number(f.birth_year) : null, league_id: league.id,
    };
    const supabase = supabaseBrowser();
    const { error } = player ? await supabase.from("players").update(row).eq("id", player.id) : await supabase.from("players").insert(row);
    if (error) return setError(error.message);
    onDone();
    await reload();
  }

  return (
    <Card title={player ? `Edit ${player.first_name}` : "Add a player"}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="First name"><Input value={f.first_name} onChange={(e) => setF({ ...f, first_name: e.target.value })} /></Field>
        <Field label="Last name"><Input value={f.last_name} onChange={(e) => setF({ ...f, last_name: e.target.value })} /></Field>
        <Field label="Jersey #"><Input value={f.jersey} onChange={(e) => setF({ ...f, jersey: e.target.value })} /></Field>
        <Field label="Email (private)"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Birth year (private)"><Input type="number" value={f.birth_year} onChange={(e) => setF({ ...f, birth_year: e.target.value })} /></Field>
        <Field label="Team">
          <Select value={f.team_id ?? ""} onChange={(e) => setF({ ...f, team_id: e.target.value })}>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </Field>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.is_minor} onChange={(e) => setF({ ...f, is_minor: e.target.checked })} />
        Under 18 (public pages show first name, last initial and number only, unless a guardian allows more)
      </label>
      {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}
      <div className="mt-3 flex gap-2">
        <Button onClick={submit}>{player ? "Save player" : "Add player"}</Button>
        {player && <Button variant="secondary" onClick={onDone}>Cancel</Button>}
      </div>
    </Card>
  );
}
