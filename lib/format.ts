// Small display helpers shared by many pages.

import type { Game, PublicPlayer, Team } from "./types";

export function playerName(p: Pick<PublicPlayer, "first_name" | "last_name"> | undefined | null): string {
  if (!p) return "Unknown player";
  return `${p.first_name} ${p.last_name}`.trim();
}

// Game times are always shown in the league's time zone, so a page looks the
// same whether it is drawn on Vercel's servers (UTC) or in a browser.

export function dateLabel(iso: string, tz?: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: tz, ...opts });
}

export function timeLabel(iso: string, tz?: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
}

export function dateTimeLabel(iso: string, tz?: string): string {
  return `${dateLabel(iso, tz)} · ${timeLabel(iso, tz)}`;
}

/** Short zone label for an instant, e.g. "EST" in winter, "EDT" in summer. */
export function timeZoneLabel(iso: string, tz?: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(new Date(iso));
  return parts.find((p) => p.type === "timeZoneName")?.value ?? "";
}

/** "2027-01-12" in the given time zone, for grouping games by day. */
export function dayKey(iso: string, tz?: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: tz }); // en-CA formats as YYYY-MM-DD
}

/** Value for an <input type="datetime-local"> in local time. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function statusLabel(g: Game, teamsById: Map<string, Team>): string {
  switch (g.status) {
    case "final": return "Final";
    case "postponed": return "Postponed";
    case "cancelled": return "Cancelled";
    case "forfeit": {
      const w = g.forfeit_winner_id ? teamsById.get(g.forfeit_winner_id)?.name : null;
      return w ? `Forfeit (${w} wins)` : "Forfeit";
    }
    default: return "Scheduled";
  }
}

export function slugify(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
}

/** Readable text color (black or white) for a background color like #1d4ed8. */
export function onColor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#fff";
  const v = parseInt(m[1], 16);
  const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? "#0f172a" : "#ffffff";
}

export function mapsLink(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function teamsMap(teams: Team[]): Map<string, Team> {
  return new Map(teams.map((t) => [t.id, t]));
}
