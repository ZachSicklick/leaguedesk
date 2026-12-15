import Link from "next/link";
import { loadLeague } from "@/lib/league-data";
import { leaders, seasonTotals } from "@/lib/analytics";
import { formatLeader } from "@/lib/sports";
import { playerName } from "@/lib/format";
import { Card, Empty, TeamDot } from "@/components/ui";
import ShareButton from "@/components/ShareButton";

export const metadata = { title: "League leaders" };

export default async function LeadersPage({ params }: { params: { slug: string } }) {
  const d = await loadLeague(params.slug);
  const board = leaders(d.league.sport, seasonTotals(d.stats, d.finalGameIds), 10);
  return (
    <div className="space-y-4">
      <div className="flex items-center">
        <h1 className="mr-auto text-2xl font-bold">League leaders</h1>
        <ShareButton title={`${d.league.name} leaders`} />
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {board.map(({ category, entries }) => (
          <Card key={category.key} title={category.label}>
            {entries.length === 0 ? <Empty>No qualified players yet.</Empty> : (
              <ol className="space-y-1.5 text-sm">
                {entries.map((e, i) => {
                  const team = d.teamsById.get(e.teamId);
                  return (
                    <li key={e.playerId} className="flex items-center gap-2">
                      <span className="w-5 text-slate-400">{i + 1}</span>
                      <TeamDot color={team?.color ?? "#ccc"} />
                      <Link href={`/l/${d.league.slug}/players/${e.playerId}`} className="flex-1 hover:underline">
                        {playerName(d.playersById.get(e.playerId))}
                      </Link>
                      <span className="font-semibold tabular-nums">{formatLeader(e.value, category.format)}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
