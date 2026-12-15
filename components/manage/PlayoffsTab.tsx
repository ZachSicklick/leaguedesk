"use client";
import { useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { computeStandings } from "@/lib/standings";
import { buildBracket, champion, nextRoundMatchups, roundCount, roundName } from "@/lib/playoffs";
import type { TabProps } from "./useLeagueAdmin";
import { Button, Card, Field, Input, Notice, Select } from "../ui";

const ORDER: Record<number, number[]> = { 2: [1, 2], 4: [1, 4, 2, 3], 8: [1, 8, 4, 5, 2, 7, 3, 6] };

export default function PlayoffsTab({ data, reload }: TabProps) {
  const { league, teams, games, venues } = data;
  const size = league.playoff_teams;
  const advanced = league.tier === "advanced";
  const standings = useMemo(() => computeStandings(teams, games), [teams, games]);
  const playoffGames = games.filter((g) => g.is_playoff);
  const bracket = buildBracket(playoffGames, size);
  const next = nextRoundMatchups(bracket);
  const champ = champion(bracket);
  const name = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "TBD";

  // Seeds: Advanced fills them from the standings; Basic leagues pick by hand.
  const [seeds, setSeeds] = useState<string[]>(() => (advanced ? standings.slice(0, size).map((r) => r.teamId) : Array(size).fill("")));
  const [when, setWhen] = useState("");
  const [venue, setVenue] = useState(venues[0]?.id ?? "");
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function createGames(pairs: { round: number; slot: number; homeTeamId: string; awayTeamId: string }[]) {
    if (!when) return setMsg({ tone: "error", text: "Pick a date and time for the round's first game." });
    setBusy(true);
    const start = new Date(when).getTime();
    const { error } = await supabaseBrowser().from("games").insert(pairs.map((p, i) => ({
      league_id: league.id, home_team_id: p.homeTeamId, away_team_id: p.awayTeamId,
      start_at: new Date(start + i * 60 * 60_000).toISOString(), venue_id: venue || null,
      is_playoff: true, playoff_round: p.round, bracket_slot: p.slot,
    })));
    setBusy(false);
    if (error) return setMsg({ tone: "error", text: error.message });
    setMsg({ tone: "success", text: `Created ${pairs.length} playoff game${pairs.length > 1 ? "s" : ""}, one hour apart. Adjust times in the Schedule tab if needed.` });
    await reload();
  }

  async function seedBracket() {
    if (seeds.some((s) => !s) || new Set(seeds).size !== size) return setMsg({ tone: "error", text: `Choose ${size} different teams.` });
    const order = ORDER[size];
    const pairs = [];
    for (let i = 0; i < order.length; i += 2) pairs.push({ round: 1, slot: i / 2, homeTeamId: seeds[order[i] - 1], awayTeamId: seeds[order[i + 1] - 1] });
    await createGames(pairs);
  }

  async function resetBracket() {
    if (!confirm("Delete every playoff game and its stats?")) return;
    await supabaseBrowser().from("games").delete().eq("league_id", league.id).eq("is_playoff", true);
    await reload();
  }

  if (teams.length < size) {
    return <Card title="Playoffs"><Notice tone="info">The bracket needs {size} teams; the league has {teams.length}. Change the bracket size in Settings.</Notice></Card>;
  }

  return (
    <div className="space-y-6">
      {playoffGames.length === 0 ? (
        <Card title={`Seed the ${size}-team bracket`}>
          <p className="mb-3 text-sm text-slate-600">
            {advanced
              ? "Seeds are filled in from the standings and their tiebreakers. Change any of them if you need to."
              : "Choose the seeds. (Advanced leagues get them filled in automatically from the standings and tiebreakers.)"}
            {" "}The higher seed is the home team.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {seeds.map((s, i) => (
              <Field key={i} label={`Seed ${i + 1}`}>
                <Select value={s} onChange={(e) => setSeeds(seeds.map((x, j) => (j === i ? e.target.value : x)))}>
                  <option value="">Choose…</option>
                  {standings.map((r) => <option key={r.teamId} value={r.teamId}>{r.rank}. {r.teamName} ({r.w}-{r.l})</option>)}
                </Select>
              </Field>
            ))}
          </div>
          <RoundTime when={when} setWhen={setWhen} venue={venue} setVenue={setVenue} venues={venues} />
          <Button className="mt-3" onClick={seedBracket} disabled={busy}>Create first round</Button>
        </Card>
      ) : (
        <Card title="Bracket" action={<Button variant="ghost" onClick={resetBracket}>Reset bracket</Button>}>
          <div className="flex gap-6 overflow-x-auto text-sm">
            {bracket.map((round, r) => (
              <div key={r} className="min-w-[200px] space-y-2">
                <p className="font-semibold">{roundName(r + 1, roundCount(size))}</p>
                {round.map((c) => (
                  <div key={c.slot} className="rounded border border-slate-200 p-2">
                    {c.game ? (
                      <>
                        <p className={c.winnerId === c.game.home_team_id ? "font-bold" : ""}>{name(c.game.home_team_id)} {c.game.status === "final" && c.game.home_score}</p>
                        <p className={c.winnerId === c.game.away_team_id ? "font-bold" : ""}>{name(c.game.away_team_id)} {c.game.status === "final" && c.game.away_score}</p>
                      </>
                    ) : <p className="text-slate-400">Waiting</p>}
                  </div>
                ))}
              </div>
            ))}
          </div>
          {champ && <Notice tone="success">Champion: {name(champ)}</Notice>}
          {next.length > 0 && (
            <div className="mt-4 border-t pt-4">
              <p className="font-medium">{roundName(next[0].round, roundCount(size))} is ready: {next.map((m) => `${name(m.awayTeamId)} at ${name(m.homeTeamId)}`).join(", ")}</p>
              <RoundTime when={when} setWhen={setWhen} venue={venue} setVenue={setVenue} venues={venues} />
              <Button className="mt-3" onClick={() => createGames(next)} disabled={busy}>Create next round</Button>
            </div>
          )}
          {!champ && next.length === 0 && <p className="mt-3 text-sm text-slate-500">Enter the scores of this round&apos;s games in the Scores tab; the next round unlocks when every game has a winner.</p>}
        </Card>
      )}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </div>
  );
}

function RoundTime({ when, setWhen, venue, setVenue, venues }: { when: string; setWhen: (v: string) => void; venue: string; setVenue: (v: string) => void; venues: { id: string; name: string }[] }) {
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <Field label="First game of the round"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
      <Field label="Venue"><Select value={venue} onChange={(e) => setVenue(e.target.value)}><option value="">None</option>{venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</Select></Field>
    </div>
  );
}
