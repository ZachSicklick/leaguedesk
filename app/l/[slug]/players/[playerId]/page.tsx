import Link from "next/link";
import { notFound } from "next/navigation";
import { loadLeague } from "@/lib/league-data";
import { advancedStats, formatAdvanced, playerScore, scoreLabel, statFields, sumStats } from "@/lib/sports";
import { playerTrends } from "@/lib/analytics";
import { dateLabel, playerName } from "@/lib/format";
import { Card, Empty, TeamDot } from "@/components/ui";
import ShareButton from "@/components/ShareButton";

export async function generateMetadata({ params }: { params: { slug: string; playerId: string } }) {
  const { playersById } = await loadLeague(params.slug);
  return { title: playerName(playersById.get(params.playerId)) };
}

export default async function PlayerPage({ params }: { params: { slug: string; playerId: string } }) {
  const d = await loadLeague(params.slug);
  const { league, teamsById } = d;
  const player = d.playersById.get(params.playerId);
  if (!player) notFound();
  const team = player.team_id ? teamsById.get(player.team_id) : undefined;
  const fields = statFields(league.sport);
  const gamesById = new Map(d.games.map((g) => [g.id, g]));

  // Game log: oldest first
  const log = d.stats
    .filter((s) => s.player_id === player.id && d.finalGameIds.has(s.game_id))
    .map((s) => ({ row: s, game: gamesById.get(s.game_id)! }))
    .sort((a, b) => a.game.start_at.localeCompare(b.game.start_at));
  const totals = sumStats(log.map((l) => l.row.stats));
  const gp = log.length;
  const trends = playerTrends(league.sport, log.map((l) => l.row.stats), fields.slice(6, 9), 3);
  const adv = advancedStats(league.sport);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-900 text-2xl font-black text-white">{player.jersey || "–"}</div>
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">{playerName(player)}</h1>
          {team && (
            <Link href={`/l/${league.slug}/teams/${team.id}`} className="flex items-center gap-2 text-slate-600 hover:underline">
              <TeamDot color={team.color} /> {team.name}
            </Link>
          )}
        </div>
        <ShareButton title={`${playerName(player)} · ${league.name}`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Games" value={String(gp)} />
        <Stat label={`${scoreLabel(league.sport)} per game`} value={gp ? (playerScore(league.sport, totals) / gp).toFixed(1) : "–"} />
        {adv.slice(0, 2).map((a) => <Stat key={a.key} label={a.name} value={formatAdvanced(a.value(totals), a.format)} />)}
      </div>

      {trends.length > 0 && gp >= 4 && (
        <Card title="Recent form: last 3 games vs season average">
          <div className="grid gap-3 sm:grid-cols-4">
            {trends.map((t) => (
              <div key={t.key} className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-500">{t.label} per game</p>
                <p className="text-lg font-bold tabular-nums">{t.recent.toFixed(1)}</p>
                <p className={`text-xs ${t.change > 0.05 ? "text-green-700" : t.change < -0.05 ? "text-red-700" : "text-slate-500"}`}>
                  {t.change >= 0 ? "+" : ""}{t.change.toFixed(1)} vs season {t.season.toFixed(1)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card title="Game log">
        {gp === 0 ? <Empty>No stats recorded yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="stat-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Opponent</th>
                  <th className="num">{scoreLabel(league.sport)}</th>
                  {fields.map((f) => <th key={f.key} className="num" title={f.name}>{f.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {log.map(({ row, game }) => {
                  const home = game.home_team_id === row.team_id;
                  const opp = teamsById.get((home ? game.away_team_id : game.home_team_id) ?? "");
                  return (
                    <tr key={row.game_id}>
                      <td><Link href={`/l/${league.slug}/games/${game.id}`} className="hover:underline">{dateLabel(game.start_at, league.timezone)}</Link></td>
                      <td>{home ? "vs" : "at"} {opp?.name}</td>
                      <td className="num font-semibold">{playerScore(league.sport, row.stats)}</td>
                      {fields.map((f) => <td key={f.key} className="num">{row.stats[f.key] ?? 0}</td>)}
                    </tr>
                  );
                })}
                <tr className="font-semibold">
                  <td colSpan={2}>Season</td>
                  <td className="num">{playerScore(league.sport, totals)}</td>
                  {fields.map((f) => <td key={f.key} className="num">{totals[f.key] ?? 0}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
