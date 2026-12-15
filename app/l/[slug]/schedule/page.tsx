import Link from "next/link";
import { loadLeague } from "@/lib/league-data";
import { dateLabel, dayKey } from "@/lib/format";
import { Card, Empty } from "@/components/ui";
import GameCard from "@/components/GameCard";
import ShareButton from "@/components/ShareButton";

export const metadata = { title: "Schedule" };

export default async function SchedulePage({ params, searchParams }: { params: { slug: string }; searchParams: { team?: string } }) {
  const { league, games, teams, teamsById, venuesById } = await loadLeague(params.slug);
  const teamId = searchParams.team;
  const list = teamId ? games.filter((g) => g.home_team_id === teamId || g.away_team_id === teamId) : games;

  const byDay = new Map<string, typeof list>();
  for (const g of list) {
    const k = dayKey(g.start_at, league.timezone);
    byDay.set(k, [...(byDay.get(k) ?? []), g]);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">Schedule</h1>
        <ShareButton title={`${league.name} schedule`} />
      </div>
      <div className="flex flex-wrap gap-2 text-sm no-print">
        <Link href={`/l/${league.slug}/schedule`} className={`rounded-full border px-3 py-1 ${!teamId ? "border-ink bg-ink text-white" : "border-slate-300 bg-white"}`}>All teams</Link>
        {teams.map((t) => (
          <Link key={t.id} href={`/l/${league.slug}/schedule?team=${t.id}`} className={`rounded-full border px-3 py-1 ${teamId === t.id ? "border-ink bg-ink text-white" : "border-slate-300 bg-white"}`}>
            {t.name}
          </Link>
        ))}
      </div>
      <p className="text-xs text-slate-500">Times are in the league&apos;s time zone ({league.timezone.replace("_", " ")}).</p>
      {list.length === 0 ? (
        <Card><Empty>No games scheduled yet.</Empty></Card>
      ) : (
        [...byDay.entries()].map(([day, dayGames]) => (
          <section key={day}>
            <h2 className="mb-2 text-sm font-semibold text-slate-600">
              {dateLabel(dayGames[0].start_at, league.timezone, { weekday: "long", year: "numeric" })}
            </h2>
            <div className="space-y-2">
              {dayGames.map((g) => (
                <GameCard key={g.id} game={g} slug={league.slug} teamsById={teamsById} venuesById={venuesById} tz={league.timezone} showDate={false} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
