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
import DemoViewSwitch, { isDemoLeague, parseDemoView } from "@/components/DemoViewSwitch";

export default async function LeagueHome({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { view?: string };
}) {
  const d = await loadLeague(params.slug);
  const { league, games, teams, teamsById, venuesById } = d;
  const announcements = await loadAnnouncements(league.id);
  const now = Date.now();
  const upcoming = games.filter((g) => g.status === "scheduled" && new Date(g.start_at).getTime() > now - 3 * 3600_000).slice(0, 6);
  const recent = games.filter((g) => g.status === "final" || g.status === "forfeit").slice(-6).reverse();
  const standings = computeStandings(teams, games);
  const board = leaders(league.sport, seasonTotals(d.stats, d.finalGameIds), 3).slice(0, 3);
  // Read-only "view as" preview, demo leagues only (public data, no auth).
  const demoView = isDemoLeague(league.slug) ? parseDemoView(searchParams.view) : null;
  const showDemoSwitch = isDemoLeague(league.slug);

  const rolePanel = demoView && (
    <div className="space-y-3 text-sm">
      {demoView === "coach" && (
        <>
          <p className="font-semibold">Next game days</p>
          {upcoming.length ? (
            <div className="space-y-2">{upcoming.slice(0, 3).map((g) => <GameCard key={g.id} game={g} slug={league.slug} teamsById={teamsById} venuesById={venuesById} tz={league.timezone} />)}</div>
          ) : <p className="text-slate-600">No upcoming games — the season is complete. See the final bracket.</p>}
          <p className="font-semibold">Playoff picture (top {league.playoff_teams})</p>
          <ol className="list-decimal space-y-0.5 pl-5">
            {standings.slice(0, league.playoff_teams).map((r) => (
              <li key={r.teamId}>{r.teamName} <span className="text-slate-500">({r.w}–{r.l}{r.t ? `–${r.t}` : ""})</span></li>
            ))}
          </ol>
          <p className="flex flex-wrap gap-3">
            <Link className="text-blue-700 hover:underline" href={`/l/${league.slug}/teams`}>Teams &amp; rosters</Link>
            <Link className="text-blue-700 hover:underline" href={`/l/${league.slug}/bracket`}>Playoff bracket</Link>
            <Link className="text-blue-700 hover:underline" href={`/l/${league.slug}/leaders`}>League leaders</Link>
          </p>
        </>
      )}
      {demoView === "parent" && (
        <>
          <p className="font-semibold">{league.is_youth ? "Next game" : "Your next game"}</p>
          {upcoming.length ? (
            <GameCard game={upcoming[0]} slug={league.slug} teamsById={teamsById} venuesById={venuesById} tz={league.timezone} />
          ) : <p className="text-slate-600">No upcoming games — the season is complete.</p>}
          {announcements.length > 0 && (
            <>
              <p className="font-semibold">Latest announcement</p>
              <p><span className="font-medium">{announcements[0].title}</span> — {announcements[0].body}</p>
            </>
          )}
          <p className="flex flex-wrap gap-3">
            <Link className="text-blue-700 hover:underline" href={`/l/${league.slug}/schedule`}>Full schedule</Link>
            <Link className="text-blue-700 hover:underline" href={`/l/${league.slug}/venues`}>Venues &amp; directions</Link>
            <Link className="text-blue-700 hover:underline" href={`/l/${league.slug}/rules`}>Rulebook</Link>
          </p>
        </>
      )}
      {demoView === "fan" && (
        <>
          <p className="font-semibold">Latest results</p>
          {recent.length ? (
            <div className="space-y-2">{recent.slice(0, 3).map((g) => <GameCard key={g.id} game={g} slug={league.slug} teamsById={teamsById} venuesById={venuesById} tz={league.timezone} />)}</div>
          ) : <p className="text-slate-600">No results yet.</p>}
          <p className="flex flex-wrap gap-3">
            <Link className="text-blue-700 hover:underline" href={`/l/${league.slug}/standings`}>Standings</Link>
            <Link className="text-blue-700 hover:underline" href={`/l/${league.slug}/leaders`}>League leaders</Link>
            <Link className="text-blue-700 hover:underline" href={`/l/${league.slug}/bracket`}>Playoff bracket</Link>
          </p>
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {showDemoSwitch && (
        <DemoViewSwitch slug={league.slug} view={demoView} isYouth={league.is_youth}>
          {rolePanel}
        </DemoViewSwitch>
      )}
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
    </div>
  );
}
