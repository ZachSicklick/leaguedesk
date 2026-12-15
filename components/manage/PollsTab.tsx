"use client";
import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Poll } from "@/lib/types";
import type { TabProps } from "./useLeagueAdmin";
import { Badge, Button, Card, Empty, Field, Input, Notice } from "../ui";
import AdvancedGate from "./AdvancedGate";

export default function PollsTab({ data }: TabProps) {
  const { league } = data;
  const [polls, setPolls] = useState<(Poll & { counts: number[] })[]>([]);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [error, setError] = useState<string | null>(null);
  const supabase = supabaseBrowser();

  const load = useCallback(async () => {
    const { data: rows } = await supabase.from("polls").select("*").eq("league_id", league.id).order("created_at", { ascending: false });
    const withCounts = await Promise.all(((rows ?? []) as Poll[]).map(async (p) => {
      const { data: r } = await supabase.rpc("poll_results", { p_poll_id: p.id });
      return { ...p, counts: p.options.map((_, i) => Number((r ?? []).find((x: { option_index: number }) => x.option_index === i)?.votes ?? 0)) };
    }));
    setPolls(withCounts);
  }, [league.id, supabase]);
  useEffect(() => { load(); }, [load]);

  async function create() {
    const opts = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || opts.length < 2) return setError("Write a question and at least two choices.");
    const { error } = await supabase.from("polls").insert({ league_id: league.id, question, options: opts });
    if (error) return setError(error.message);
    setQuestion(""); setOptions(["", ""]); setError(null);
    load();
  }

  return (
    <AdvancedGate league={league} feature="Player polls">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="New poll">
          <div className="space-y-3">
            <Field label="Question"><Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Which night works for the makeup game?" /></Field>
            {options.map((o, i) => (
              <div key={i} className="flex gap-2">
                <Input value={o} placeholder={`Choice ${i + 1}`} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} />
                {options.length > 2 && <Button variant="ghost" onClick={() => setOptions(options.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>}
              </div>
            ))}
            {options.length < 8 && <Button variant="secondary" onClick={() => setOptions([...options, ""])}><Plus className="h-4 w-4" /> Add choice</Button>}
            {error && <Notice tone="error">{error}</Notice>}
            <Button onClick={create}>Post poll</Button>
            <p className="text-xs text-slate-500">Polls appear on the league&apos;s Polls page. Anyone signed in can vote once.</p>
          </div>
        </Card>
        <Card title="Polls">
          {polls.length === 0 ? <Empty>No polls yet.</Empty> : (
            <ul className="space-y-4">
              {polls.map((p) => {
                const total = p.counts.reduce((a, b) => a + b, 0);
                return (
                  <li key={p.id} className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="flex-1 font-medium">{p.question}</p>
                      <Badge tone={p.is_open ? "green" : "slate"}>{p.is_open ? "open" : "closed"}</Badge>
                    </div>
                    {p.options.map((o, i) => <p key={i} className="text-sm">{o}: <b>{p.counts[i]}</b> {total > 0 && `(${Math.round((p.counts[i] / total) * 100)}%)`}</p>)}
                    <div className="flex gap-2">
                      <Button variant="secondary" onClick={async () => { await supabase.from("polls").update({ is_open: !p.is_open }).eq("id", p.id); load(); }}>{p.is_open ? "Close" : "Reopen"}</Button>
                      <Button variant="ghost" onClick={async () => { if (confirm("Delete this poll?")) { await supabase.from("polls").delete().eq("id", p.id); load(); } }}>Delete</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </AdvancedGate>
  );
}
