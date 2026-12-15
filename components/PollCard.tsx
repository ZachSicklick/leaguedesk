"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Poll } from "@/lib/types";
import { Badge, Card } from "./ui";

export default function PollCard({ poll, counts: initialCounts, myVote, signedIn }: { poll: Poll; counts: number[]; myVote: number | null; signedIn: boolean }) {
  const [counts, setCounts] = useState(initialCounts);
  const [vote, setVote] = useState<number | null>(myVote);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const total = counts.reduce((a, b) => a + b, 0);

  async function choose(i: number) {
    if (!signedIn) return router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    if (!poll.is_open || i === vote) return;
    setError(null);
    const supabase = supabaseBrowser();
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("poll_votes").upsert({ poll_id: poll.id, user_id: u.user!.id, option_index: i });
    if (error) return setError(error.message);
    setCounts((c) => c.map((n, idx) => n + (idx === i ? 1 : 0) - (idx === vote ? 1 : 0)));
    setVote(i);
  }

  return (
    <Card title={poll.question} action={<Badge tone={poll.is_open ? "green" : "slate"}>{poll.is_open ? "Open" : "Closed"}</Badge>}>
      <div className="space-y-2">
        {poll.options.map((opt, i) => {
          const pct = total ? Math.round((counts[i] / total) * 100) : 0;
          return (
            <button
              key={i}
              onClick={() => choose(i)}
              disabled={!poll.is_open}
              className={`relative w-full overflow-hidden rounded-md border px-3 py-2 text-left text-sm ${vote === i ? "border-blue-600" : "border-slate-300"} ${poll.is_open ? "hover:bg-slate-50" : ""}`}
            >
              <span className="absolute inset-y-0 left-0 bg-blue-100" style={{ width: `${pct}%` }} />
              <span className="relative flex justify-between">
                <span>{opt} {vote === i && "✓"}</span>
                <span className="tabular-nums text-slate-600">{counts[i]} · {pct}%</span>
              </span>
            </button>
          );
        })}
        <p className="text-xs text-slate-500">{total} vote{total === 1 ? "" : "s"}{poll.is_open && (signedIn ? " · you can change your vote" : " · sign in to vote")}</p>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>
    </Card>
  );
}
