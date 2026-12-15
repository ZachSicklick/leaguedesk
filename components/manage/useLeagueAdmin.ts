"use client";
// Loads one league's data for the commissioner console, including private
// player details (allowed by Row Level Security only for the league's owner).

import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Announcement, Game, League, Player, PlayerStatRow, Team, Venue } from "@/lib/types";

export interface AdminData {
  league: League;
  teams: Team[];
  players: Player[];
  venues: Venue[];
  games: Game[];
  stats: PlayerStatRow[];
  invites: Record<string, string>; // team id → coach code
  announcements: Announcement[];
}

export function useLeagueAdmin(slug: string) {
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const supabase = supabaseBrowser();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      window.location.href = `/login?next=/manage/${slug}`;
      return;
    }
    const { data: league, error: e1 } = await supabase.from("leagues").select("*").eq("slug", slug).maybeSingle();
    if (e1 || !league) {
      setError(e1?.message ?? "League not found.");
      setLoading(false);
      return;
    }
    if (league.owner_id !== auth.user.id) {
      setError("Only this league's commissioner can manage it.");
      setLoading(false);
      return;
    }
    const id = league.id;
    const stats: PlayerStatRow[] = [];
    for (let from = 0; ; from += 1000) {
      const { data: page } = await supabase.from("player_stats").select("*").eq("league_id", id).order("id").range(from, from + 999);
      stats.push(...((page ?? []) as PlayerStatRow[]));
      if (!page || page.length < 1000) break;
    }
    const [teams, players, venues, games, invites, ann] = await Promise.all([
      supabase.from("teams").select("*").eq("league_id", id).order("name"),
      supabase.from("players").select("*").eq("league_id", id).order("last_name"),
      supabase.from("venues").select("*").eq("league_id", id).order("name"),
      supabase.from("games").select("*").eq("league_id", id).order("start_at"),
      supabase.from("team_invites").select("team_id, code"),
      supabase.from("announcements").select("*").eq("league_id", id).order("created_at", { ascending: false }),
    ]);
    setData({
      league: league as League,
      teams: (teams.data ?? []) as Team[],
      players: (players.data ?? []) as Player[],
      venues: (venues.data ?? []) as Venue[],
      games: (games.data ?? []) as Game[],
      stats,
      invites: Object.fromEntries((invites.data ?? []).map((r) => [r.team_id, r.code])),
      announcements: (ann.data ?? []) as Announcement[],
    });
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, loading, reload };
}

export interface TabProps {
  data: AdminData;
  reload: () => Promise<void>;
}
