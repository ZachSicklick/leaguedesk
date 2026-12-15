"use client";
import { useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { callFunction } from "@/lib/supabase/client";
import { Button, Notice } from "./ui";

export interface ScoutingReport {
  id: string;
  created_at: string;
  report: {
    summary: string;
    insufficient_data: boolean;
    data_note: string;
    games_used: { team: number; opponent: number };
    claims: { text: string; refs: { id: string; label: string; value: string; side: "team" | "opponent" }[] }[];
  };
}

/** AI scouting report: a matchup preview built only from recorded stats. */
export default function ScoutingPanel({
  leagueSlug, teamId, opponentId, opponentName, gameId, initialReports,
}: {
  leagueSlug: string;
  teamId: string;
  opponentId: string;
  opponentName: string;
  gameId: string | null;
  initialReports: ScoutingReport[];
}) {
  const [reports, setReports] = useState(initialReports);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const r = await callFunction<ScoutingReport>("scouting-report", { team_id: teamId, opponent_id: opponentId, game_id: gameId });
      setReports((x) => [r, ...x]);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const latest = reports[0];
  return (
    <div className="rounded-lg border border-purple-200 bg-purple-50/40 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-purple-700" /> AI scouting report: {opponentName}</h3>
        <Button onClick={generate} disabled={busy} className="bg-purple-700 hover:bg-purple-800">
          {busy ? "Writing report…" : latest ? "Write a new report" : "Write scouting report"}
        </Button>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Built only from this season&apos;s recorded stats. The AI sees anonymous player IDs, never names. Every claim lists the stats it rests on.
      </p>
      {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}
      {latest && (
        <div className="mt-4 space-y-3">
          {latest.report.insufficient_data && <Notice tone="warn">{latest.report.data_note || "There is too little data for a reliable report."}</Notice>}
          <p className="text-sm">{latest.report.summary}</p>
          <ol className="space-y-3">
            {latest.report.claims.map((c, i) => (
              <li key={i} className="rounded-md bg-white p-3 text-sm shadow-sm">
                <p>{c.text}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.refs.map((r) => (
                    <Link
                      key={r.id}
                      href={`/l/${leagueSlug}/teams/${r.side === "team" ? teamId : opponentId}`}
                      className={`rounded-full px-2 py-0.5 text-xs ${r.side === "team" ? "bg-blue-100 text-blue-900" : "bg-purple-100 text-purple-900"}`}
                      title="Open the team page with these stats"
                    >
                      {r.label}: <b>{r.value}</b>
                    </Link>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <p className="text-xs text-slate-500">
            Based on {latest.report.games_used.team} of your games and {latest.report.games_used.opponent} of theirs ·{" "}
            {new Date(latest.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>
      )}
    </div>
  );
}
