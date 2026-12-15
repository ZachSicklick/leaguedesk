"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { TabProps } from "./useLeagueAdmin";
import { Button, Card, Empty, Field, Input, Notice, Textarea } from "../ui";

export default function AnnouncementsTab({ data, reload }: TabProps) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function post() {
    if (!title.trim()) return setError("Add a title.");
    const { error } = await supabaseBrowser().from("announcements").insert({ league_id: data.league.id, title, body });
    if (error) return setError(error.message);
    setTitle(""); setBody(""); setError(null);
    await reload();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Post an announcement">
        <div className="space-y-3">
          <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Playoffs start March 3" /></Field>
          <Field label="Message"><Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button onClick={post}>Post</Button>
          <p className="text-xs text-slate-500">Announcements appear on the league home page for everyone. To reach teams or coaches directly, use Messages.</p>
        </div>
      </Card>
      <Card title="Posted">
        {data.announcements.length === 0 ? <Empty>Nothing posted yet.</Empty> : (
          <ul className="space-y-3">
            {data.announcements.map((a) => (
              <li key={a.id} className="flex gap-2">
                <div className="flex-1">
                  <p className="font-medium">{a.title}</p>
                  <p className="whitespace-pre-line text-sm text-slate-600">{a.body}</p>
                  <p className="text-xs text-slate-400">{new Date(a.created_at).toLocaleString()}</p>
                </div>
                <button className="p-1 text-slate-400 hover:text-red-700" onClick={async () => { await supabaseBrowser().from("announcements").delete().eq("id", a.id); reload(); }}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
