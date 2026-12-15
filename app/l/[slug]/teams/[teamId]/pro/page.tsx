import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { loadLeague } from "@/lib/league-data";
import { advancedStats, formatAdvanced, playerScore, statFields, sumStats } from "@/lib/sports";
import { headToHead, playerTrends, seasonTotals, teamGameTotals } from "@/lib/analytics";
import { dateLabel, playerName } from "@/lib/format";
import { supabaseServer } from "@/lib/supabase/server";
import { Card, Empty, LinkButton, Notice, TeamDot } from "@/components/ui";
import CheckoutButton from "@/components/CheckoutButton";
import CheckoutReturn from "@/components/CheckoutReturn";
import ScoutingPanel from "@/components/ScoutingPanel";

export const metadata = { title: "Coach tools" };

export default async function ProPage({ params, searchParams }: { params: { slug: string; teamId: string }; searchParams: { opp?: string } }) {
  const d = await loadLeague(params.slug);
  const { league, teamsById } = d;
  const team = teamsById.get(params.teamId);
  if (!team) notFound();
  const isStaff = d.isAdmin || (!!d.userId && d.userId === team.coach_user_id);
  if (!isStaff) {
    return (
      <Card title="Coach tools">
        <p className="text-sm text-slate-600">
          These tools are for the team&apos;s coach or captain. If you coach {team.name}, ask the commissioner for your team code
          and enter it on your <Link href="/dashboard" className="text-blue-700 underline">dashboard</Link>.
        </p>
      </Card>
    );
  }

  const back = <Link href={`/l/${league.slug}/teams/${team.id}`} className="text-sm text-blue-700 hover:underline">← {team.name}</Link>;

  if (!team.is_pro) {
    return (
      <div className="space-y-4">
        {back}
        <Suspense><CheckoutReturn /></Suspense>
        <Card title={`Pro coach tools for ${team.name}`}>
          <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li>Advanced stats: {league.sport === "basketball" ? "effective field goal % and assist-to-turnover ratio" : "batting average, on-base % and slugging"}</li>
            <li>AI scouting report for every opponent, with every claim linked to its stats</li>
            <li>Head-to-head history and player trends</li>
            <li>Game-day attendance from player RSVPs</li>
          </ul>
          <div className="flex flex-wrap gap-6">
            <CheckoutButton kind="pro_team" leagueId={league.id} teamId={team.id} label="Add Pro for this team: $39 / season" returnPath={`/l/${league.slug}/teams/${team.id}/pro`} />
            {d.isAdmin && (
              <CheckoutButton kind="pro_all" leagueId={league.id} label={`Pro for all ${d.teams.length} teams: $${Math.round(d.teams.length * 39 * 0.75)} (25% off)`} returnPath={`/l/${league.slug}/teams/${team.id}/pro`} />
            )}
          </div>
        </Card>
      </div>
    );
  }

  const fields = statFields(league.sport);
  const adv = advancedStats(league.sport);
  const roster = d.players.filter((p) => p.team_id === team.id);
  const seasons = seasonTotals(d.stats, d.finalGameIds);
  const opponents = d.teams.filter((t) => t.id !== team.id);
  const now = Date.now();
  const nextGame = d.games.find((g) => g.status === "scheduled" && new Date(g.start_at).getTime() > now && (g.home_team_id === team.id || g.away_team_id === team.id));
  const nextOppId = nextGame ? (nextGame.home_team_id === team.id ? nextGame.away_team_id : nextGame.home_team_id) : null;
  const oppId = searchParams.opp && teamsById.has(searchParams.opp) ? searchParams.opp : nextOppId ?? opponents[0]?.id;
  const opp = oppId ? teamsById.get(oppId) : undefined;
  const h2h = opp ? headToHead(d.games, team.id, opp.id) : null;

  // Team totals vs opponent totals (all final games)
  const teamTotals = sumStats([...teamGameTotals(d.stats, team.id, d.finalGameIds).values()]);
  const oppTotals = opp ? sumStats([...teamGameTotals(d.stats, opp.id, d.finalGameIds).values()]) : {};

  // Trends: biggest movers on the roster (last 3 games vs season)
  const gamesById = new Map(d.games.map((g) => [g.id, g]));
  const movers = roster
    .map((p) => {
      const log = d.stats
        .filter((s) => s.player_id === p.id && d.finalGameIds.has(s.game_id))
        .sort((a, b) => gamesById.get(a.game_id)!.start_at.localeCompare(gamesById.get(b.game_id)!.start_at))
        .map((s) => s.stats);
      const t = playerTrends(league.sport, log, [], 3)[0];
      return { p, games: log.length, t };
    })
    .filter((x) => x.t && x.games >= 4)
    .sort((a, b) => Math.abs(b.t.change) - Math.abs(a.t.change))
    .slice(0, 6);

  const { data: reports } = await supabaseServer()
    .from("scouting_reports")
    .select("*")
    .eq("team_id", team.id)
    .order("created_at", { ascending: false })
    .limit(5);

  return (
    <div className="space-y-6">
      {back}
      <Suspense><CheckoutReturn /></Suspense>
      <h1 className="text-2xl font-bold">Coach tools: {team.name}</h1>

      <Card title="Advanced stats">
        {roster.length === 0 ? <Empty>No players yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="stat-table">
              <thead>
                <tr>
                  <th>Player</th><th className="num">GP</th>
                  {adv.map((a) => <th key={a.key} className="num" title={a.name}>{a.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {roster.map((p) => {
                  const s = seasons.get(p.id);
                  return (
                    <tr key={p.id}>
                      <td><Link href={`/l/${league.slug}/players/${p.id}`} className="hover:underline">{playerName(p)}</Link></td>
                      <td className="num">{s?.games ?? 0}</td>
                      {adv.map((a) => <td key={a.key} className="num">{s ? formatAdvanced(a.value(s.totals), a.format) : "–"}</td>)}
                    </tr>
                  );
                })}
                <tr className="font-semibold">
                  <td>Team</td><td />
                  {adv.map((a) => <td key={a.key} className="num">{formatAdvanced(a.value(teamTotals), a.format)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-slate-500">
          {league.sport === "basketball"
            ? "eFG% = (FGM + 0.5 × 3PM) ÷ FGA: it gives 3-pointers their extra value. AST/TO = assists ÷ turnovers."
            : "AVG = H ÷ AB. OBP = (H + BB + HBP) ÷ (AB + BB + HBP + SF). SLG = total bases ÷ AB."}
        </p>
      </Card>

      <Card title="Player trends: last 3 games vs season average">
        {movers.length === 0 ? <Empty>Trends appear once players have 4 or more games.</Empty> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {movers.map(({ p, t }) => (
              <div key={p.id} className="rounded-lg bg-slate-50 p-3">
                <p className="text-sm font-medium">{playerName(p)}</p>
                <p className="text-xs text-slate-500">{t.label} per game</p>
                <p className="text-lg font-bold tabular-nums">
                  {t.recent.toFixed(1)}{" "}
                  <span className={`text-sm ${t.change > 0 ? "text-green-700" : "text-red-700"}`}>{t.change > 0 ? "▲" : "▼"} {Math.abs(t.change).toFixed(1)}</span>
                </p>
                <p className="text-xs text-slate-500">season {t.season.toFixed(1)}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Matchup" action={
        <form className="flex items-center gap-2 text-sm">
          <select name="opp" defaultValue={oppId ?? ""} className="rounded-md border border-slate-300 px-2 py-1">
            {opponents.map((o) => <option key={o.id} value={o.id}>{o.name}{o.id === nextOppId ? " (next game)" : ""}</option>)}
          </select>
          <button className="rounded-md border border-slate-300 px-2 py-1 hover:bg-slate-50">Show</button>
        </form>
      }>
        {!opp ? <Empty>No opponents yet.</Empty> : (
          <div className="space-y-5">
            <div>
              <h3 className="mb-2 flex items-center gap-2 font-semibold"><TeamDot color={opp.color} /> Head-to-head vs {opp.name}</h3>
              {h2h && h2h.games.length ? (
                <>
                  <p className="text-sm">Record: <b>{h2h.wins}-{h2h.losses}{h2h.ties ? `-${h2h.ties}` : ""}</b> · scored {h2h.pointsFor}, allowed {h2h.pointsAgainst}</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {h2h.games.map((g) => {
                      const home = g.home_team_id === team.id;
                      const us = home ? g.home_score : g.away_score;
                      const them = home ? g.away_score : g.home_score;
                      return (
                        <li key={g.id}>
                          <Link href={`/l/${league.slug}/games/${g.id}`} className="hover:underline">
                            {dateLabel(g.start_at, league.timezone)}: {g.status === "forfeit" ? "forfeit" : `${(us ?? 0) > (them ?? 0) ? "W" : (us ?? 0) < (them ?? 0) ? "L" : "T"} ${us}-${them}`} {g.is_playoff && "(playoffs)"}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : <p className="text-sm text-slate-500">No games against {opp.name} yet this season.</p>}
            </div>
            <div className="overflow-x-auto">
              <h3 className="mb-2 font-semibold">Season totals compared</h3>
              <table className="stat-table">
                <thead><tr><th>Team</th><th className="num">{league.sport === "basketball" ? "PTS" : "R"}</th>{fields.map((f) => <th key={f.key} className="num">{f.label}</th>)}</tr></thead>
                <tbody>
                  {[[team, teamTotals], [opp, oppTotals]].map(([t, tot]) => (
                    <tr key={(t as typeof team).id}>
                      <td>{(t as typeof team).name}</td>
                      <td className="num">{playerScore(league.sport, tot as Record<string, number>)}</td>
                      {fields.map((f) => <td key={f.key} className="num">{(tot as Record<string, number>)[f.key] ?? 0}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ScoutingPanel
              leagueSlug={league.slug}
              teamId={team.id}
              opponentId={opp.id}
              opponentName={opp.name}
              gameId={nextOppId === opp.id ? nextGame?.id ?? null : null}
              initialReports={(reports ?? []).filter((r) => r.opponent_id === opp.id)}
            />
          </div>
        )}
      </Card>
      {nextGame && (
        <Notice tone="info">
          Next game: {dateLabel(nextGame.start_at, league.timezone)} vs {teamsById.get(nextOppId ?? "")?.name}.{" "}
          <Link className="underline" href={`/l/${league.slug}/games/${nextGame.id}`}>See who has confirmed</Link>.
        </Notice>
      )}
      <LinkButton href={`/l/${league.slug}/teams/${team.id}`} variant="secondary">Back to team page</LinkButton>
    </div>
  );
}
