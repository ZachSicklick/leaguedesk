// Loads everything the public league pages need, once per request.
// `cache` means the layout and the page share one set of queries.

import { cache } from "react";
import { notFound } from "next/navigation";
import { supabaseServer } from "./supabase/server";
import type { Announcement, Game, League, PlayerStatRow, PublicPlayer, Team, Venue } from "./types";
import { teamsMap } from "./format";

export interface LeagueData {
  league: League;
  teams: Team[];
  teamsById: Map<string, Team>;
  players: PublicPlayer[];
  playersById: Map<string, PublicPlayer>;
  games: Game[];
  venues: Venue[];
  venuesById: Map<string, Venue>;
  stats: PlayerStatRow[];
  finalGameIds: Set<string>;
  userId: string | null;
  isAdmin: boolean;
}

/**
 * Supabase returns at most 1,000 rows per request, and a season of stats can
 * be bigger, so this reads the rows in pages.
 */
async function fetchAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const PAGE = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error || !data) break;
    out.push(...data);
    if (data.length < PAGE) break;
  }
  return out;
}

export const loadLeague = cache(async (slug: string): Promise<LeagueData> => {
  const supabase = supabaseServer();
  const { data: league } = await supabase.from("leagues").select("*").eq("slug", slug).maybeSingle();
  if (!league) notFound();

  const [teams, players, games, venues, stats, user] = await Promise.all([
    supabase.from("teams").select("*").eq("league_id", league.id).order("name"),
    supabase.from("public_players").select("*").eq("league_id", league.id).order("first_name"),
    supabase.from("games").select("*").eq("league_id", league.id).order("start_at"),
    supabase.from("venues").select("*").eq("league_id", league.id).order("name"),
    fetchAll<PlayerStatRow>((a, b) => supabase.from("player_stats").select("*").eq("league_id", league.id).order("id").range(a, b)),
    supabase.auth.getUser(),
  ]);

  const teamList = (teams.data ?? []) as Team[];
  const playerList = (players.data ?? []) as PublicPlayer[];
  const gameList = (games.data ?? []) as Game[];
  const venueList = (venues.data ?? []) as Venue[];
  const userId = user.data.user?.id ?? null;

  return {
    league: league as League,
    teams: teamList,
    teamsById: teamsMap(teamList),
    players: playerList,
    playersById: new Map(playerList.map((p) => [p.id, p])),
    games: gameList,
    venues: venueList,
    venuesById: new Map(venueList.map((v) => [v.id, v])),
    stats,
    finalGameIds: new Set(gameList.filter((g) => g.status === "final").map((g) => g.id)),
    userId,
    isAdmin: !!userId && userId === league.owner_id,
  };
});

export const loadAnnouncements = cache(async (leagueId: string): Promise<Announcement[]> => {
  const { data } = await supabaseServer()
    .from("announcements")
    .select("*")
    .eq("league_id", leagueId)
    .order("created_at", { ascending: false })
    .limit(20);
  return (data ?? []) as Announcement[];
});
