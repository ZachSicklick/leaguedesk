// Demo seeding against an in-memory fake Supabase client (no live DB).
// Verifies the finished softball season end to end: schedule times, box
// scores, completed bracket with a champion, and idempotent re-seeding.

import { createDemoLeague, createFinishedSoftballDemoLeague } from "@/lib/demo";
import { buildBracket, champion } from "@/lib/playoffs";
import { battingAvg, obp, slg, sumStats } from "@/lib/sports";
import type { Game } from "@/lib/types";

type Row = Record<string, any>;

class Query {
  private mode: "insert" | "select" | "update" = "select";
  private rows: Row[] = [];
  private patch: Row = {};
  private filters: [string, unknown][] = [];

  constructor(private db: FakeSupabase, private table: string) {}

  insert(rows: Row | Row[]) {
    this.mode = "insert";
    this.rows = (Array.isArray(rows) ? rows : [rows]).map((r) => ({
      id: this.db.nextId(this.table),
      ...(this.table === "games" ? { status: "scheduled" } : {}), // DB column default
      ...r,
    }));
    this.db.tables[this.table].push(...this.rows);
    return this;
  }
  select() {
    if (this.mode !== "insert") this.mode = "select";
    return this;
  }
  update(patch: Row) {
    this.mode = "update";
    this.patch = patch;
    return this;
  }
  eq(col: string, val: unknown) {
    this.filters.push([col, val]);
    return this;
  }
  private matched(): Row[] {
    return this.db.tables[this.table].filter((r) => this.filters.every(([c, v]) => r[c] === v));
  }
  async single() {
    const row = this.mode === "insert" ? this.rows[0] : this.matched()[0];
    return { data: row ?? null, error: row ? null : { message: "not found" } };
  }
  async maybeSingle() {
    return { data: this.matched()[0] ?? null, error: null };
  }
  // Thenable, so `await supabase.from(t).insert(...)` / `.update(...).eq(...)` work.
  then(resolve: (v: { data: Row[] | null; error: null }) => void) {
    if (this.mode === "update") {
      for (const r of this.matched()) Object.assign(r, this.patch);
      resolve({ data: null, error: null });
    } else if (this.mode === "insert") {
      resolve({ data: this.rows, error: null });
    } else {
      resolve({ data: this.matched(), error: null });
    }
  }
}

class FakeSupabase {
  tables: Record<string, Row[]> = {
    leagues: [], venues: [], teams: [], players: [], games: [], player_stats: [], announcements: [],
  };
  private seq = 0;
  nextId(table: string) {
    return `${table}-${++this.seq}`;
  }
  from(table: string) {
    return new Query(this, table);
  }
}

const NOW = new Date("2026-12-15T20:00:00Z"); // a Tuesday
const et = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit", hour12: true,
  });

describe("youth demo seed", () => {
  test("Saturday morning games, half played, assists within made baskets", async () => {
    const db = new FakeSupabase();
    const slug = await createDemoLeague(db as any, "user-1", "youth-basketball", { now: NOW });
    expect(slug).toMatch(/^demo-youth-basketball-/);
    const league = db.tables.leagues[0];
    expect(league.timezone).toBe("America/New_York");
    expect(league.logo_url).toBe("/demo-logos/riverside-u16-hoops.svg");

    expect(db.tables.games).toHaveLength(30);
    for (const g of db.tables.games) expect(et(g.start_at)).toMatch(/^Sat (9:00|10:15) AM$/);
    const finals = db.tables.games.filter((g) => g.status === "final");
    const upcoming = db.tables.games.filter((g) => g.status === "scheduled");
    expect(finals.length).toBe(21); // 7 rounds played
    expect(upcoming.length).toBe(9); // 3 rounds to come

    for (const g of finals) {
      for (const side of [g.home_team_id, g.away_team_id]) {
        const rows = db.tables.player_stats.filter((s) => s.game_id === g.id && s.team_id === side);
        expect(rows.length).toBeGreaterThan(0);
        const total = sumStats(rows.map((r) => r.stats));
        expect(total.ast).toBeLessThanOrEqual(total.fgm);
      }
    }
    expect(db.tables.players.every((p) => p.is_minor && !p.show_full_name)).toBe(true);
  });
});

describe("finished softball demo seed", () => {
  test("full season + completed bracket, adult names, batting stats, idempotent", async () => {
    const db = new FakeSupabase();
    const opts = { slug: "demo-adult-softball-finished", now: NOW };
    const slug = await createFinishedSoftballDemoLeague(db as any, "user-1", opts);
    expect(slug).toBe("demo-adult-softball-finished");

    // Re-running with the same slug returns the existing league, no duplicate.
    expect(await createFinishedSoftballDemoLeague(db as any, "user-1", opts)).toBe(slug);
    expect(db.tables.leagues).toHaveLength(1);
    // …but another owner can't claim the slug.
    await expect(createFinishedSoftballDemoLeague(db as any, "user-2", opts)).rejects.toThrow(/already taken/);

    const league = db.tables.leagues[0];
    expect(league.sport).toBe("softball");
    expect(league.is_youth).toBe(false);
    expect(league.logo_url).toBe("/demo-logos/lakeview-coed-softball.svg");
    expect(db.tables.venues[0].is_outdoor).toBe(true);
    expect(db.tables.players.every((p) => !p.is_minor && p.show_full_name && p.first_name && p.last_name)).toBe(true);

    const games = db.tables.games;
    expect(games).toHaveLength(33); // 30 regular + 2 semifinals + final
    expect(games.every((g) => g.status === "final")).toBe(true);
    for (const g of games) expect(et(g.start_at)).toMatch(/^Thu (6:30|8:30) PM$/);

    const bracket = buildBracket(games as Game[], 4);
    expect(bracket[0].every((c) => c.game && c.winnerId)).toBe(true);
    expect(bracket[1][0].game).toBeTruthy();
    const champ = champion(bracket);
    expect(champ).toBeTruthy();
    const champName = db.tables.teams.find((t) => t.id === champ)?.name;
    expect(db.tables.announcements.some((a) => a.title.includes(champName))).toBe(true);

    // Every game has box scores for both teams; season batting lines compute.
    for (const g of games) {
      for (const side of [g.home_team_id, g.away_team_id]) {
        expect(db.tables.player_stats.some((s) => s.game_id === g.id && s.team_id === side)).toBe(true);
      }
      expect(g.home_score).not.toBe(g.away_score);
    }
    const byPlayer = new Map<string, Row[]>();
    for (const s of db.tables.player_stats) {
      byPlayer.set(s.player_id, [...(byPlayer.get(s.player_id) ?? []), s.stats]);
    }
    for (const lines of byPlayer.values()) {
      const total = sumStats(lines);
      expect(battingAvg(total)).not.toBeNull();
      expect(obp(total)).not.toBeNull();
      expect(slg(total)).not.toBeNull();
    }
  });
});
