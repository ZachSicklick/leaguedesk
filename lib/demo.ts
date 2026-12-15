// Builds a complete demo league (teams, rosters, venues, a half-played season
// with box scores) so a new user, or a class demo, has something to look at.
// All names are made up.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sport, StatLine } from "./types";
import { roundRobin } from "./schedule";
import { checkStatLine } from "./sports";

const FIRST = ["Ava", "Liam", "Maya", "Noah", "Zoe", "Eli", "Nia", "Owen", "Ivy", "Leo", "Ruby", "Kai", "Lena", "Omar", "Tess", "Jude", "Mila", "Theo", "Aria", "Finn", "Sana", "Cole", "Rosa", "Abe", "June", "Remy", "Lila", "Ezra", "Nora", "Iker", "Hana", "Milo", "Gia", "Rhys", "Esme", "Dev", "Kira", "Sol", "Wren", "Jae", "Ada", "Bo", "Cleo", "Dax", "Elle", "Gus", "Iris", "Jett", "Kaya", "Luca", "Mae", "Nico", "Opal", "Penn", "Quin", "Rory", "Skye", "Tate", "Uma", "Vic"];
const LAST = ["Alvarez", "Brooks", "Chen", "Diaz", "Ellis", "Fox", "Garcia", "Hayes", "Ito", "James", "Khan", "Lopez", "Moreno", "Nash", "Okafor", "Park", "Quinn", "Reyes", "Silva", "Tran", "Usman", "Vega", "Walsh", "Xu", "Young", "Zimmer", "Abbott", "Banks", "Cruz", "Dunn"];
const TEAMS = [
  ["Harbor Herons", "HER", "#1d4ed8"], ["Red Foxes", "FOX", "#dc2626"], ["Green Owls", "OWL", "#16a34a"],
  ["Gold Bears", "BRS", "#d97706"], ["Purple Comets", "COM", "#7c3aed"], ["Teal Tides", "TID", "#0891b2"],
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
      reb: rand(0, 3 + Math.round(skill * 6)), ast: rand(0, 2 + Math.round(skill * 4)), stl: rand(0, 2), blk: rand(0, 1 + Math.round(skill)),
      tov: rand(0, 3), pf: rand(0, 4),
    };
  }
  const ab = rand(2, 4);
  const h = binom(ab, 0.22 + skill * 0.15);
  const hr = h > 0 && Math.random() < 0.12 + skill * 0.1 ? 1 : 0;
  const t = h - hr > 0 && Math.random() < 0.05 ? 1 : 0;
  const d = h - hr - t > 0 && Math.random() < 0.3 ? 1 : 0;
  const bb = Math.random() < 0.2 ? 1 : 0;
  const so = rand(0, ab - h);
  const r = Math.min(hr + binom(h - hr + bb, 0.4), h + bb);
  const rbi = hr + binom(h - hr, 0.5);
  return { ab, r, h, d, t, hr, rbi, bb, hbp: 0, so, sf: 0 };
}

export async function createDemoLeague(supabase: SupabaseClient, userId: string, kind: "youth-basketball" | "adult-softball"): Promise<string> {
  const sport: Sport = kind === "youth-basketball" ? "basketball" : "softball";
  const isYouth = kind === "youth-basketball";
  const slug = `demo-${kind}-${Math.random().toString(36).slice(2, 7)}`;

  const { data: league, error } = await supabase.from("leagues").insert({
    slug, owner_id: userId, sport, is_youth: isYouth,
    name: isYouth ? "Riverside U16 Hoops" : "Lakeview Coed Softball",
    season_name: isYouth ? "Winter 2027" : "Spring 2027",
    tagline: isYouth ? "Saturday mornings at Riverside Community Center" : "Thursday nights under the lights",
    primary_color: isYouth ? "#0f3d91" : "#065f46", secondary_color: isYouth ? "#f59e0b" : "#fbbf24",
    rules_md: RULES[sport === "basketball" ? "basketball" : "baseball"], timezone: "America/New_York",
  }).select().single();
  if (error) throw new Error(error.message);
  const L = league.id as string;

  const { data: venues, error: ve } = await supabase.from("venues").insert(
    isYouth
      ? [{ league_id: L, name: "Riverside Community Center", address: "200 River Rd, Hartford, CT", courts: "Court A, Court B", is_outdoor: false }]
      : [{ league_id: L, name: "Lakeview Park Fields", address: "45 Lake Ave, Chicago, IL", courts: "Field 1, Field 2", is_outdoor: true, latitude: 41.88, longitude: -87.63 }]
  ).select();
  if (ve) throw new Error(ve.message);
  const venueId = venues![0].id as string;
  const courts = isYouth ? ["Court A", "Court B"] : ["Field 1", "Field 2"];

  const { data: teams, error: te } = await supabase.from("teams").insert(
    TEAMS.map(([name, short, color], i) => ({ league_id: L, name, short_name: short, color, coach_name: `${FIRST[i * 7]} ${LAST[i * 3]}` }))
  ).select();
  if (te) throw new Error(te.message);

  // Rosters: 10 players per team. Skill shapes their stats.
  const players: { league_id: string; team_id: string; first_name: string; last_name: string; jersey: string; is_minor: boolean; birth_year: number | null }[] = [];
  teams!.forEach((t, ti) => {
    for (let i = 0; i < 10; i++) {
      players.push({
        league_id: L, team_id: t.id, first_name: FIRST[(ti * 10 + i) % FIRST.length], last_name: LAST[(ti * 7 + i * 3) % LAST.length],
        jersey: String([0, 1, 3, 5, 7, 10, 11, 14, 21, 23][i]), is_minor: isYouth, birth_year: isYouth ? 2011 : null,
      });
    }
  });
  const { data: roster, error: pe } = await supabase.from("players").insert(players).select("id, team_id");
  if (pe) throw new Error(pe.message);
  const skill = new Map(roster!.map((p) => [p.id, Math.random()]));

  // Schedule: everyone plays everyone twice, one round a week. The first rounds
  // are in the past (finals with box scores); the rest are upcoming.
  const first = roundRobin(teams!.map((t) => t.id));
  const rounds = [...first, ...first.map((r) => r.map(([h, a]) => [a, h] as [string, string]))];
  const start = new Date();
  start.setDate(start.getDate() - 6 * 7);
  start.setHours(isYouth ? 9 : 18, 0, 0, 0);
  const gameRows = rounds.flatMap((pairs, w) =>
    pairs.map(([home, away], i) => ({
      league_id: L, home_team_id: home, away_team_id: away, venue_id: venueId, court: courts[i % 2],
      start_at: new Date(start.getTime() + w * 7 * 86400_000 + Math.floor(i / 2) * 75 * 60_000).toISOString(),
      duration_minutes: isYouth ? 60 : 105,
    }))
  );
  const { data: games, error: ge } = await supabase.from("games").insert(gameRows).select();
  if (ge) throw new Error(ge.message);

  const now = Date.now();
  const statRows: { league_id: string; game_id: string; player_id: string; team_id: string; stats: StatLine }[] = [];
  const finals: { id: string; home: number; away: number }[] = [];
  for (const g of games!) {
    if (new Date(g.start_at).getTime() > now - 2 * 3600_000) continue;
    const score: Record<string, number> = {};
    for (const side of [g.home_team_id, g.away_team_id]) {
      const teamPlayers = roster!.filter((p) => p.team_id === side);
      let total = 0;
      for (const p of teamPlayers) {
        if (Math.random() < 0.1) continue; // missed the game
        const line = randomLine(sport, skill.get(p.id)!);
        if (checkStatLine(sport, line).errors.length) continue;
        statRows.push({ league_id: L, game_id: g.id, player_id: p.id, team_id: side, stats: line });
        total += sport === "basketball" ? 2 * line.fgm + line.tpm + line.ftm : line.r;
      }
      score[side] = total;
    }
    if (score[g.home_team_id] === score[g.away_team_id]) {
      // Break ties with one more point (or run) for the home team's best player.
      const row = statRows.find((r) => r.game_id === g.id && r.team_id === g.home_team_id);
      if (row) {
        if (sport === "basketball") { row.stats.ftm += 1; row.stats.fta += 1; } else { row.stats.r += 1; row.stats.bb += 1; }
        score[g.home_team_id] += 1;
      }
    }
    finals.push({ id: g.id, home: score[g.home_team_id], away: score[g.away_team_id] });
  }
  for (let i = 0; i < statRows.length; i += 500) {
    const { error } = await supabase.from("player_stats").insert(statRows.slice(i, i + 500));
    if (error) throw new Error(error.message);
  }
  for (const f of finals) {
    await supabase.from("games").update({ status: "final", home_score: f.home, away_score: f.away }).eq("id", f.id);
  }

  await supabase.from("announcements").insert([
    { league_id: L, title: "Welcome to the season!", body: "Schedules, scores and stats are all on this site. Follow your team to get alerts when games move or finals come in." },
    { league_id: L, title: "Playoffs", body: "The top 4 teams make the playoffs. Seeding follows the standings and tiebreakers." },
  ]);
  return slug;
}
