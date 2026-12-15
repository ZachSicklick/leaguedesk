import { checkStatLine, checkBoxScore, efgPct, astToRatio, battingAvg, obp, slg, playerScore } from "@/lib/sports";
import { computeStandings, gamesBehind } from "@/lib/standings";
import { findConflicts, roundRobin, scheduleRounds } from "@/lib/schedule";
import { seedFirstRound, buildBracket, nextRoundMatchups, champion } from "@/lib/playoffs";
import { buildIcs, icsEscape } from "@/lib/ics";
import { parseCsv, csvToObjects, templateCsv } from "@/lib/csv";
import { seasonTotals, leaders, playerTrends, headToHead } from "@/lib/analytics";
import { dayKey, onColor, slugify } from "@/lib/format";
import type { Game, Team } from "@/lib/types";

let gid = 0;
function game(p: Partial<Game>): Game {
  return {
    id: `g${++gid}`, league_id: "L", home_team_id: "A", away_team_id: "B",
    start_at: "2027-01-10T23:00:00.000Z", duration_minutes: 60, venue_id: "V", court: "",
    status: "final", status_reason: "", home_score: 0, away_score: 0, forfeit_winner_id: null,
    is_playoff: false, playoff_round: null, bracket_slot: null, ...p,
  };
}
const team = (id: string): Team => ({
  id, league_id: "L", name: `Team ${id}`, short_name: id, color: "#000000", logo_url: null,
  coach_name: "", coach_user_id: null, is_pro: false,
});

describe("stat error checker", () => {
  test("basketball: made more than attempted is an error", () => {
    const c = checkStatLine("basketball", { fgm: 6, fga: 5 });
    expect(c.errors[0]).toMatch(/FGM \(6\) is more than FGA \(5\)/);
  });
  test("basketball: made 3s must be field goals", () => {
    expect(checkStatLine("basketball", { fgm: 1, fga: 4, tpm: 2, tpa: 3 }).errors.length).toBeGreaterThan(0);
  });
  test("basketball: valid line passes", () => {
    expect(checkStatLine("basketball", { fgm: 5, fga: 10, tpm: 2, tpa: 4, ftm: 3, fta: 4, reb: 7 }).errors).toEqual([]);
  });
  test("negative and fractional numbers are errors", () => {
    expect(checkStatLine("basketball", { reb: -1 }).errors.length).toBe(1);
    expect(checkStatLine("baseball", { ab: 2.5 }).errors.length).toBe(1);
  });
  test("baseball: more hits than at bats, extra-base hits, home runs and runs", () => {
    expect(checkStatLine("baseball", { ab: 3, h: 4 }).errors.length).toBeGreaterThan(0);
    expect(checkStatLine("baseball", { ab: 4, h: 1, d: 1, hr: 1, r: 1, rbi: 1 }).errors.length).toBeGreaterThan(0);
    expect(checkStatLine("baseball", { ab: 4, h: 1, hr: 1, r: 0, rbi: 1 }).errors.join()).toMatch(/R \(0\) is less than HR/);
    expect(checkStatLine("baseball", { ab: 4, h: 2, d: 1, hr: 1, r: 1, rbi: 3, so: 1 }).errors).toEqual([]);
  });
  test("box score warns when points don't add up to the final", () => {
    const c = checkBoxScore("basketball", [
      { name: "P1", teamName: "A", teamSide: "home", stats: { fgm: 3, fga: 5 } },
      { name: "P2", teamName: "B", teamSide: "away", stats: { fgm: 1, fga: 2, ftm: 1, fta: 2 } },
    ], 6, 4);
    expect(c.errors).toEqual([]);
    expect(c.warnings).toEqual(["B: players' points add up to 3, but the final score says 4."]);
  });
});

describe("advanced stats", () => {
  test("points, eFG% and AST/TO", () => {
    expect(playerScore("basketball", { fgm: 5, tpm: 2, ftm: 3 })).toBe(15);
    expect(efgPct({ fgm: 4, tpm: 2, fga: 10 })).toBeCloseTo(0.5);
    expect(astToRatio({ ast: 6, tov: 3 })).toBe(2);
    expect(efgPct({})).toBeNull();
  });
  test("AVG, OBP and SLG", () => {
    const s = { ab: 10, h: 4, d: 1, t: 0, hr: 1, bb: 2, hbp: 0, sf: 0 };
    expect(battingAvg(s)).toBeCloseTo(0.4);
    expect(obp(s)).toBeCloseTo(0.5);
    expect(slg(s)).toBeCloseTo((2 + 2 + 4) / 10);
  });
});

describe("standings and tiebreakers", () => {
  test("ranks by win %, then head-to-head", () => {
    const teams = ["A", "B", "C"].map(team);
    const games = [
      game({ home_team_id: "A", away_team_id: "B", home_score: 50, away_score: 40 }),
      game({ home_team_id: "B", away_team_id: "C", home_score: 60, away_score: 30 }),
      game({ home_team_id: "C", away_team_id: "A", home_score: 45, away_score: 44 }),
    ];
    // All 1-1. Head-to-head is a three-way cycle, so differential decides: B +20, A +9, C -29.
    const s = computeStandings(teams, games);
    expect(s.map((r) => r.teamId)).toEqual(["B", "A", "C"]);
    expect(s[1].tiebreak).toBe("differential");
  });
  test("two-way tie broken by head-to-head", () => {
    const teams = ["A", "B", "C"].map(team);
    const games = [
      game({ home_team_id: "A", away_team_id: "B", home_score: 50, away_score: 49 }),
      game({ home_team_id: "B", away_team_id: "C", home_score: 90, away_score: 30 }),
      game({ home_team_id: "A", away_team_id: "C", home_score: 30, away_score: 31 }),
      game({ home_team_id: "C", away_team_id: "B", home_score: 30, away_score: 31 }),
    ];
    // A 1-1, B 2-1 (lost to A, then beat C twice), C 1-2.
    const s = computeStandings(teams, games);
    expect(s[0].teamId).toBe("B");
    expect(s[0].streak).toBe("W2");
  });
  test("forfeits count in the record, not points; playoffs and postponed don't count", () => {
    const teams = ["A", "B"].map(team);
    const games = [
      game({ status: "forfeit", forfeit_winner_id: "B", home_score: null, away_score: null }),
      game({ status: "postponed", home_score: null, away_score: null }),
      game({ is_playoff: true, home_score: 10, away_score: 0 }),
    ];
    const s = computeStandings(teams, games);
    expect(s[0]).toMatchObject({ teamId: "B", w: 1, l: 0, pf: 0 });
    expect(s[1]).toMatchObject({ teamId: "A", w: 0, l: 1 });
    expect(gamesBehind(s[0], s[1])).toBe("1");
  });
});

describe("scheduling", () => {
  test("round robin: everyone plays everyone exactly once", () => {
    const ids = ["A", "B", "C", "D", "E"];
    const rounds = roundRobin(ids);
    expect(rounds.length).toBe(5);
    const pairs = rounds.flat().map(([h, a]) => [h, a].sort().join());
    expect(new Set(pairs).size).toBe(10);
    expect(pairs.length).toBe(10);
    for (const r of rounds) {
      const seen = r.flat();
      expect(new Set(seen).size).toBe(seen.length); // nobody twice in a round
    }
  });
  test("scheduleRounds puts rounds a week apart and fills slots", () => {
    const g = scheduleRounds(roundRobin(["A", "B", "C", "D"]), "2027-01-05", [{ time: "18:00", venueId: "V", court: "1" }], 60);
    expect(g.length).toBe(6);
    const d0 = new Date(g[0].start_at), d1 = new Date(g[1].start_at), d2 = new Date(g[2].start_at);
    expect(d0.getHours()).toBe(18);
    expect(d1.getHours()).toBe(19); // second game of the round reuses the slot an hour later
    expect(d2.getDate()).toBe(12);
  });
  test("finds venue, team and player conflicts", () => {
    const a = game({ id: "x1", status: "scheduled", home_team_id: "A", away_team_id: "B", venue_id: "V", court: "1" });
    const b = game({ id: "x2", status: "scheduled", home_team_id: "C", away_team_id: "A", venue_id: "V", court: "1",
      start_at: "2027-01-10T23:30:00.000Z" });
    const c = game({ id: "x3", status: "postponed", home_team_id: "A", away_team_id: "D" });
    const players = [
      { id: "p1", team_id: "B", first_name: "Sam", last_name: "Lee", email: "sam@x.com" },
      { id: "p2", team_id: "C", first_name: "Samuel", last_name: "Lee", email: "SAM@x.com" },
    ];
    const kinds = findConflicts([a, b, c], players).map((x) => x.kind).sort();
    expect(kinds).toEqual(["player", "team", "venue"]);
  });
  test("back-to-back games are not a conflict", () => {
    const a = game({ id: "y1", status: "scheduled" });
    const b = game({ id: "y2", status: "scheduled", start_at: "2027-01-11T00:00:00.000Z" });
    expect(findConflicts([a, b])).toEqual([]);
  });
});

describe("playoffs", () => {
  const standings = ["S1", "S2", "S3", "S4", "S5"].map((id, i) => ({
    teamId: id, teamName: id, color: "", gp: 0, w: 0, l: 0, t: 0, pct: 0, pf: 0, pa: 0, diff: 0, streak: "", last5: "", rank: i + 1,
  }));
  test("seeds 1v4 and 2v3, higher seed at home", () => {
    const m = seedFirstRound(standings, 4);
    expect(m.map((x) => [x.homeTeamId, x.awayTeamId])).toEqual([["S1", "S4"], ["S2", "S3"]]);
  });
  test("advances winners and crowns a champion", () => {
    const r1 = [
      game({ id: "p1", is_playoff: true, playoff_round: 1, bracket_slot: 0, home_team_id: "S1", away_team_id: "S4", home_score: 50, away_score: 40 }),
      game({ id: "p2", is_playoff: true, playoff_round: 1, bracket_slot: 1, home_team_id: "S2", away_team_id: "S3", home_score: 30, away_score: 40 }),
    ];
    let bracket = buildBracket(r1, 4);
    expect(nextRoundMatchups(bracket)).toEqual([{ round: 2, slot: 0, homeTeamId: "S1", awayTeamId: "S3" }]);
    const fin = game({ id: "p3", is_playoff: true, playoff_round: 2, bracket_slot: 0, home_team_id: "S1", away_team_id: "S3", home_score: 1, away_score: 2 });
    bracket = buildBracket([...r1, fin], 4);
    expect(nextRoundMatchups(bracket)).toEqual([]);
    expect(champion(bracket)).toBe("S3");
  });
  test("refuses a bracket bigger than the league", () => {
    expect(() => seedFirstRound(standings, 8)).toThrow(/needs 8 teams/);
  });
});

describe("calendar feed", () => {
  test("escapes text and writes events", () => {
    expect(icsEscape("a,b;c\nd")).toBe("a\\,b\\;c\\nd");
    const ics = buildIcs("Blue Herons", [
      { uid: "g1", start: new Date("2027-01-10T23:00:00Z"), minutes: 60, summary: "Red Foxes at Blue Herons", location: "Gym, Court 1" },
    ], new Date("2027-01-01T00:00:00Z"));
    expect(ics).toContain("DTSTART:20270110T230000Z");
    expect(ics).toContain("DTEND:20270111T000000Z");
    expect(ics).toContain("LOCATION:Gym\\, Court 1");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
});

describe("CSV import", () => {
  test("handles quotes, commas and Excel's BOM", () => {
    expect(parseCsv('﻿a,b\n"x, y","say ""hi"""\n\n')).toEqual([["a", "b"], ["x, y", 'say "hi"']]);
  });
  test("templates parse back into objects", () => {
    const objs = csvToObjects(templateCsv("roster"));
    expect(objs[0]).toMatchObject({ team: "Blue Herons", first_name: "Maya", jersey: "7" });
  });
});

describe("analytics", () => {
  const rows: import("@/lib/types").PlayerStatRow[] = [
    { league_id: "L", game_id: "g1", player_id: "p", team_id: "A", stats: { fgm: 2, fga: 4, reb: 3 } },
    { league_id: "L", game_id: "g2", player_id: "p", team_id: "A", stats: { fgm: 6, fga: 8, reb: 1 } },
    { league_id: "L", game_id: "g3", player_id: "p", team_id: "A", stats: { fgm: 9, fga: 9 } }, // not final
  ];
  test("season totals only count final games; leaders rank per game", () => {
    const seasons = seasonTotals(rows, new Set(["g1", "g2"]));
    expect(seasons.get("p")).toMatchObject({ games: 2, totals: { fgm: 8, fga: 12, reb: 4 } });
    const ppg = leaders("basketball", seasons).find((l) => l.category.key === "ppg")!;
    expect(ppg.entries[0].value).toBe(8);
  });
  test("trends compare recent games with the season", () => {
    const t = playerTrends("basketball", [{ fgm: 1 }, { fgm: 1 }, { fgm: 4 }], [{ key: "reb", label: "REB" }], 1);
    expect(t[0]).toMatchObject({ key: "pts", season: 4, recent: 8, change: 4 });
  });
  test("head-to-head", () => {
    const h = headToHead([
      game({ home_team_id: "A", away_team_id: "B", home_score: 3, away_score: 1 }),
      game({ home_team_id: "B", away_team_id: "A", home_score: 5, away_score: 2 }),
      game({ home_team_id: "A", away_team_id: "C", home_score: 5, away_score: 2 }),
    ], "A", "B");
    expect(h).toMatchObject({ wins: 1, losses: 1, pointsFor: 5, pointsAgainst: 6 });
  });
});

describe("format", () => {
  test("helpers", () => {
    expect(slugify("Westside Rec — Men's 3v3!")).toBe("westside-rec-men-s-3v3");
    expect(onColor("#ffffff")).toBe("#0f172a");
    expect(onColor("#1d4ed8")).toBe("#ffffff");
    expect(dayKey("2027-01-11T03:00:00Z", "America/New_York")).toBe("2027-01-10");
  });
});

describe("demo data", () => {
  test("random stat lines always pass the stat error checker", () => {
    const { randomLine } = require("@/lib/demo");
    for (const sport of ["basketball", "softball"] as const) {
      for (let i = 0; i < 2000; i++) {
        expect(checkStatLine(sport, randomLine(sport, Math.random())).errors).toEqual([]);
      }
    }
  });
});
