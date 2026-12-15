// Season totals, league leaders, player trends and head-to-head history.

import type { Game, PlayerStatRow, PublicPlayer, Sport, StatLine } from "./types";
import { leaderCategories, playerScore, sumStats, type LeaderCategory } from "./sports";
import { resultFor } from "./standings";

export interface PlayerSeason {
  playerId: string;
  teamId: string;
  games: number;
  totals: StatLine;
}

/** Season totals per player, from the stat rows of final games only. */
export function seasonTotals(rows: PlayerStatRow[], finalGameIds: Set<string>): Map<string, PlayerSeason> {
  const byPlayer = new Map<string, PlayerSeason>();
  for (const r of rows) {
    if (!finalGameIds.has(r.game_id)) continue;
    const cur = byPlayer.get(r.player_id) ?? { playerId: r.player_id, teamId: r.team_id, games: 0, totals: {} };
    cur.games += 1;
    cur.totals = sumStats([cur.totals, r.stats]);
    cur.teamId = r.team_id;
    byPlayer.set(r.player_id, cur);
  }
  return byPlayer;
}

export interface LeaderEntry {
  playerId: string;
  teamId: string;
  value: number;
}

export function leaders(
  sport: Sport,
  seasons: Map<string, PlayerSeason>,
  limit = 5
): { category: LeaderCategory; entries: LeaderEntry[] }[] {
  return leaderCategories(sport).map((category) => {
    const entries: LeaderEntry[] = [];
    for (const s of seasons.values()) {
      if (!category.qualifies(s.totals, s.games)) continue;
      const v = category.value(s.totals, s.games);
      if (v === null || v === 0) continue;
      entries.push({ playerId: s.playerId, teamId: s.teamId, value: v });
    }
    entries.sort((a, b) => b.value - a.value);
    return { category, entries: entries.slice(0, limit) };
  });
}

export interface TrendRow {
  key: string;
  label: string;
  season: number; // per game over the season
  recent: number; // per game over the last N games
  change: number; // recent − season
}

/**
 * Player trends: the last `recentN` games compared with the season average,
 * per game, for each stat. `gameLog` must be oldest first.
 */
export function playerTrends(
  sport: Sport,
  gameLog: StatLine[],
  fields: { key: string; label: string }[],
  recentN = 3
): TrendRow[] {
  if (!gameLog.length) return [];
  const recent = gameLog.slice(-recentN);
  const avg = (lines: StatLine[], f: (s: StatLine) => number) => lines.reduce((a, s) => a + f(s), 0) / lines.length;
  const scoreKey = sport === "basketball" ? "pts" : "r";
  const all = [
    { key: scoreKey, label: sport === "basketball" ? "PTS" : "R", get: (s: StatLine) => playerScore(sport, s) },
    ...fields.filter((f) => f.key !== scoreKey).map((f) => ({ key: f.key, label: f.label, get: (s: StatLine) => s[f.key] ?? 0 })),
  ];
  return all.map(({ key, label, get }) => {
    const season = avg(gameLog, get);
    const r = avg(recent, get);
    return { key, label, season, recent: r, change: r - season };
  });
}

export interface HeadToHead {
  games: Game[];
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
}

/** Past results of `teamId` against `opponentId` (regular season and playoffs). */
export function headToHead(games: Game[], teamId: string, opponentId: string): HeadToHead {
  const list = games
    .filter(
      (g) =>
        (g.status === "final" || g.status === "forfeit") &&
        ((g.home_team_id === teamId && g.away_team_id === opponentId) ||
          (g.home_team_id === opponentId && g.away_team_id === teamId))
    )
    .sort((a, b) => a.start_at.localeCompare(b.start_at));
  let wins = 0, losses = 0, ties = 0, pf = 0, pa = 0;
  for (const g of list) {
    const r = resultFor({ ...g, is_playoff: false }, teamId);
    if (r === "W") wins++;
    else if (r === "L") losses++;
    else if (r === "T") ties++;
    if (g.status === "final") {
      const home = g.home_team_id === teamId;
      pf += (home ? g.home_score : g.away_score) ?? 0;
      pa += (home ? g.away_score : g.home_score) ?? 0;
    }
  }
  return { games: list, wins, losses, ties, pointsFor: pf, pointsAgainst: pa };
}

/** Team totals per game: the sum of every player's line in each final game. */
export function teamGameTotals(rows: PlayerStatRow[], teamId: string, finalGameIds: Set<string>): Map<string, StatLine> {
  const out = new Map<string, StatLine>();
  for (const r of rows) {
    if (r.team_id !== teamId || !finalGameIds.has(r.game_id)) continue;
    out.set(r.game_id, sumStats([out.get(r.game_id) ?? {}, r.stats]));
  }
  return out;
}

/** Names for the public pages; falls back gracefully when a player was removed. */
export function playersById(players: PublicPlayer[]): Map<string, PublicPlayer> {
  return new Map(players.map((p) => [p.id, p]));
}
