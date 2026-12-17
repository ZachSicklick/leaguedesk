// Builds a complete demo league (teams, rosters, venues, a season with box
// scores) so a new user, or a class demo, has something to look at.
// All names are made up.
//
// Three kinds:
//   "youth-basketball"       half-played U16 season, Saturday mornings (ET)
//   "adult-softball"         half-played coed season, Thursday nights (ET)
//   "adult-softball-finished" the same softball league with the regular
//                            season AND the 4-team playoff bracket completed
//
// Game times are wall-clock times in America/New_York converted to UTC
// instants with lib/timezone.ts. (The old code used the server's local
// clock — UTC on Vercel — so "9 AM" games landed at 4 AM ET on whatever
// weekday the demo happened to be created.)

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Game, Sport, StatLine, Team } from "./types";
import { roundRobin } from "./schedule";
import { checkStatLine, playerScore } from "./sports";
import { computeStandings } from "./standings";
import { seedFirstRound } from "./playoffs";
import {
  addDays,
  calendarDateInZone,
  weekdayOf,
  zonedWallTimeToUtc,
  type CalendarDate,
} from "./timezone";

export type DemoKind = "youth-basketball" | "adult-softball" | "adult-softball-finished";

export interface CreateDemoOptions {
  /**
   * Fixed slug instead of a random one. If a league with this slug already
   * exists and belongs to the same user, it is returned as-is instead of
   * creating a duplicate (idempotent-ish re-seeding: if a previous run died
   * halfway, delete that league first, then re-run).
   */
  slug?: string;
  /** Logo URL to store on the league. Defaults to the bundled demo logo. */
  logoUrl?: string | null;
  /** "Today" for schedule anchoring; defaults to the real now. For tests. */
  now?: Date;
}

export const DEMO_TIME_ZONE = "America/New_York";

/** Bundled logos in public/demo-logos/ (also uploadable to storage as-is). */
export const DEMO_LOGOS: Record<"youth-basketball" | "adult-softball", string> = {
  "youth-basketball": "/demo-logos/riverside-u16-hoops.svg",
  "adult-softball": "/demo-logos/lakeview-coed-softball.svg",
};

const FIRST = ["Ava", "Liam", "Maya", "Noah", "Zoe", "Eli", "Nia", "Owen", "Ivy", "Leo", "Ruby", "Kai", "Lena", "Omar", "Tess", "Jude", "Mila", "Theo", "Aria", "Finn", "Sana", "Cole", "Rosa", "Abe", "June", "Remy", "Lila", "Ezra", "Nora", "Iker", "Hana", "Milo", "Gia", "Rhys", "Esme", "Dev", "Kira", "Sol", "Wren", "Jae", "Ada", "Bo", "Cleo", "Dax", "Elle", "Gus", "Iris", "Jett", "Kaya", "Luca", "Mae", "Nico", "Opal", "Penn", "Quin", "Rory", "Skye", "Tate", "Uma", "Vic"];
const LAST = ["Alvarez", "Brooks", "Chen", "Diaz", "Ellis", "Fox", "Garcia", "Hayes", "Ito", "James", "Khan", "Lopez", "Moreno", "Nash", "Okafor", "Park", "Quinn", "Reyes", "Silva", "Tran", "Usman", "Vega", "Walsh", "Xu", "Young", "Zimmer", "Abbott", "Banks", "Cruz", "Dunn"];
// Coaches get their own names so a coach never shares a name (and initial)
// with a player — in a youth league that would look like a minor's full name.
const COACHES = ["Marcus Bell", "Dana Whitfield", "Grace Okonkwo", "Hector Ruiz", "Paula Lindqvist", "Sam Kowalski", "Rita Haddad", "Victor Lam"];
const TEAMS_YOUTH: [string, string, string][] = [
  ["Harbor Herons", "HER", "#1d4ed8"], ["Red Foxes", "FOX", "#dc2626"], ["Green Owls", "OWL", "#16a34a"],
  ["Gold Bears", "BRS", "#d97706"], ["Purple Comets", "COM", "#7c3aed"], ["Teal Tides", "TID", "#0891b2"],
];
const TEAMS_SOFTBALL: [string, string, string][] = [
  ["Lakeview Mudcats", "MUD", "#065f46"], ["Downtown Bombers", "BOM", "#b91c1c"], ["Northside Naturals", "NAT", "#1d4ed8"],
  ["Riverside Rascals", "RAS", "#d97706"], ["Hillcrest Hammers", "HAM", "#7c3aed"], ["South Pier Sluggers", "SLU", "#0891b2"],
];

const RULES: Record<"basketball" | "baseball", string> = {
  basketball: `# Game format
- Two 20-minute halves, running clock except the last 2 minutes of the second half
- Each team gets 2 timeouts per half
- Players foul out on their 5th personal foul

# Standings
- A win is worth one win; a tie (regular season only) counts as half a win
- Tiebreakers: head-to-head, then point differential, then points scored

# Sportsmanship
- **Zero tolerance** for abuse of officials
- Teams that forfeit twice are removed from playoff seeding`,
  baseball: `# Game format
- 7 innings, or 1 hour 45 minutes, whichever comes first
- Run rule: 10 runs after 5 innings
- Continuous batting order allowed

# Equipment
- Bats must carry the league-approved stamp
- Metal cleats are not allowed

# Weather
- Games are called by the umpire. Check the game page for the forecast and any postponement.`,
};

function rand(a: number, b: number) {
  return a + Math.floor(Math.random() * (b - a + 1));
}
function binom(n: number, p: number) {
  let k = 0;
  for (let i = 0; i < n; i++) if (Math.random() < p) k++;
  return k;
}

/** A believable stat line that always passes the stat error checker. */
export function randomLine(sport: Sport, skill: number): StatLine {
  if (sport === "basketball") {
    const fga = rand(1, 6 + Math.round(skill * 8));
    const tpa = rand(0, Math.floor(fga / 2));
    const tpm = binom(tpa, 0.33);
    const twoA = fga - tpa;
    const twoM = binom(twoA, 0.45 + skill * 0.08);
    const fta = rand(0, 3 + Math.round(skill * 3));
    return {
      fgm: twoM + tpm, fga, tpm, tpa, ftm: binom(fta, 0.68), fta,
      // Assists are assigned at team level in generateTeamLines (a team's
      // assists can't exceed its made baskets); this is just a placeholder.
      reb: rand(0, 3 + Math.round(skill * 6)), ast: 0, stl: rand(0, 2), blk: rand(0, 1 + Math.round(skill)),
      tov: rand(0, 3), pf: rand(0, 4),
    };
  }
  const ab = rand(3, 4);
  const h = binom(ab, 0.25 + skill * 0.15);
  const hr = h > 0 && Math.random() < 0.12 + skill * 0.1 ? 1 : 0;
  const t = h - hr > 0 && Math.random() < 0.05 ? 1 : 0;
  const d = h - hr - t > 0 && Math.random() < 0.3 ? 1 : 0;
  const bb = Math.random() < 0.25 ? 1 : 0;
  // Strikeouts are rare in slow-pitch softball (~5% of at-bats) and common
  // in baseball (~20%); only outs can be strikeouts.
  const so = binom(ab - h, sport === "softball" ? 0.07 : 0.27);
  const r = Math.min(hr + binom(h - hr + bb, 0.45), h + bb);
  const rbi = hr + binom(h - hr, 0.55);
  return { ab, r, h, d, t, hr, rbi, bb, hbp: 0, so, sf: 0 };
}

/**
 * Scales a team's assists down so they never exceed its made baskets
 * (22 AST on 20 FGM is impossible). Proportional, keeping the shape of
 * who created the shots. Mutates and returns the lines.
 */
export function capTeamAssists(lines: StatLine[]): StatLine[] {
  const fgm = lines.reduce((a, l) => a + (l.fgm ?? 0), 0);
  const ast = lines.reduce((a, l) => a + (l.ast ?? 0), 0);
  if (ast <= fgm) return lines;
  let assigned = 0;
  for (const l of lines) {
    l.ast = Math.floor(((l.ast ?? 0) * fgm) / ast);
    assigned += l.ast;
  }
  // Hand the rounding remainder to the biggest assist totals first.
  const byAst = [...lines].sort((a, b) => (b.ast ?? 0) - (a.ast ?? 0));
  for (let i = 0; assigned < fgm && byAst.length; i = (i + 1) % byAst.length) {
    byAst[i].ast = (byAst[i].ast ?? 0) + 1;
    assigned++;
  }
  return lines;
}

/**
 * One team's box score for one game. Basketball assists are dealt out at
 * team level: 45–75% of made baskets are assisted, so team AST <= team FGM
 * always, and no player gets a silly assist total. Softball lines always
 * carry AB/H/2B/3B/HR/BB/HBP/SF, so AVG/OBP/SLG are computable.
 */
export function generateTeamLines(sport: Sport, skills: number[]): StatLine[] {
  const lines = skills.map((skill) => randomLine(sport, skill));
  if (sport !== "basketball" || lines.length === 0) return lines;
  const fgm = lines.reduce((a, l) => a + (l.fgm ?? 0), 0);
  const target = Math.min(fgm, Math.round(fgm * (0.45 + Math.random() * 0.3)));
  const weights = skills.map((s) => 0.3 + s);
  const totalWeight = weights.reduce((a, w) => a + w, 0);
  let dealt = 0;
  for (let guard = 0; dealt < target && guard < target * 50 + 50; guard++) {
    let pick = Math.random() * totalWeight;
    let idx = 0;
    while (idx < weights.length - 1 && pick > weights[idx]) pick -= weights[idx++];
    if ((lines[idx].ast ?? 0) >= 9) continue; // sane per-player cap
    lines[idx].ast = (lines[idx].ast ?? 0) + 1;
    dealt++;
  }
  return capTeamAssists(lines);
}

// ---------------------------------------------------------------------------
// Schedule anchoring
// ---------------------------------------------------------------------------

interface DemoSchedule {
  weekday: number; // 0 Sun … 6 Sat, in DEMO_TIME_ZONE
  /** Wall-clock start times for game 1-2, then game 3 (two courts/fields). */
  waves: [number, number][];
  durationMinutes: number;
  /** Regular-season round 1 is this many weeks before the anchor day. */
  weeksBeforeAnchor: number;
}

const SCHEDULES: Record<DemoKind, DemoSchedule> = {
  // Saturdays 9:00 / 10:15 AM ET; anchor = most recent Saturday, so the
  // first 7 of 10 rounds are played and 3 are still to come.
  "youth-basketball": { weekday: 6, waves: [[9, 0], [10, 15]], durationMinutes: 60, weeksBeforeAnchor: 6 },
  // Thursdays 6:30 / 8:30 PM ET, same half-played shape.
  "adult-softball": { weekday: 4, waves: [[18, 30], [20, 30]], durationMinutes: 105, weeksBeforeAnchor: 6 },
  // Thursdays, but anchored so the playoff final was the most recent
  // Thursday: 10 regular rounds, then semifinals, then the final.
  "adult-softball-finished": { weekday: 4, waves: [[18, 30], [20, 30]], durationMinutes: 105, weeksBeforeAnchor: 11 },
};

const GAMES_PER_ROUND = 3; // six teams
const REGULAR_ROUNDS = 10; // double round robin

/** Most recent date (today included) with the given weekday, in ET. */
function anchorDate(now: Date, weekday: number): CalendarDate {
  const today = calendarDateInZone(now, DEMO_TIME_ZONE);
  return addDays(today, -((weekdayOf(today) - weekday + 7) % 7));
}

function startAt(date: CalendarDate, wave: [number, number]): string {
  return zonedWallTimeToUtc(date, wave[0], wave[1], DEMO_TIME_ZONE).toISOString();
}

/**
 * UTC start instants for the 10 regular-season rounds (3 games each, in
 * round order). Youth games are Saturdays 9:00/10:15 AM America/New_York;
 * softball Thursdays 6:30/8:30 PM.
 */
export function demoRegularSeasonStartAts(kind: DemoKind, now: Date = new Date()): string[] {
  const s = SCHEDULES[kind];
  const firstRound = addDays(anchorDate(now, s.weekday), -7 * s.weeksBeforeAnchor);
  const out: string[] = [];
  for (let w = 0; w < REGULAR_ROUNDS; w++) {
    const date = addDays(firstRound, 7 * w);
    for (let i = 0; i < GAMES_PER_ROUND; i++) {
      out.push(startAt(date, s.waves[Math.floor(i / 2)]));
    }
  }
  return out;
}

/** Semifinal (×2) and final start instants for the finished softball demo. */
export function demoPlayoffStartAts(now: Date = new Date()): { semifinals: string[]; final: string } {
  const s = SCHEDULES["adult-softball-finished"];
  const finalDay = anchorDate(now, s.weekday);
  const semiDay = addDays(finalDay, -7);
  return {
    semifinals: [startAt(semiDay, s.waves[0]), startAt(semiDay, s.waves[0])],
    final: startAt(finalDay, s.waves[0]),
  };
}

// ---------------------------------------------------------------------------
// League creation
// ---------------------------------------------------------------------------

interface PlayedGame {
  id: string;
  home_team_id: string;
  away_team_id: string;
}

export async function createDemoLeague(
  supabase: SupabaseClient,
  userId: string,
  kind: DemoKind,
  options: CreateDemoOptions = {}
): Promise<string> {
  const now = options.now ?? new Date();
  const finished = kind === "adult-softball-finished";
  const isYouth = kind === "youth-basketball";
  const sport: Sport = isYouth ? "basketball" : "softball";
  const slug = options.slug ?? `demo-${kind}-${Math.random().toString(36).slice(2, 7)}`;

  if (options.slug) {
    const { data: existing } = await supabase
      .from("leagues")
      .select("slug, owner_id")
      .eq("slug", slug)
      .maybeSingle();
    if (existing) {
      if (existing.owner_id === userId) return existing.slug as string;
      throw new Error(`The web address "${slug}" is already taken by another league.`);
    }
  }

  const { data: league, error } = await supabase.from("leagues").insert({
    slug, owner_id: userId, sport, is_youth: isYouth,
    name: isYouth ? "Riverside U16 Hoops" : "Lakeview Coed Softball",
    season_name: isYouth ? "Winter 2027" : finished ? `${anchorDate(now, 4).year} Season` : "Spring 2027",
    tagline: isYouth
      ? "Saturday mornings at Riverside Community Center"
      : finished
        ? "Thursday nights under the lights · season complete"
        : "Thursday nights under the lights",
    primary_color: isYouth ? "#0f3d91" : "#065f46", secondary_color: isYouth ? "#f59e0b" : "#fbbf24",
    logo_url: options.logoUrl !== undefined ? options.logoUrl : DEMO_LOGOS[isYouth ? "youth-basketball" : "adult-softball"],
    rules_md: RULES[sport === "basketball" ? "basketball" : "baseball"], timezone: DEMO_TIME_ZONE,
    playoff_teams: 4,
  }).select().single();
  if (error) throw new Error(error.message);
  const L = league.id as string;

  const { data: venues, error: ve } = await supabase.from("venues").insert(
    isYouth
      ? [{ league_id: L, name: "Riverside Community Center", address: "200 River Rd, Hartford, CT", courts: "Court A, Court B", is_outdoor: false }]
      : [{ league_id: L, name: "Lakeview Park Fields", address: "45 Lake Ave, Rochester, NY", courts: "Field 1, Field 2", is_outdoor: true, latitude: 43.16, longitude: -77.61 }]
  ).select();
  if (ve) throw new Error(ve.message);
  const venueId = venues![0].id as string;
  const courts = isYouth ? ["Court A", "Court B"] : ["Field 1", "Field 2"];

  const teamDefs = isYouth ? TEAMS_YOUTH : TEAMS_SOFTBALL;
  const { data: teams, error: te } = await supabase.from("teams").insert(
    teamDefs.map(([name, short, color], i) => ({ league_id: L, name, short_name: short, color, coach_name: COACHES[i % COACHES.length] }))
  ).select();
  if (te) throw new Error(te.message);

  // Rosters: 10 players per team. Skill shapes their stats. Adults show
  // full names; minors stay first-name-plus-initial in the public view.
  const birthYear = calendarDateInZone(now, DEMO_TIME_ZONE).year - 15;
  const players: {
    league_id: string; team_id: string; first_name: string; last_name: string;
    jersey: string; is_minor: boolean; birth_year: number | null; show_full_name: boolean;
  }[] = [];
  teams!.forEach((t, ti) => {
    for (let i = 0; i < 10; i++) {
      players.push({
        league_id: L, team_id: t.id, first_name: FIRST[(ti * 10 + i) % FIRST.length], last_name: LAST[(ti * 7 + i * 3) % LAST.length],
        jersey: String([0, 1, 3, 5, 7, 10, 11, 14, 21, 23][i]),
        is_minor: isYouth, birth_year: isYouth ? birthYear : null, show_full_name: !isYouth,
      });
    }
  });
  const { data: roster, error: pe } = await supabase.from("players").insert(players).select("id, team_id");
  if (pe) throw new Error(pe.message);
  const skill = new Map(roster!.map((p) => [p.id, Math.random()]));

  /**
   * Generates box scores for the given games, stores the stat rows, marks
   * the games final with scores that match the box scores, and returns the
   * scores by game id. Ties are broken (playoffs and demo finals never tie).
   */
  async function playGames(gamesToPlay: PlayedGame[]): Promise<Map<string, { home: number; away: number }>> {
    const statRows: { league_id: string; game_id: string; player_id: string; team_id: string; stats: StatLine }[] = [];
    const scores = new Map<string, { home: number; away: number }>();
    for (const g of gamesToPlay) {
      const score: Record<string, number> = {};
      for (const side of [g.home_team_id, g.away_team_id]) {
        const teamPlayers = roster!.filter((p) => p.team_id === side);
        let present = teamPlayers.filter(() => Math.random() >= 0.1); // some miss the game
        if (present.length < 5) present = teamPlayers.slice(0, 5);
        const lines = generateTeamLines(sport, present.map((p) => skill.get(p.id)!));
        let total = 0;
        present.forEach((p, i) => {
          const line = lines[i];
          if (checkStatLine(sport, line).errors.length) return;
          statRows.push({ league_id: L, game_id: g.id, player_id: p.id, team_id: side, stats: line });
          total += playerScore(sport, line);
        });
        score[side] = total;
      }
      if (score[g.home_team_id] === score[g.away_team_id]) {
        // Break ties with one more point (or run) for the home team's first player.
        const row = statRows.find((r) => r.game_id === g.id && r.team_id === g.home_team_id);
        if (row) {
          if (sport === "basketball") { row.stats.ftm += 1; row.stats.fta += 1; } else { row.stats.r += 1; row.stats.bb += 1; }
          score[g.home_team_id] += 1;
        }
      }
      scores.set(g.id, { home: score[g.home_team_id], away: score[g.away_team_id] });
    }
    for (let i = 0; i < statRows.length; i += 500) {
      const { error } = await supabase.from("player_stats").insert(statRows.slice(i, i + 500));
      if (error) throw new Error(error.message);
    }
    for (const [id, s] of scores) {
      const { error } = await supabase.from("games").update({ status: "final", home_score: s.home, away_score: s.away }).eq("id", id);
      if (error) throw new Error(error.message);
    }
    return scores;
  }

  // Schedule: everyone plays everyone twice, one round a week.
  const first = roundRobin(teams!.map((t) => t.id));
  const rounds = [...first, ...first.map((r) => r.map(([h, a]) => [a, h] as [string, string]))];
  const startAts = demoRegularSeasonStartAts(kind, now);
  const gameRows = rounds.flatMap((pairs, w) =>
    pairs.map(([home, away], i) => ({
      league_id: L, home_team_id: home, away_team_id: away, venue_id: venueId, court: courts[i % 2],
      start_at: startAts[w * GAMES_PER_ROUND + i],
      duration_minutes: SCHEDULES[kind].durationMinutes,
    }))
  );
  const { data: games, error: ge } = await supabase.from("games").insert(gameRows).select();
  if (ge) throw new Error(ge.message);

  // Half-played demos: rounds already in the past are finals. The finished
  // softball demo plays everything, then the bracket.
  const cutoff = now.getTime() - 2 * 3600_000;
  const toPlay = (games! as Game[]).filter((g) => finished || new Date(g.start_at).getTime() <= cutoff);
  const regularScores = await playGames(toPlay as unknown as PlayedGame[]);

  let championName: string | null = null;
  if (finished) {
    const finalGames = (games! as Game[]).map((g) => ({
      ...g,
      status: "final" as const,
      home_score: regularScores.get(g.id)?.home ?? null,
      away_score: regularScores.get(g.id)?.away ?? null,
    }));
    const standings = computeStandings(teams! as Team[], finalGames);
    const semis = seedFirstRound(standings, 4); // 1v4, 2v3
    const playoffTimes = demoPlayoffStartAts(now);

    const { data: semiGames, error: se } = await supabase.from("games").insert(
      semis.map((m) => ({
        league_id: L, home_team_id: m.homeTeamId, away_team_id: m.awayTeamId, venue_id: venueId,
        court: courts[m.slot % 2], start_at: playoffTimes.semifinals[m.slot],
        duration_minutes: SCHEDULES[kind].durationMinutes,
        is_playoff: true, playoff_round: 1, bracket_slot: m.slot,
      }))
    ).select();
    if (se) throw new Error(se.message);
    const semiScores = await playGames(semiGames! as PlayedGame[]);
    const winners = (semiGames! as Game[])
      .sort((a, b) => (a.bracket_slot ?? 0) - (b.bracket_slot ?? 0))
      .map((g) => {
        const s = semiScores.get(g.id)!;
        return s.home > s.away ? g.home_team_id! : g.away_team_id!;
      });

    const { data: finalGame, error: fe } = await supabase.from("games").insert({
      league_id: L, home_team_id: winners[0], away_team_id: winners[1], venue_id: venueId,
      court: courts[0], start_at: playoffTimes.final,
      duration_minutes: SCHEDULES[kind].durationMinutes,
      is_playoff: true, playoff_round: 2, bracket_slot: 0,
    }).select().single();
    if (fe) throw new Error(fe.message);
    const finalScores = await playGames([finalGame as PlayedGame]);
    const fs = finalScores.get(finalGame.id)!;
    const championId = fs.home > fs.away ? winners[0] : winners[1];
    championName = teams!.find((t) => t.id === championId)?.name ?? null;
  }

  await supabase.from("announcements").insert([
    { league_id: L, title: "Welcome to the season!", body: "Schedules, scores and stats are all on this site. Follow your team to get alerts when games move or finals come in." },
    finished && championName
      ? { league_id: L, title: `${championName} win the championship!`, body: `The ${championName} take the final and the title. See the Playoffs page for the full bracket, and League leaders for the season's batting lines.` }
      : { league_id: L, title: "Playoffs", body: "The top 4 teams make the playoffs. Seeding follows the standings and tiebreakers." },
  ]);
  return slug;
}

/**
 * The finished adult softball demo: full regular season, completed 4-team
 * bracket with a champion, outdoor venue, adult full names, and batting
 * stats (AVG/OBP/SLG computable from the stored lines).
 *
 * Coordinator re-seed example (browser console / a page with a signed-in
 * supabase client — never a service-role key in the browser):
 *   await createFinishedSoftballDemoLeague(supabase, userId, { slug: "demo-adult-softball-finished" })
 * Re-running with the same slug returns the existing league unchanged.
 */
export async function createFinishedSoftballDemoLeague(
  supabase: SupabaseClient,
  userId: string,
  options: CreateDemoOptions = {}
): Promise<string> {
  return createDemoLeague(supabase, userId, "adult-softball-finished", options);
}
