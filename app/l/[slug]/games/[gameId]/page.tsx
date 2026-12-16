import Link from "next/link";
import { notFound } from "next/navigation";
import { CloudRain, MapPin } from "lucide-react";
import { loadLeague } from "@/lib/league-data";
import { playerScore, scoreLabel, statFields, sumStats } from "@/lib/sports";
import { dateLabel, mapsLink, playerName, timeLabel, timeZoneLabel } from "@/lib/format";
import { forecastFor } from "@/lib/weather";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Card, Empty, Notice, TeamDot } from "@/components/ui";
import { StatusBadge } from "@/components/GameCard";
import ShareButton from "@/components/ShareButton";
import RsvpPanel, { type RsvpPlayer } from "@/components/RsvpPanel";
import type { Team } from "@/lib/types";

export async function generateMetadata({ params }: { params: { slug: string; gameId: string } }) {
  const { league, games, teamsById } = await loadLeague(params.slug);
  const g = games.find((x) => x.id === params.gameId);
  if (!g) return { title: "Game" };
  const home = teamsById.get(g.home_team_id ?? "")?.name ?? "TBD";
  const away = teamsById.get(g.away_team_id ?? "")?.name ?? "TBD";
  const title = g.status === "final" ? `${away} ${g.away_score}, ${home} ${g.home_score} (Final)` : `${away} at ${home}`;
  const description =
    g.status === "final"
      ? `Final score and box score — ${league.name} ${league.season_name}.`
      : `${dateLabel(g.start_at, league.timezone, { weekday: "long" })} · ${timeLabel(g.start_at, league.timezone)} ${timeZoneLabel(g.start_at, league.timezone)} — ${league.name} ${league.season_name}.`;
  // Dynamic score-card image (opengraph-image.tsx in this folder).
  const image = {
    url: `/l/${params.slug}/games/${params.gameId}/opengraph-image`,
    width: 1200,
    height: 630,
    alt: title,
  };
  return {
    title,
    description,
    openGraph: { title, description, type: "website" as const, images: [image] },
    twitter: { card: "summary_large_image" as const, title, description, images: [image.url] },
  };
}

export default async function GamePage({ params }: { params: { slug: string; gameId: string } }) {
  const d = await loadLeague(params.slug);
  const { league, teamsById } = d;
  const game = d.games.find((g) => g.id === params.gameId);
  if (!game) notFound();
  const home = teamsById.get(game.home_team_id ?? "");
  const away = teamsById.get(game.away_team_id ?? "");
  const venue = game.venue_id ? d.venuesById.get(game.venue_id) : undefined;
  const final = game.status === "final";
  const rows = d.stats.filter((s) => s.game_id === game.id);

  // Weather for outdoor venues (Advanced)
  const weather =
    league.tier === "advanced" && venue?.is_outdoor && venue.latitude != null && venue.longitude != null && game.status === "scheduled"
      ? await forecastFor(venue.latitude, venue.longitude, game.start_at)
      : null;

  // RSVPs: what this user can answer, and attendance for team staff.
  const rsvp = d.userId ? await loadRsvps(game.id, [home, away].filter(Boolean) as Team[], d.userId, d.isAdmin) : null;

  const shareText = final
    ? `Final: ${away?.name} ${game.away_score}, ${home?.name} ${game.home_score}`
    : `${away?.name} at ${home?.name}, ${dateLabel(game.start_at, league.timezone)} ${timeLabel(game.start_at, league.timezone)}`;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <StatusBadge game={game} />
          {game.is_playoff && <Badge tone="purple">Playoffs · round {game.playoff_round}</Badge>}
          <span>{dateLabel(game.start_at, league.timezone, { weekday: "long" })} · {timeLabel(game.start_at, league.timezone)} {timeZoneLabel(game.start_at, league.timezone)}</span>
          <span className="ml-auto"><ShareButton title={shareText} text={shareText} /></span>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          <TeamSide team={away} slug={league.slug} label="Away" />
          <div className="text-center text-4xl font-black tabular-nums">
            {final ? `${game.away_score} – ${game.home_score}` : "vs"}
          </div>
          <TeamSide team={home} slug={league.slug} label="Home" right />
        </div>
        {game.status_reason && (
          <div className="mt-4"><Notice tone={game.status === "scheduled" ? "info" : "warn"}>{game.status_reason}</Notice></div>
        )}
        {venue && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <MapPin className="h-4 w-4 text-slate-500" />
            <span className="font-medium">{venue.name}</span>
            {game.court && <span>· {game.court}</span>}
            {venue.address && <a className="text-blue-700 hover:underline" href={mapsLink(venue.address)} target="_blank" rel="noreferrer">Map</a>}
          </div>
        )}
        {weather && (
          <div className="mt-4 flex items-center gap-3 rounded-lg bg-sky-50 p-3 text-sm">
            <CloudRain className="h-5 w-5 text-sky-700" />
            <span>
              Forecast at game time: <b>{weather.summary}</b>, {weather.tempF}°F, {weather.rainChance}% chance of rain, wind {weather.windMph} mph.
              {weather.rainChance >= 60 && <b className="text-red-700"> Rainout risk.</b>}
            </span>
          </div>
        )}
      </div>

      {rsvp && (rsvp.mine.length > 0 || rsvp.attendance.length > 0) && (
        <RsvpPanel gameId={game.id} mine={rsvp.mine} attendance={rsvp.attendance} />
      )}

      {final && (
        <div className="grid gap-6">
          {[away, home].map((team) => team && (
            <Card key={team.id} title={<span className="flex items-center gap-2"><TeamDot color={team.color} />{team.name} box score</span>}>
              <BoxScore sport={league.sport} rows={rows.filter((r) => r.team_id === team.id)} names={d.playersById} slug={league.slug} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function TeamSide({ team, slug, label, right }: { team?: Team; slug: string; label: string; right?: boolean }) {
  return (
    <div className={right ? "text-right" : ""}>
      <p className="text-xs uppercase text-slate-500">{label}</p>
      {team ? (
        <Link href={`/l/${slug}/teams/${team.id}`} className={`flex items-center gap-2 text-lg font-bold hover:underline ${right ? "justify-end" : ""}`}>
          <TeamDot color={team.color} /> {team.name}
        </Link>
      ) : <p className="text-lg font-bold">TBD</p>}
    </div>
  );
}

function BoxScore({ sport, rows, names, slug }: { sport: import("@/lib/types").Sport; rows: import("@/lib/types").PlayerStatRow[]; names: Map<string, import("@/lib/types").PublicPlayer>; slug: string }) {
  if (!rows.length) return <Empty>No player stats were entered for this game.</Empty>;
  const fields = statFields(sport);
  const total = sumStats(rows.map((r) => r.stats));
  const sorted = [...rows].sort((a, b) => playerScore(sport, b.stats) - playerScore(sport, a.stats));
  return (
    <div className="overflow-x-auto">
      <table className="stat-table">
        <thead>
          <tr>
            <th>Player</th>
            <th className="num">{scoreLabel(sport)}</th>
            {fields.map((f) => <th key={f.key} className="num" title={f.name}>{f.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => {
            const p = names.get(r.player_id);
            return (
              <tr key={r.player_id}>
                <td>
                  <Link href={`/l/${slug}/players/${r.player_id}`} className="hover:underline">
                    <span className="mr-1 text-slate-400">{p?.jersey}</span>{playerName(p)}
                  </Link>
                </td>
                <td className="num font-semibold">{playerScore(sport, r.stats)}</td>
                {fields.map((f) => <td key={f.key} className="num">{r.stats[f.key] ?? 0}</td>)}
              </tr>
            );
          })}
          <tr className="font-semibold">
            <td>Team</td>
            <td className="num">{playerScore(sport, total)}</td>
            {fields.map((f) => <td key={f.key} className="num">{total[f.key] ?? 0}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

async function loadRsvps(gameId: string, teams: Team[], userId: string, isAdmin: boolean) {
  const supabase = supabaseServer();
  // RLS returns only the players this user may see: their own, their child's,
  // or (for coaches and the commissioner) the whole roster.
  const { data: players } = await supabase
    .from("players")
    .select("id, first_name, last_name, jersey, team_id, user_id, guardian_user_id")
    .in("team_id", teams.map((t) => t.id));
  const { data: answers } = await supabase.from("rsvps").select("player_id, status").eq("game_id", gameId);
  const status = new Map((answers ?? []).map((a) => [a.player_id, a.status as RsvpPlayer["status"]]));

  const list = (players ?? []).map((p) => ({
    id: p.id,
    name: `${p.first_name} ${p.last_name}`.trim(),
    jersey: p.jersey,
    teamId: p.team_id,
    status: status.get(p.id) ?? null,
    mineOrChild: p.user_id === userId || p.guardian_user_id === userId,
  }));

  // Game-day attendance is a Pro tool: the coach of a Pro team, or the commissioner.
  const staffTeams = teams.filter((t) => isAdmin || (t.coach_user_id === userId && t.is_pro));
  const attendance = staffTeams.map((t) => ({
    teamName: t.name,
    players: list.filter((p) => p.teamId === t.id),
  }));
  return { mine: list.filter((p) => p.mineOrChild), attendance };
}
