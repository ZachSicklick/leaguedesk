// Schedule builder helpers: conflict warnings and a round-robin generator.

import type { Game } from "./types";

export interface PlayerIdentity {
  id: string;
  team_id: string | null;
  first_name: string;
  last_name: string;
  email?: string | null;
}

export interface Conflict {
  kind: "venue" | "team" | "player";
  gameIds: [string, string];
  message: string;
}

const ACTIVE = new Set(["scheduled", "final", "forfeit"]);

function interval(g: Game): [number, number] {
  const start = new Date(g.start_at).getTime();
  return [start, start + g.duration_minutes * 60_000];
}

function overlaps(a: Game, b: Game): boolean {
  const [as, ae] = interval(a);
  const [bs, be] = interval(b);
  return as < be && bs < ae;
}

/** The same person on two teams: matched by email, or by full name. */
export function personKey(p: PlayerIdentity): string {
  if (p.email && p.email.trim()) return "e:" + p.email.trim().toLowerCase();
  return "n:" + `${p.first_name} ${p.last_name}`.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Finds conflicts among games:
 *  - venue: two games at the same venue and court at overlapping times
 *  - team: a team playing two games at overlapping times
 *  - player: one person on two teams whose games overlap
 * Postponed and cancelled games are ignored.
 */
export function findConflicts(
  games: Game[],
  players: PlayerIdentity[] = [],
  teamName: (id: string | null) => string = (id) => id ?? "?"
): Conflict[] {
  const active = games.filter((g) => ACTIVE.has(g.status));
  const conflicts: Conflict[] = [];

  // People on more than one team
  const teamsByPerson = new Map<string, { teams: Set<string>; name: string }>();
  for (const p of players) {
    if (!p.team_id) continue;
    const k = personKey(p);
    const e = teamsByPerson.get(k) ?? { teams: new Set<string>(), name: `${p.first_name} ${p.last_name}`.trim() };
    e.teams.add(p.team_id);
    teamsByPerson.set(k, e);
  }
  const multiTeam = [...teamsByPerson.values()].filter((e) => e.teams.size > 1);

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i], b = active[j];
      if (!overlaps(a, b)) continue;
      const pair: [string, string] = [a.id, b.id];

      if (a.venue_id && a.venue_id === b.venue_id && (a.court || "") === (b.court || "")) {
        conflicts.push({
          kind: "venue",
          gameIds: pair,
          message: `Double-booked: two games at the same venue${a.court ? ` (${a.court})` : ""} at overlapping times.`,
        });
      }

      const aTeams = [a.home_team_id, a.away_team_id].filter(Boolean) as string[];
      const bTeams = [b.home_team_id, b.away_team_id].filter(Boolean) as string[];
      for (const t of aTeams) {
        if (bTeams.includes(t)) {
          conflicts.push({ kind: "team", gameIds: pair, message: `${teamName(t)} has two games at overlapping times.` });
        }
      }

      for (const person of multiTeam) {
        const inA = aTeams.find((t) => person.teams.has(t));
        const inB = bTeams.find((t) => person.teams.has(t) && t !== inA);
        if (inA && inB) {
          conflicts.push({
            kind: "player",
            gameIds: pair,
            message: `${person.name} plays for ${teamName(inA)} and ${teamName(inB)}, and those games overlap.`,
          });
        }
      }
    }
  }
  return conflicts;
}

/**
 * Round-robin pairings (the "circle method"): every team plays every other
 * team once. Returns one list of [home, away] pairs per round. With an odd
 * number of teams, one team has a bye each round.
 */
export function roundRobin(teamIds: string[]): [string, string][][] {
  const ids = [...teamIds];
  if (ids.length < 2) return [];
  const BYE = "__bye__";
  if (ids.length % 2 === 1) ids.push(BYE);
  const n = ids.length;
  const rounds: [string, string][][] = [];
  let arr = ids;
  for (let r = 0; r < n - 1; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i], b = arr[n - 1 - i];
      if (a === BYE || b === BYE) continue;
      // Alternate home and away so teams get a fair share of home games.
      pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    // Keep the first team fixed and rotate the rest.
    arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
  }
  return rounds;
}

export interface GeneratedGame {
  home_team_id: string;
  away_team_id: string;
  start_at: string;
  venue_id: string | null;
  court: string;
}

/**
 * Turns round-robin rounds into dated games: one round per week, starting on
 * firstDate. Each round's games fill the time slots in order; when a round has
 * more games than slots, the extra games reuse the slots one game length later.
 * Times are in the browser's local time zone (daylight saving is handled).
 */
export function scheduleRounds(
  rounds: [string, string][][],
  firstDate: string, // "YYYY-MM-DD"
  slots: { time: string; venueId: string | null; court: string }[],
  gameMinutes: number
): GeneratedGame[] {
  if (!slots.length) return [];
  const out: GeneratedGame[] = [];
  const [y, mo, d] = firstDate.split("-").map(Number);
  rounds.forEach((pairs, week) => {
    pairs.forEach(([home, away], i) => {
      const slot = slots[i % slots.length];
      const wave = Math.floor(i / slots.length);
      const [hh, mm] = slot.time.split(":").map(Number);
      const start = new Date(y, mo - 1, d + week * 7, hh, mm + wave * gameMinutes);
      out.push({
        home_team_id: home,
        away_team_id: away,
        start_at: start.toISOString(),
        venue_id: slot.venueId,
        court: slot.court,
      });
    });
  });
  return out;
}
