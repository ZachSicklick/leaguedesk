import Link from "next/link";
import { loadAnnouncements, loadLeague } from "@/lib/league-data";
import { computeStandings } from "@/lib/standings";
import { leaders, seasonTotals } from "@/lib/analytics";
import { formatLeader } from "@/lib/sports";
import { playerName } from "@/lib/format";
import { Card, Empty } from "@/components/ui";
import GameCard from "@/components/GameCard";
import StandingsTable from "@/components/StandingsTable";
import ShareButton from "@/components/ShareButton";

export default async function LeagueHome({ params }: { params: { slug: string } }) {
  const d = await loadLeague(params.slug);
  const { league, games, teams, teamsById, venuesById } = d;
  const announcements = await loadAnnouncements(league.id);
  const now = Date.now();
  const upcoming = games.filter((g) => g.status === "scheduled" && new Date(g.start_at).getTime() > now - 3 * 3600_000).slice(0, 6);
  const recent = games.filter((g) => g.status === "final" || g.status === "forfeit").slice(-6).reverse();
  const standings = computeStandings(teams, games);
  const board = leaders(league.sport, seasonTotals(d.stats, d.finalGameIds), 3).slice(0, 3);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        {announcements.length > 0 && (
          <Card title="Announcements">
            <ul className="space-y-4">
              {announcements.slice(0, 3).map((a) => (
                <li key={a.id}>
                  <p className="font-semibold">{a.title}</p>
                  <p className="whitespace-pre-line text-sm text-slate-700">{a.body}</p>
                  <p className="mt-1 text-xs text-slate-400">{new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: league.timezone })}</p>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card title="Upcoming games" action={<Link href={`/l/${league.slug}/schedule`} className="text-sm text-blue-700 hover:underline">Full schedule</Link>}>
          {upcoming.length ? (
            <div className="space-y-2">{upcoming.map((g) => <GameCard key={g.id} game={g} slug={league.slug} teamsById={teamsById} venuesById={venuesById} tz={league.timezone} />)}</div>
          ) : <Empty>No upcoming games.</Empty>}
        </Card>
        <Card title="Recent results">
          {recent.length ? (
            <div className="space-y-2">{recent.map((g) => <GameCard key={g.id} game={g} slug={league.slug} teamsById={teamsById} venuesById={venuesById} tz={league.timezone} />)}</div>
          ) : <Empty>No results yet.</Empty>}
        </Card>
      </div>
      <div className="space-y-6">
        <Card title="Standings" action={<ShareButton title={`${league.name} standings`} />}>
          {teams.length ? <StandingsTable rows={standings} slug={league.slug} compact /> : <Empty>No teams yet.</Empty>}
        </Card>
        <Card title="League leaders" action={<Link href={`/l/${league.slug}/leaders`} className="text-sm text-blue-700 hover:underline">All</Link>}>
          {board.every((b) => !b.entries.length) ? <Empty>Stats appear after the first final.</Empty> : (
            <div className="space-y-4">
              {board.map(({ category, entries }) => (
                <div key={category.key}>
                  <p className="text-xs font-semibold uppercase text-slate-500">{category.label}</p>
                  <ol className="mt-1 space-y-0.5 text-sm">
                    {entries.map((e) => (
                      <li key={e.playerId} className="flex justify-between">
                        <Link className="hover:underline" href={`/l/${league.slug}/players/${e.playerId}`}>
                          {playerName(d.playersById.get(e.playerId))} <span className="text-xs text-slate-400">{teamsById.get(e.teamId)?.short_name || teamsById.get(e.teamId)?.name}</span>
                        </Link>
                        <span className="tabular-nums font-medium">{formatLeader(e.value, category.format)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
