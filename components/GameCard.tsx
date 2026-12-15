import Link from "next/link";
import type { Game, Team, Venue } from "@/lib/types";
import { dateLabel, timeLabel } from "@/lib/format";
import { Badge, TeamDot } from "./ui";

/** One game as a row: teams, score or time, venue and status. */
export default function GameCard({
  game, slug, teamsById, venuesById, tz, showDate = true,
}: {
  game: Game;
  slug: string;
  teamsById: Map<string, Team>;
  venuesById: Map<string, Venue>;
  tz: string;
  showDate?: boolean;
}) {
  const home = game.home_team_id ? teamsById.get(game.home_team_id) : undefined;
  const away = game.away_team_id ? teamsById.get(game.away_team_id) : undefined;
  const venue = game.venue_id ? venuesById.get(game.venue_id) : undefined;
  const final = game.status === "final";
  const homeWon = final && (game.home_score ?? 0) > (game.away_score ?? 0);
  const awayWon = final && (game.away_score ?? 0) > (game.home_score ?? 0);

  return (
    <Link href={`/l/${slug}/games/${game.id}`} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:border-slate-400">
      <div className="w-20 shrink-0 text-xs text-slate-500">
        {showDate && <div>{dateLabel(game.start_at, tz)}</div>}
        <div>{timeLabel(game.start_at, tz)}</div>
      </div>
      <div className="flex-1 space-y-1 text-sm">
        <div className={`flex items-center gap-2 ${awayWon ? "font-bold" : ""}`}>
          <TeamDot color={away?.color ?? "#ccc"} /> <span className="flex-1">{away?.name ?? "TBD"}</span>
          {final && <span className="tabular-nums">{game.away_score}</span>}
        </div>
        <div className={`flex items-center gap-2 ${homeWon ? "font-bold" : ""}`}>
          <TeamDot color={home?.color ?? "#ccc"} /> <span className="flex-1">{home?.name ?? "TBD"} <span className="text-xs font-normal text-slate-400">home</span></span>
          {final && <span className="tabular-nums">{game.home_score}</span>}
        </div>
      </div>
      <div className="hidden w-40 shrink-0 text-right text-xs text-slate-500 sm:block">
        {venue?.name}
        {game.court && <div>{game.court}</div>}
      </div>
      <div className="w-20 shrink-0 text-right">
        <StatusBadge game={game} />
      </div>
    </Link>
  );
}

export function StatusBadge({ game }: { game: Game }) {
  switch (game.status) {
    case "final": return <Badge tone="slate">Final</Badge>;
    case "postponed": return <Badge tone="amber">Postponed</Badge>;
    case "cancelled": return <Badge tone="red">Cancelled</Badge>;
    case "forfeit": return <Badge tone="red">Forfeit</Badge>;
    default: return game.is_playoff ? <Badge tone="purple">Playoff</Badge> : <Badge tone="blue">Upcoming</Badge>;
  }
}
