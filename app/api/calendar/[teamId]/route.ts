// Calendar feed for one team: /api/calendar/<team id>
// Google and Apple Calendar fetch this every few hours.

import { createClient } from "@supabase/supabase-js";
import { buildIcs } from "@/lib/ics";
import type { Game, Team, Venue } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: { teamId: string } }) {
  // Public data only, so no sign-in is needed (calendar apps can't sign in).
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const teamId = params.teamId.replace(/\.ics$/, "");
  if (!/^[0-9a-f-]{36}$/i.test(teamId)) return new Response("Team not found", { status: 404 });

  const { data: team } = await supabase.from("teams").select("*").eq("id", teamId).maybeSingle();
  if (!team) return new Response("Team not found", { status: 404 });
  const { data: league } = await supabase.from("leagues").select("slug, name").eq("id", team.league_id).single();

  const [{ data: games }, { data: teams }, { data: venues }] = await Promise.all([
    supabase.from("games").select("*").or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`).order("start_at"),
    supabase.from("teams").select("*").eq("league_id", team.league_id),
    supabase.from("venues").select("*").eq("league_id", team.league_id),
  ]);
  const teamById = new Map(((teams ?? []) as Team[]).map((t) => [t.id, t]));
  const venueById = new Map(((venues ?? []) as Venue[]).map((v) => [v.id, v]));
  const origin = new URL(request.url).origin;

  const events = ((games ?? []) as Game[]).map((g) => {
    const home = teamById.get(g.home_team_id ?? "")?.name ?? "TBD";
    const away = teamById.get(g.away_team_id ?? "")?.name ?? "TBD";
    const v = g.venue_id ? venueById.get(g.venue_id) : undefined;
    let summary = `${away} at ${home}`;
    if (g.status === "final") summary += ` (Final ${g.away_score}-${g.home_score})`;
    if (g.status === "postponed") summary = `POSTPONED: ${summary}`;
    return {
      uid: g.id,
      start: new Date(g.start_at),
      minutes: g.duration_minutes,
      summary: `${league?.name ?? ""}: ${summary}`,
      location: v ? [v.name, g.court, v.address].filter(Boolean).join(", ") : g.court,
      description: g.status_reason || undefined,
      url: `${origin}/l/${league?.slug}/games/${g.id}`,
      cancelled: g.status === "cancelled",
    };
  });

  return new Response(buildIcs(`${team.name} (${league?.name ?? "LeagueDesk"})`, events), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${team.name.replace(/[^a-z0-9]+/gi, "-")}.ics"`,
      "Cache-Control": "public, max-age=900",
    },
  });
}
