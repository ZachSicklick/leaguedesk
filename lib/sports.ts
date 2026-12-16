// Stat rules for each sport. Baseball and softball share one set of rules.
//
// Each player's stats for one game are stored as a small object, for example
// { fgm: 5, fga: 11, tpm: 1, ... }. This file says which stats each sport has,
// how to total them, which numbers are impossible (the stat error checker),
// and how to compute the advanced stats.

import type { Sport, StatLine } from "./types";

export interface StatField {
  key: string;
  label: string; // short column header
  name: string; // full name, for tooltips and the AI prompt
}

export const BASKETBALL_FIELDS: StatField[] = [
  { key: "fgm", label: "FGM", name: "field goals made (2s and 3s)" },
  { key: "fga", label: "FGA", name: "field goals attempted (2s and 3s)" },
  { key: "tpm", label: "3PM", name: "three-pointers made" },
  { key: "tpa", label: "3PA", name: "three-pointers attempted" },
  { key: "ftm", label: "FTM", name: "free throws made" },
  { key: "fta", label: "FTA", name: "free throws attempted" },
  { key: "reb", label: "REB", name: "rebounds" },
  { key: "ast", label: "AST", name: "assists" },
  { key: "stl", label: "STL", name: "steals" },
  { key: "blk", label: "BLK", name: "blocks" },
  { key: "tov", label: "TO", name: "turnovers" },
  { key: "pf", label: "PF", name: "personal fouls" },
];

export const BASEBALL_FIELDS: StatField[] = [
  { key: "ab", label: "AB", name: "at bats" },
  { key: "r", label: "R", name: "runs" },
  { key: "h", label: "H", name: "hits" },
  { key: "d", label: "2B", name: "doubles" },
  { key: "t", label: "3B", name: "triples" },
  { key: "hr", label: "HR", name: "home runs" },
  { key: "rbi", label: "RBI", name: "runs batted in" },
  { key: "bb", label: "BB", name: "walks" },
  { key: "hbp", label: "HBP", name: "hit by pitch" },
  { key: "so", label: "SO", name: "strikeouts" },
  { key: "sf", label: "SF", name: "sacrifice flies" },
];

export function statFields(sport: Sport): StatField[] {
  return sport === "basketball" ? BASKETBALL_FIELDS : BASEBALL_FIELDS;
}

/** Points (basketball) or runs (baseball and softball) a player scored. */
export function playerScore(sport: Sport, s: StatLine): number {
  if (sport === "basketball") {
    // A made 3 is counted in fgm (2 points) plus 1 extra point.
    return 2 * n(s.fgm) + n(s.tpm) + n(s.ftm);
  }
  return n(s.r);
}

export function scoreLabel(sport: Sport): string {
  return sport === "basketball" ? "PTS" : "R";
}

function n(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/** Adds up stat lines (for season totals or team totals). */
export function sumStats(lines: StatLine[]): StatLine {
  const total: StatLine = {};
  for (const line of lines) {
    for (const [k, v] of Object.entries(line)) total[k] = (total[k] ?? 0) + n(v);
  }
  return total;
}

// ---------------------------------------------------------------------------
// Stat error checker
//   errors: impossible numbers; the line cannot be saved.
//   warnings: unusual numbers worth a second look; saving is allowed.
// ---------------------------------------------------------------------------

export interface StatCheck {
  errors: string[];
  warnings: string[];
}

export function checkStatLine(sport: Sport, s: StatLine, who = "This player"): StatCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fields = statFields(sport);

  for (const f of fields) {
    const v = s[f.key];
    if (v === undefined || v === null) continue;
    if (!Number.isInteger(v) || v < 0) errors.push(`${who}: ${f.label} must be a whole number, 0 or more.`);
  }
  if (errors.length) return { errors, warnings };

  const more = (made: string, att: string, mLabel: string, aLabel: string) => {
    if (n(s[made]) > n(s[att])) errors.push(`${who}: ${mLabel} (${n(s[made])}) is more than ${aLabel} (${n(s[att])}).`);
  };

  if (sport === "basketball") {
    more("fgm", "fga", "FGM", "FGA");
    more("tpm", "tpa", "3PM", "3PA");
    more("ftm", "fta", "FTM", "FTA");
    if (n(s.tpm) > n(s.fgm)) errors.push(`${who}: 3PM (${n(s.tpm)}) is more than FGM (${n(s.fgm)}). Made 3s count as field goals.`);
    if (n(s.tpa) > n(s.fga)) errors.push(`${who}: 3PA (${n(s.tpa)}) is more than FGA (${n(s.fga)}). 3-point tries count as field goal tries.`);
    if (n(s.pf) > 6) warnings.push(`${who}: ${n(s.pf)} fouls is more than most leagues allow.`);
    if (playerScore(sport, s) > 80) warnings.push(`${who}: ${playerScore(sport, s)} points is unusually high.`);
  } else {
    if (n(s.h) > n(s.ab)) errors.push(`${who}: H (${n(s.h)}) is more than AB (${n(s.ab)}).`);
    const xbh = n(s.d) + n(s.t) + n(s.hr);
    if (xbh > n(s.h)) errors.push(`${who}: 2B + 3B + HR (${xbh}) is more than H (${n(s.h)}).`);
    if (n(s.so) > n(s.ab)) errors.push(`${who}: SO (${n(s.so)}) is more than AB (${n(s.ab)}).`);
    if (n(s.so) + n(s.h) > n(s.ab)) errors.push(`${who}: SO + H (${n(s.so) + n(s.h)}) is more than AB (${n(s.ab)}).`);
    if (n(s.r) < n(s.hr)) errors.push(`${who}: R (${n(s.r)}) is less than HR (${n(s.hr)}). Each home run is a run.`);
    if (n(s.rbi) < n(s.hr)) errors.push(`${who}: RBI (${n(s.rbi)}) is less than HR (${n(s.hr)}). Each home run drives in at least the batter.`);
    const pa = n(s.ab) + n(s.bb) + n(s.hbp) + n(s.sf);
    // A pinch runner can score without batting, so this is only a warning.
    if (n(s.r) > pa) warnings.push(`${who}: R (${n(s.r)}) is more than plate appearances (${pa}). Fine for a pinch runner.`);
    if (pa > 10) warnings.push(`${who}: ${pa} plate appearances in one game is unusually high.`);
  }
  return { errors, warnings };
}

/**
 * Checks a whole box score: every player's line, team-level impossibilities
 * (basketball assists cannot exceed made baskets), plus whether the players'
 * points or runs add up to the team's final score.
 */
export function checkBoxScore(
  sport: Sport,
  lines: { name: string; teamName: string; teamSide: "home" | "away"; stats: StatLine }[],
  homeScore: number | null,
  awayScore: number | null
): StatCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  for (const l of lines) {
    const c = checkStatLine(sport, l.stats, l.name);
    errors.push(...c.errors);
    warnings.push(...c.warnings);
  }
  const sides: ["home" | "away", number | null][] = [
    ["home", homeScore],
    ["away", awayScore],
  ];
  for (const [side, score] of sides) {
    const teamLines = lines.filter((l) => l.teamSide === side);
    if (teamLines.length === 0) continue;
    // Every assist needs a made basket to assist on, so a team's assists
    // can never outnumber its field goals made.
    if (sport === "basketball") {
      const ast = teamLines.reduce((a, l) => a + n(l.stats.ast), 0);
      const fgm = teamLines.reduce((a, l) => a + n(l.stats.fgm), 0);
      if (ast > fgm) {
        errors.push(
          `${teamLines[0].teamName}: team assists (${ast}) cannot exceed made baskets (${fgm}).`
        );
      }
    }
    if (score === null) continue;
    const sum = teamLines.reduce((a, l) => a + playerScore(sport, l.stats), 0);
    if (sum !== score) {
      const what = sport === "basketball" ? "points" : "runs";
      warnings.push(
        `${teamLines[0].teamName}: players' ${what} add up to ${sum}, but the final score says ${score}.`
      );
    }
  }
  return { errors, warnings };
}

// ---------------------------------------------------------------------------
// Advanced stats (Pro)
// ---------------------------------------------------------------------------

/** Effective field goal %: (FGM + 0.5 × 3PM) / FGA. Null when no attempts. */
export function efgPct(s: StatLine): number | null {
  return n(s.fga) ? (n(s.fgm) + 0.5 * n(s.tpm)) / n(s.fga) : null;
}

/** Assist-to-turnover ratio. Null when there are no turnovers. */
export function astToRatio(s: StatLine): number | null {
  return n(s.tov) ? n(s.ast) / n(s.tov) : null;
}

export function fgPct(s: StatLine): number | null {
  return n(s.fga) ? n(s.fgm) / n(s.fga) : null;
}

export function ftPct(s: StatLine): number | null {
  return n(s.fta) ? n(s.ftm) / n(s.fta) : null;
}

/** Batting average: H / AB. */
export function battingAvg(s: StatLine): number | null {
  return n(s.ab) ? n(s.h) / n(s.ab) : null;
}

/** On-base percentage: (H + BB + HBP) / (AB + BB + HBP + SF). */
export function obp(s: StatLine): number | null {
  const den = n(s.ab) + n(s.bb) + n(s.hbp) + n(s.sf);
  return den ? (n(s.h) + n(s.bb) + n(s.hbp)) / den : null;
}

/** Slugging: total bases / AB. */
export function slg(s: StatLine): number | null {
  if (!n(s.ab)) return null;
  const singles = n(s.h) - n(s.d) - n(s.t) - n(s.hr);
  return (singles + 2 * n(s.d) + 3 * n(s.t) + 4 * n(s.hr)) / n(s.ab);
}

export interface AdvancedStat {
  key: string;
  label: string;
  name: string;
  value: (s: StatLine) => number | null;
  format: "pct" | "avg" | "ratio";
}

export function advancedStats(sport: Sport): AdvancedStat[] {
  if (sport === "basketball") {
    return [
      { key: "efg", label: "eFG%", name: "Effective field goal %", value: efgPct, format: "pct" },
      { key: "fgp", label: "FG%", name: "Field goal %", value: fgPct, format: "pct" },
      { key: "ftp", label: "FT%", name: "Free throw %", value: ftPct, format: "pct" },
      { key: "asto", label: "AST/TO", name: "Assist-to-turnover ratio", value: astToRatio, format: "ratio" },
    ];
  }
  return [
    { key: "avg", label: "AVG", name: "Batting average", value: battingAvg, format: "avg" },
    { key: "obp", label: "OBP", name: "On-base percentage", value: obp, format: "avg" },
    { key: "slg", label: "SLG", name: "Slugging", value: slg, format: "avg" },
  ];
}

export function formatAdvanced(v: number | null, format: AdvancedStat["format"]): string {
  if (v === null) return "–";
  if (format === "pct") return (v * 100).toFixed(1) + "%";
  if (format === "avg") return v.toFixed(3).replace(/^0/, "");
  return v.toFixed(2);
}

// ---------------------------------------------------------------------------
// League leaders: which stats to rank, and how
// ---------------------------------------------------------------------------

export interface LeaderCategory {
  key: string;
  label: string;
  /** per game average (basketball) or season total / rate (baseball) */
  value: (total: StatLine, games: number) => number | null;
  /** players need at least this many games, or at bats for rates */
  qualifies: (total: StatLine, games: number) => boolean;
  format: "one" | "int" | "avg";
}

export function leaderCategories(sport: Sport): LeaderCategory[] {
  const perGame = (key: string) => (t: StatLine, g: number) => (g ? n(t[key]) / g : null);
  if (sport === "basketball") {
    const q = (_t: StatLine, g: number) => g >= 1;
    return [
      { key: "ppg", label: "Points per game", value: (t, g) => (g ? playerScore("basketball", t) / g : null), qualifies: q, format: "one" },
      { key: "rpg", label: "Rebounds per game", value: perGame("reb"), qualifies: q, format: "one" },
      { key: "apg", label: "Assists per game", value: perGame("ast"), qualifies: q, format: "one" },
      { key: "spg", label: "Steals per game", value: perGame("stl"), qualifies: q, format: "one" },
      { key: "bpg", label: "Blocks per game", value: perGame("blk"), qualifies: q, format: "one" },
      { key: "tpm", label: "3-pointers made", value: (t) => n(t.tpm), qualifies: q, format: "int" },
    ];
  }
  const total = (key: string) => (t: StatLine) => n(t[key]);
  const any = () => true;
  return [
    { key: "avg", label: "Batting average (min. 2 AB per game)", value: (t) => battingAvg(t), qualifies: (t, g) => n(t.ab) >= 2 * Math.max(g, 1), format: "avg" },
    { key: "hr", label: "Home runs", value: total("hr"), qualifies: any, format: "int" },
    { key: "rbi", label: "Runs batted in", value: total("rbi"), qualifies: any, format: "int" },
    { key: "h", label: "Hits", value: total("h"), qualifies: any, format: "int" },
    { key: "r", label: "Runs", value: total("r"), qualifies: any, format: "int" },
    { key: "obp", label: "On-base % (min. 2 AB per game)", value: (t) => obp(t), qualifies: (t, g) => n(t.ab) >= 2 * Math.max(g, 1), format: "avg" },
  ];
}

export function formatLeader(v: number | null, format: LeaderCategory["format"]): string {
  if (v === null) return "–";
  if (format === "one") return v.toFixed(1);
  if (format === "avg") return v.toFixed(3).replace(/^0/, "");
  return String(Math.round(v));
}
