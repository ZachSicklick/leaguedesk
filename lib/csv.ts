// Spreadsheet import: reads CSV files (the "Save as CSV" format of Excel and
// Google Sheets) and checks each row against the import templates.

/** Parses CSV text into rows of cells. Handles quotes, commas and line breaks in quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const src = text.replace(/^﻿/, ""); // drop Excel's byte-order mark
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else cell += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows.map((r) => r.map((x) => x.trim()));
}

/** Turns rows into objects keyed by the header row (lower case, spaces → _). */
export function csvToObjects(text: string): Record<string, string>[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  const keys = header.map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
  return rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ""])));
}

export const TEMPLATES = {
  roster: {
    filename: "leaguedesk-roster-template.csv",
    header: ["team", "first_name", "last_name", "jersey", "email", "birth_year"],
    example: [
      ["Blue Herons", "Maya", "Lopez", "7", "maya@example.com", ""],
      ["Blue Herons", "Sam", "Okafor", "12", "", "2010"],
      ["Red Foxes", "Jordan", "Kim", "3", "", ""],
    ],
    help: "One row per player. Teams are created if they don't exist. email and birth_year are optional and never shown publicly.",
  },
  schedule: {
    filename: "leaguedesk-schedule-template.csv",
    header: ["date", "time", "home", "away", "venue", "court"],
    example: [
      ["2027-01-12", "18:30", "Blue Herons", "Red Foxes", "Westside Rec Center", "Court 1"],
      ["2027-01-12", "19:30", "Green Owls", "Gold Bears", "Westside Rec Center", "Court 1"],
    ],
    help: "Date as YYYY-MM-DD and time as 24-hour HH:MM, in your local time. Team and venue names must match existing ones.",
  },
  results: {
    filename: "leaguedesk-results-template.csv",
    header: ["date", "home", "away", "home_score", "away_score"],
    example: [["2027-01-12", "Blue Herons", "Red Foxes", "54", "49"]],
    help: "Matches each row to a scheduled game by date and teams, and records the final score.",
  },
} as const;

export function templateCsv(kind: keyof typeof TEMPLATES): string {
  const t = TEMPLATES[kind];
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return [t.header, ...t.example].map((r) => r.map(esc).join(",")).join("\n") + "\n";
}

export interface RowIssue {
  row: number; // 1-based, counting the header as row 1
  message: string;
}

export function requireColumns(objs: Record<string, string>[], cols: readonly string[]): string | null {
  if (!objs.length) return "The file has no data rows.";
  const missing = cols.filter((c) => !(c in objs[0]));
  return missing.length ? `Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}` : null;
}

export function isDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s + "T00:00:00").getTime());
}

export function isTime(s: string): boolean {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  return !!m && Number(m[1]) < 24 && Number(m[2]) < 60;
}
