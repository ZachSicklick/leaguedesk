// Standings, updated automatically from final scores and forfeits.
//
// Ranking order (tiebreakers):
//   1. Win percentage (a tie counts as half a win)
//   2. Head-to-head record among the tied teams
//   3. Point (or run) differential
//   4. Points (or runs) scored
//   5. Team name, so the order is always the same

import type { Game, Team } from "./types";

export interface StandingRow {
  teamId: string;
  teamName: string;
  color: string;
  gp: number;
  w: number;
  l: number;
  t: number;
  pct: number;
  pf: number;
  pa: number;
  diff: number;
  streak: string; // e.g. "W3"
  last5: string; // e.g. "WWLWL", oldest first
  rank: number;
  tiebreak?: string; // which rule separated this team from the one above it
}

/** The result of one game for one team, or null if it doesn't count. */
export function resultFor(game: Game, teamId: string): "W" | "L" | "T" | null {
  if (game.is_playoff) return null;
  if (game.home_team_id !== teamId && game.away_team_id !== teamId) return null;
  if (game.status === "forfeit") {
    if (!game.forfeit_winner_id) return null;
    return game.forfeit_winner_id === teamId ? "W" : "L";
  }
  if (game.status !== "final" || game.home_score === null || game.away_score === null) return null;
  const mine = game.home_team_id === teamId ? game.home_score : game.away_score;
  const theirs = game.home_team_id === teamId ? game.away_score : game.home_score;
  return mine > theirs ? "W" : mine < theirs ? "L" : "T";
}

/** Games that count for the standings: regular season, final or forfeit. */
export function countedGames(games: Game[]): Game[] {
  return games
    .filter((g) => !g.is_playoff && (g.status === "final" || g.status === "forfeit"))
    .sort((a, b) => a.start_at.localeCompare(b.start_at));
}

export function computeStandings(teams: Team[], games: Game[]): StandingRow[] {
  const counted = countedGames(games);
  const rows: StandingRow[] = teams.map((team) => {
    let w = 0, l = 0, t = 0, pf = 0, pa = 0;
    const results: string[] = [];
    for (const g of counted) {
      const r = resultFor(g, team.id);
      if (!r) continue;
      results.push(r);
      if (r === "W") w++;
      else if (r === "L") l++;
      else t++;
      // Forfeits count in the record but not in points.
      if (g.status === "final") {
        const home = g.home_team_id === team.id;
        pf += (home ? g.home_score : g.away_score) ?? 0;
        pa += (home ? g.away_score : g.home_score) ?? 0;
      }
    }
    const gp = w + l + t;
    return {
      teamId: team.id,
      teamName: team.name,
      color: team.color,
      gp, w, l, t,
      pct: gp ? (w + 0.5 * t) / gp : 0,
      pf, pa,
      diff: pf - pa,
      streak: streakOf(results),
      last5: results.slice(-5).join(""),
      rank: 0,
    };
  });

  // Group teams with the same win %, then order each group with the tiebreakers.
  const byPct = new Map<string, StandingRow[]>();
  for (const r of rows) {
    const key = r.pct.toFixed(6);
    byPct.set(key, [...(byPct.get(key) ?? []), r]);
  }
  const ordered: StandingRow[] = [];
  for (const key of [...byPct.keys()].sort((a, b) => Number(b) - Number(a))) {
    ordered.push(...breakTie(byPct.get(key)!, counted));
  }
  ordered.forEach((r, i) => (r.rank = i + 1));
  return ordered;
}

function streakOf(results: string[]): string {
  if (!results.length) return "–";
  const last = results[results.length - 1];
  let k = 0;
  for (let i = results.length - 1; i >= 0 && results[i] === last; i--) k++;
  return `${last}${k}`;
}

/** Orders teams that have the same win %. */
function breakTie(group: StandingRow[], games: Game[]): StandingRow[] {
  if (group.length === 1) return group;
  const ids = new Set(group.map((r) => r.teamId));
  // Head-to-head win % among only the tied teams
  const h2h = new Map<string, number>();
  for (const r of group) {
    let w = 0, gp = 0;
    for (const g of games) {
      const opp = g.home_team_id === r.teamId ? g.away_team_id : g.away_team_id === r.teamId ? g.home_team_id : null;
      if (!opp || !ids.has(opp)) continue;
      const res = resultFor(g, r.teamId);
      if (!res) continue;
      gp++;
      w += res === "W" ? 1 : res === "T" ? 0.5 : 0;
    }
    h2h.set(r.teamId, gp ? w / gp : 0.5);
  }

  const sorted = [...group].sort(
    (a, b) =>
      h2h.get(b.teamId)! - h2h.get(a.teamId)! ||
      b.diff - a.diff ||
      b.pf - a.pf ||
      a.teamName.localeCompare(b.teamName)
  );
  // Note which rule decided each place, for the "tiebreaker" footnote.
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1], b = sorted[i];
    sorted[i].tiebreak =
      h2h.get(a.teamId) !== h2h.get(b.teamId) ? "head-to-head"
      : a.diff !== b.diff ? "differential"
      : a.pf !== b.pf ? "points scored"
      : "name";
  }
  return sorted;
}

export function formatPct(p: number): string {
  return p.toFixed(3).replace(/^0/, "");
}

/** Games behind the leader. */
export function gamesBehind(leader: StandingRow, row: StandingRow): string {
  const gb = (leader.w - row.w + (row.l - leader.l)) / 2;
  return gb <= 0 ? "–" : gb.toFixed(1).replace(/\.0$/, "");
}
