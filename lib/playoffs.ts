// Playoff seeding and the bracket.
//
// Seeds come straight from the standings (with their tiebreakers). The first
// round pairs the best seed with the worst (1 v 8, 4 v 5, 2 v 7, 3 v 6), in
// the usual bracket order so that 1 and 2 can only meet in the final.

import type { Game } from "./types";
import type { StandingRow } from "./standings";

/** Bracket order of seeds for the first round, by bracket size. */
const BRACKET_ORDER: Record<number, number[]> = {
  2: [1, 2],
  4: [1, 4, 2, 3],
  8: [1, 8, 4, 5, 2, 7, 3, 6],
};

export interface Matchup {
  slot: number;
  highSeed: number;
  lowSeed: number;
  homeTeamId: string; // the higher seed plays at home
  awayTeamId: string;
}

export function seedFirstRound(standings: StandingRow[], size: number): Matchup[] {
  const order = BRACKET_ORDER[size];
  if (!order) throw new Error(`Bracket size must be 2, 4 or 8, not ${size}`);
  if (standings.length < size) throw new Error(`The bracket needs ${size} teams, but the league has ${standings.length}.`);
  const seeds = standings.slice(0, size).map((r) => r.teamId); // seeds[0] is seed 1
  const out: Matchup[] = [];
  for (let i = 0; i < order.length; i += 2) {
    const hi = order[i], lo = order[i + 1];
    out.push({ slot: i / 2, highSeed: hi, lowSeed: lo, homeTeamId: seeds[hi - 1], awayTeamId: seeds[lo - 1] });
  }
  return out;
}

export function roundCount(size: number): number {
  return Math.round(Math.log2(size));
}

export function roundName(round: number, totalRounds: number): string {
  const fromEnd = totalRounds - round;
  if (fromEnd === 0) return "Final";
  if (fromEnd === 1) return "Semifinals";
  if (fromEnd === 2) return "Quarterfinals";
  return `Round ${round}`;
}

/** The winner of a finished playoff game, or null. Playoff games can't end in a tie. */
export function playoffWinner(g: Game): string | null {
  if (g.status === "forfeit") return g.forfeit_winner_id;
  if (g.status !== "final" || g.home_score === null || g.away_score === null) return null;
  if (g.home_score === g.away_score) return null;
  return g.home_score > g.away_score ? g.home_team_id : g.away_team_id;
}

export interface BracketCell {
  round: number;
  slot: number;
  game: Game | null;
  winnerId: string | null;
}

/** Arranges playoff games into rounds and slots for drawing the bracket. */
export function buildBracket(games: Game[], size: number): BracketCell[][] {
  const rounds = roundCount(size);
  const out: BracketCell[][] = [];
  for (let r = 1; r <= rounds; r++) {
    const slots = size / 2 ** r;
    const cells: BracketCell[] = [];
    for (let s = 0; s < slots; s++) {
      const game = games.find((g) => g.is_playoff && g.playoff_round === r && g.bracket_slot === s) ?? null;
      cells.push({ round: r, slot: s, game, winnerId: game ? playoffWinner(game) : null });
    }
    out.push(cells);
  }
  return out;
}

/**
 * The games of the next round, once every game of the current round has a
 * winner. Winners of slots 0 and 1 meet in slot 0, 2 and 3 in slot 1, and so
 * on. The team from the lower slot is listed as home. Returns [] if the round
 * isn't finished or the next round already exists.
 */
export function nextRoundMatchups(bracket: BracketCell[][]): { round: number; slot: number; homeTeamId: string; awayTeamId: string }[] {
  for (let r = 0; r < bracket.length - 1; r++) {
    const cur = bracket[r];
    const next = bracket[r + 1];
    if (next.some((c) => c.game)) continue; // next round already created
    if (!cur.every((c) => c.game && c.winnerId)) return [];
    return next.map((c, s) => ({
      round: r + 2,
      slot: s,
      homeTeamId: cur[2 * s].winnerId!,
      awayTeamId: cur[2 * s + 1].winnerId!,
    }));
  }
  return [];
}

export function champion(bracket: BracketCell[][]): string | null {
  const final = bracket[bracket.length - 1]?.[0];
  return final?.winnerId ?? null;
}
