"use client";
import { useCallback, useEffect, useState } from "react";
import { Send } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Message } from "@/lib/types";
import type { TabProps } from "./useLeagueAdmin";
import { Badge, Button, Card, Empty, Field, Input, Notice, Select, Textarea } from "../ui";
import AdvancedGate from "./AdvancedGate";

export default function MessagesTab({ data }: TabProps) {
  const { league, teams } = data;
  const [sent, setSent] = useState<Message[]>([]);
  const [f, setF] = useState({ audience: "all", team_id: "", subject: "", body: "" });
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const supabase = supabaseBrowser();

  const load = useCallback(async () => {
    const { data: rows } = await supabase.from("messages").select("*").eq("league_id", league.id).order("created_at", { ascending: false });
    setSent((rows ?? []) as Message[]);
  }, [league.id, supabase]);
  useEffect(() => { load(); }, [load]);

  async function send() {
    if (!f.subject.trim() || !f.body.trim()) return setMsg({ tone: "error", text: "Write a subject and a message." });
    if (f.audience === "team" && !f.team_id) return setMsg({ tone: "error", text: "Choose the team." });
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("messages").insert({
      league_id: league.id, audience: f.audience, team_id: f.audience === "team" ? f.team_id : null,
      subject: f.subject, body: f.body, sent_by: u.user?.id,
    });
    if (error) return setMsg({ tone: "error", text: error.message });
    setF({ ...f, subject: "", body: "" });
    setMsg({ tone: "success", text: "Sent. Recipients see it in their inbox and get a notification." });
    load();
  }

  const audienceLabel = (m: Message) => m.audience === "all" ? "Every team" : m.audience === "coaches" ? "Coaches only" : teams.find((t) => t.id === m.team_id)?.name ?? "Team";

  return (
    <AdvancedGate league={league} feature="League messaging">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="New message">
          <div className="space-y-3">
            <Field label="Send to">
              <Select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}>
                <option value="all">Every team (players, guardians, coaches and followers)</option>
                <option value="coaches">Coaches and captains only</option>
                <option value="team">One team</option>
              </Select>
            </Field>
            {f.audience === "team" && (
              <Field label="Team"><Select value={f.team_id} onChange={(e) => setF({ ...f, team_id: e.target.value })}><option value="">Choose…</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
            )}
            <Field label="Subject"><Input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
            <Field label="Message"><Textarea rows={6} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
            {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
            <Button onClick={send}><Send className="h-4 w-4" /> Send</Button>
          </div>
        </Card>
        <Card title="Sent">
          {sent.length === 0 ? <Empty>No messages yet.</Empty> : (
            <ul className="space-y-3">
              {sent.map((m) => (
                <li key={m.id}>
                  <p className="font-medium">{m.subject} <Badge>{audienceLabel(m)}</Badge></p>
                  <p className="whitespace-pre-line text-sm text-slate-600">{m.body}</p>
                  <p className="text-xs text-slate-400">{new Date(m.created_at).toLocaleString()}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AdvancedGate>
  );
}
