import Link from "next/link";
import { Trophy } from "lucide-react";
import { loadLeague } from "@/lib/league-data";
import { buildBracket, champion, roundCount, roundName } from "@/lib/playoffs";
import { dateLabel, timeLabel } from "@/lib/format";
import { Card, Empty, TeamDot } from "@/components/ui";
import ShareButton from "@/components/ShareButton";

export const metadata = { title: "Playoffs" };

export default async function BracketPage({ params }: { params: { slug: string } }) {
  const { league, games, teamsById } = await loadLeague(params.slug);
  const playoffGames = games.filter((g) => g.is_playoff);
  if (!playoffGames.length) {
    return (
      <Card title="Playoffs">
        <Empty>The bracket appears here once the commissioner seeds the playoffs. The top {league.playoff_teams} teams in the standings make it.</Empty>
      </Card>
    );
  }
  const size = league.playoff_teams;
  const bracket = buildBracket(playoffGames, size);
  const champ = champion(bracket);
  const total = roundCount(size);

  return (
    <div className="space-y-4">
      <div className="flex items-center">
        <h1 className="mr-auto text-2xl font-bold">Playoffs</h1>
        <ShareButton title={`${league.name} playoff bracket`} />
      </div>
      {champ && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <Trophy className="h-8 w-8 text-amber-600" />
          <div>
            <p className="text-sm text-amber-800">{league.season_name} champion</p>
            <p className="text-xl font-bold">{teamsById.get(champ)?.name}</p>
          </div>
        </div>
      )}
      <div className="flex gap-6 overflow-x-auto pb-4">
        {bracket.map((round, r) => (
          <div key={r} className="flex min-w-[220px] flex-col justify-around gap-4">
            <h2 className="text-center text-sm font-semibold text-slate-600">{roundName(r + 1, total)}</h2>
            {round.map((cell) => {
              const g = cell.game;
              if (!g) {
                return <div key={cell.slot} className="rounded-lg border border-dashed border-slate-300 p-3 text-center text-xs text-slate-400">Waiting for winners</div>;
              }
              const sides = [
                { id: g.home_team_id, score: g.home_score },
                { id: g.away_team_id, score: g.away_score },
              ];
              return (
                <Link key={cell.slot} href={`/l/${league.slug}/games/${g.id}`} className="block rounded-lg border border-slate-200 bg-white p-2 text-sm hover:border-slate-400">
                  {sides.map((s) => {
                    const t = s.id ? teamsById.get(s.id) : undefined;
                    return (
                      <div key={s.id ?? "tbd"} className={`flex items-center gap-2 px-1 py-1 ${cell.winnerId && cell.winnerId === s.id ? "font-bold" : cell.winnerId ? "text-slate-400" : ""}`}>
                        <TeamDot color={t?.color ?? "#ccc"} />
                        <span className="flex-1">{t?.name ?? "TBD"}</span>
                        {g.status === "final" && <span className="tabular-nums">{s.score}</span>}
                      </div>
                    );
                  })}
                  {g.status === "scheduled" && <p className="px-1 text-xs text-slate-500">{dateLabel(g.start_at, league.timezone)} · {timeLabel(g.start_at, league.timezone)}</p>}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
