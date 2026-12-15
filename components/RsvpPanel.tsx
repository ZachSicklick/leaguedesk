"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Card } from "./ui";

export interface RsvpPlayer {
  id: string;
  name: string;
  jersey: string;
  teamId: string | null;
  status: "yes" | "no" | "maybe" | null;
}

const OPTIONS: { value: "yes" | "maybe" | "no"; label: string; on: string }[] = [
  { value: "yes", label: "Going", on: "bg-green-600 text-white border-green-600" },
  { value: "maybe", label: "Maybe", on: "bg-amber-500 text-white border-amber-500" },
  { value: "no", label: "Can't make it", on: "bg-red-600 text-white border-red-600" },
];

/** Game RSVP for a player (or their guardian), and attendance for coaches. */
export default function RsvpPanel({
  gameId, mine, attendance,
}: {
  gameId: string;
  mine: RsvpPlayer[];
  attendance: { teamName: string; players: RsvpPlayer[] }[];
}) {
  const [answers, setAnswers] = useState<Record<string, RsvpPlayer["status"]>>(
    Object.fromEntries([...mine, ...attendance.flatMap((a) => a.players)].map((p) => [p.id, p.status]))
  );
  const [error, setError] = useState<string | null>(null);

  async function answer(playerId: string, status: "yes" | "no" | "maybe") {
    setError(null);
    const supabase = supabaseBrowser();
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("rsvps").upsert({
      game_id: gameId, player_id: playerId, status, updated_by: u.user?.id, updated_at: new Date().toISOString(),
    });
    if (error) setError(error.message);
    else setAnswers((a) => ({ ...a, [playerId]: status }));
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {mine.length > 0 && (
        <Card title="Are you playing?">
          <div className="space-y-3">
            {mine.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-2">
                <span className="mr-auto text-sm font-medium">{p.name}</span>
                {OPTIONS.map((o) => (
                  <button
                    key={o.value}
                    onClick={() => answer(p.id, o.value)}
                    className={`rounded-md border px-3 py-1.5 text-sm ${answers[p.id] === o.value ? o.on : "border-slate-300 bg-white hover:bg-slate-50"}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            ))}
            {error && <p className="text-sm text-red-700">{error}</p>}
          </div>
        </Card>
      )}
      {attendance.map((a) => {
        const counts = { yes: 0, maybe: 0, no: 0, none: 0 };
        a.players.forEach((p) => {
          const s = answers[p.id];
          if (s) counts[s]++;
          else counts.none++;
        });
        return (
          <Card key={a.teamName} title={`Game-day attendance: ${a.teamName}`}>
            <p className="mb-3 text-sm">
              <b className="text-green-700">{counts.yes} going</b> · <span className="text-amber-700">{counts.maybe} maybe</span> ·{" "}
              <span className="text-red-700">{counts.no} out</span> · <span className="text-slate-500">{counts.none} no answer</span>
            </p>
            <ul className="space-y-1 text-sm">
              {a.players.map((p) => (
                <li key={p.id} className="flex justify-between">
                  <span><span className="mr-1 text-slate-400">{p.jersey}</span>{p.name}</span>
                  <span className={answers[p.id] === "yes" ? "text-green-700" : answers[p.id] === "no" ? "text-red-700" : answers[p.id] === "maybe" ? "text-amber-700" : "text-slate-400"}>
                    {answers[p.id] === "yes" ? "Going" : answers[p.id] === "no" ? "Out" : answers[p.id] === "maybe" ? "Maybe" : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
