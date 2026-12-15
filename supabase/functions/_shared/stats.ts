// The stat fields for each sport (the same as lib/sports.ts in the web app).

export const FIELDS: Record<"basketball" | "baseball", { key: string; label: string; name: string }[]> = {
  basketball: [
    { key: "fgm", label: "FGM", name: "field goals made (2s and 3s together)" },
    { key: "fga", label: "FGA", name: "field goals attempted (2s and 3s together)" },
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
  ],
  baseball: [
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
  ],
};

export function fieldsFor(sport: string) {
  return sport === "basketball" ? FIELDS.basketball : FIELDS.baseball;
}

export type StatLine = Record<string, number>;

export function sum(lines: StatLine[]): StatLine {
  const t: StatLine = {};
  for (const l of lines) for (const [k, v] of Object.entries(l)) t[k] = (t[k] ?? 0) + (Number(v) || 0);
  return t;
}

export function points(sport: string, s: StatLine): number {
  return sport === "basketball" ? 2 * (s.fgm ?? 0) + (s.tpm ?? 0) + (s.ftm ?? 0) : s.r ?? 0;
}
