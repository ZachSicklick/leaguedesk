"use client";
import { useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Badge, Card } from "./ui";

interface LinkedPlayer {
  id: string;
  first_name: string;
  last_name: string;
  jersey: string;
  is_minor: boolean;
  show_full_name: boolean;
  user_id: string | null;
  guardian_user_id: string | null;
  teams: { name: string } | null;
  leagues: { slug: string; name: string } | null;
}

/** Players linked to this account, and guardian controls for minors. */
export default function GuardianControls({ players, me }: { players: LinkedPlayer[]; me: string }) {
  const [state, setState] = useState(Object.fromEntries(players.map((p) => [p.id, p.show_full_name])));
  const [error, setError] = useState<string | null>(null);
  if (!players.length) return null;

  async function toggle(id: string, value: boolean) {
    setError(null);
    const { error } = await supabaseBrowser().rpc("set_player_privacy", { p_player_id: id, p_show_full_name: value });
    if (error) setError(error.message);
    else setState((s) => ({ ...s, [id]: value }));
  }

  return (
    <Card title="Your players">
      <ul className="divide-y divide-slate-100">
        {players.map((p) => {
          const guardian = p.guardian_user_id === me;
          const lastShown = p.is_minor && !state[p.id] ? (p.last_name ? p.last_name[0] + "." : "") : p.last_name;
          return (
            <li key={p.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/l/${p.leagues?.slug}/players/${p.id}`} className="font-medium hover:underline">{p.first_name} {p.last_name}</Link>
                <span className="text-sm text-slate-500">#{p.jersey} · {p.teams?.name} · {p.leagues?.name}</span>
                <Badge tone={guardian ? "blue" : "green"}>{guardian ? "you're the guardian" : "you"}</Badge>
              </div>
              {p.is_minor && guardian && (
                <div className="rounded-md bg-slate-50 p-3 text-sm">
                  <p className="font-medium">Guardian controls</p>
                  <p className="text-slate-600">Shown publicly as: <b>{p.first_name} {lastShown}</b>, #{p.jersey}. Contact details are never public.</p>
                  <label className="mt-2 flex items-center gap-2">
                    <input type="checkbox" checked={!!state[p.id]} onChange={(e) => toggle(p.id, e.target.checked)} />
                    Show full last name on public pages
                  </label>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      <p className="mt-2 text-xs text-slate-500">RSVP for games from each game&apos;s page.</p>
    </Card>
  );
}
