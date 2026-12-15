import { loadLeague } from "@/lib/league-data";
import { supabaseServer } from "@/lib/supabase/server";
import { Card, Empty } from "@/components/ui";
import PollCard from "@/components/PollCard";
import type { Poll } from "@/lib/types";

export const metadata = { title: "Polls" };

export default async function PollsPage({ params }: { params: { slug: string } }) {
  const { league, userId } = await loadLeague(params.slug);
  const supabase = supabaseServer();
  const { data } = await supabase.from("polls").select("*").eq("league_id", league.id).order("created_at", { ascending: false });
  const polls = (data ?? []) as Poll[];

  const results = await Promise.all(polls.map((p) => supabase.rpc("poll_results", { p_poll_id: p.id })));
  const myVotes = userId
    ? new Map(((await supabase.from("poll_votes").select("poll_id, option_index").in("poll_id", polls.map((p) => p.id))).data ?? []).map((v) => [v.poll_id, v.option_index as number]))
    : new Map<string, number>();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Polls</h1>
      {polls.length === 0 ? <Card><Empty>No polls right now.</Empty></Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {polls.map((p, i) => {
            const counts = p.options.map((_, idx) => Number((results[i].data ?? []).find((r: { option_index: number }) => r.option_index === idx)?.votes ?? 0));
            return <PollCard key={p.id} poll={p} counts={counts} myVote={myVotes.get(p.id) ?? null} signedIn={!!userId} />;
          })}
        </div>
      )}
    </div>
  );
}
