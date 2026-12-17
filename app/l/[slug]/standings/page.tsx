import { loadLeague } from "@/lib/league-data";
import { computeStandings } from "@/lib/standings";
import { Card, Empty } from "@/components/ui";
import StandingsTable from "@/components/StandingsTable";
import ShareButton from "@/components/ShareButton";

export const metadata = { title: "Standings" };

export default async function StandingsPage({ params }: { params: { slug: string } }) {
  const { league, teams, games } = await loadLeague(params.slug);
  const rows = computeStandings(teams, games);
  const top = rows[0];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">Standings</h1>
        <ShareButton
          title={`${league.name} standings`}
          text={top && top.gp ? `${top.teamName} leads ${league.name} at ${top.w}-${top.l}${top.t ? `-${top.t}` : ""}.` : undefined}
        />
      </div>
      <Card>
        {teams.length ? <StandingsTable rows={rows} slug={league.slug} playoffLine={Math.min(league.playoff_teams, rows.length)} sport={league.sport} /> : <Empty>No teams yet.</Empty>}
      </Card>
      <div className="text-xs text-slate-500 space-y-1">
        <p>Updated automatically from final scores. Forfeits count as a win and a loss, with no points. A tie counts as half a win.</p>
        <p>Tiebreakers, in order: head-to-head record among the tied teams, point differential, points scored. † marks a place decided by a tiebreaker.</p>
        <p>The dashed line marks the {league.playoff_teams} playoff spots.</p>
      </div>
    </div>
  );
}
