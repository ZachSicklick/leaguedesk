import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, LineChart } from "lucide-react";
import { loadLeague } from "@/lib/league-data";
import { computeStandings } from "@/lib/standings";
import { seasonTotals } from "@/lib/analytics";
import { onColor } from "@/lib/format";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Card, Empty } from "@/components/ui";
import GameCard from "@/components/GameCard";
import SeasonStatsTable from "@/components/SeasonStatsTable";
import FollowButton from "@/components/FollowButton";
import CalendarLinks from "@/components/CalendarLinks";

export async function generateMetadata({ params }: { params: { slug: string; teamId: string } }) {
  const { teamsById } = await loadLeague(params.slug);
  return { title: teamsById.get(params.teamId)?.name ?? "Team" };
}

export default async function TeamPage({ params }: { params: { slug: string; teamId: string } }) {
  const d = await loadLeague(params.slug);
  const { league, teams, games, teamsById, venuesById } = d;
  const team = teamsById.get(params.teamId);
  if (!team) notFound();

  const row = computeStandings(teams, games).find((r) => r.teamId === team.id);
  const roster = d.players.filter((p) => p.team_id === team.id).sort((a, b) => (parseInt(a.jersey) || 999) - (parseInt(b.jersey) || 999));
  const teamGames = games.filter((g) => g.home_team_id === team.id || g.away_team_id === team.id);
  const seasons = seasonTotals(d.stats, d.finalGameIds);

  let following = false;
  if (d.userId) {
    const { data } = await supabaseServer().from("follows").select("team_id").eq("team_id", team.id).maybeSingle();
    following = !!data;
  }
  const isStaff = d.isAdmin || (!!d.userId && d.userId === team.coach_user_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-xl text-xl font-black" style={{ background: team.color, color: onColor(team.color) }}>
          {team.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={team.logo_url} alt="" className="h-14 w-14 rounded-lg object-contain" />
          ) : (team.short_name || team.name).slice(0, 3).toUpperCase()}
        </span>
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">{team.name} {team.is_pro && <Badge tone="purple">Pro</Badge>}</h1>
          <p className="text-slate-600">
            {row ? `${row.w}-${row.l}${row.t ? `-${row.t}` : ""} · ${ordinal(row.rank)} place` : "No games yet"}
            {team.coach_name && ` · Coach ${team.coach_name}`}
          </p>
        </div>
        <FollowButton teamId={team.id} signedIn={!!d.userId} initial={following} />
        {isStaff && (
          <Link href={`/l/${league.slug}/teams/${team.id}/pro`} className="inline-flex items-center gap-2 rounded-md bg-purple-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-purple-800">
            <LineChart className="h-4 w-4" /> Coach tools
          </Link>
        )}
      </div>

      <Card title="Roster and season stats">
        {roster.length ? <SeasonStatsTable sport={league.sport} players={roster} seasons={seasons} slug={league.slug} /> : <Empty>No players on this roster yet.</Empty>}
        {league.is_youth && <p className="mt-3 text-xs text-slate-500">Youth league: players show first name and last initial unless a guardian chooses otherwise.</p>}
      </Card>

      <Card title="Schedule and results" action={<span className="flex items-center gap-1 text-sm text-slate-500"><CalendarPlus className="h-4 w-4" /> Add to calendar below</span>}>
        {teamGames.length ? (
          <div className="space-y-2">
            {teamGames.map((g) => <GameCard key={g.id} game={g} slug={league.slug} teamsById={teamsById} venuesById={venuesById} tz={league.timezone} />)}
          </div>
        ) : <Empty>No games yet.</Empty>}
        <div className="mt-4 border-t border-slate-100 pt-4">
          <CalendarLinks teamId={team.id} teamName={team.name} />
        </div>
      </Card>
    </div>
  );
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
