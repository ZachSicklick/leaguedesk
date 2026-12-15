"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { TabProps } from "./useLeagueAdmin";
import { Button, Card, Field, Input, Notice, Select, Textarea } from "../ui";
import LogoUpload from "./LogoUpload";
import Markdown from "../Markdown";

export const TIMEZONES = [
  "America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles",
  "America/Anchorage", "Pacific/Honolulu", "America/Toronto", "Europe/London", "Asia/Jerusalem",
];

export default function SettingsTab({ data, reload }: TabProps) {
  const { league } = data;
  const router = useRouter();
  const [form, setForm] = useState({
    name: league.name, season_name: league.season_name, tagline: league.tagline ?? "",
    primary_color: league.primary_color, secondary_color: league.secondary_color,
    timezone: league.timezone, is_youth: league.is_youth, playoff_teams: league.playoff_teams, rules_md: league.rules_md,
  });
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const set = (k: keyof typeof form, v: unknown) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    const { error } = await supabaseBrowser().from("leagues").update({ ...form, tagline: form.tagline || null }).eq("id", league.id);
    setMsg(error ? { tone: "error", text: error.message } : { tone: "success", text: "Saved." });
    if (!error) reload();
  }

  async function remove() {
    if (!confirm(`Delete ${league.name} and all its teams, games and stats? This cannot be undone.`)) return;
    const { error } = await supabaseBrowser().from("leagues").delete().eq("id", league.id);
    if (error) setMsg({ tone: "error", text: error.message });
    else router.push("/dashboard");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="League and branding">
        <div className="space-y-3">
          <Field label="League name"><Input value={form.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="Season name"><Input value={form.season_name} onChange={(e) => set("season_name", e.target.value)} /></Field>
          <Field label="Tagline" hint="Optional, e.g. 'Tuesday nights at Westside Rec'"><Input value={form.tagline} onChange={(e) => set("tagline", e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Main color"><Input type="color" value={form.primary_color} onChange={(e) => set("primary_color", e.target.value)} className="h-10 p-1" /></Field>
            <Field label="Accent color"><Input type="color" value={form.secondary_color} onChange={(e) => set("secondary_color", e.target.value)} className="h-10 p-1" /></Field>
          </div>
          <div className="flex items-center gap-3">
            {league.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={league.logo_url} alt="" className="h-12 w-12 rounded border object-contain" />
            )}
            <LogoUpload leagueId={league.id} name="league" onUploaded={async (url) => {
              await supabaseBrowser().from("leagues").update({ logo_url: url }).eq("id", league.id);
              await reload();
            }} />
          </div>
          <Field label="Time zone" hint="Game times on public pages are shown in this zone.">
            <Select value={form.timezone} onChange={(e) => set("timezone", e.target.value)}>
              {TIMEZONES.map((t) => <option key={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="Playoff teams">
            <Select value={form.playoff_teams} onChange={(e) => set("playoff_teams", Number(e.target.value))}>
              {[2, 4, 8].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_youth} onChange={(e) => set("is_youth", e.target.checked)} />
            Youth league (U16/U18): limited public profiles for minors
          </label>
        </div>
      </Card>
      <Card title="Rulebook" action={<button className="text-sm text-blue-700" onClick={() => setPreview(!preview)}>{preview ? "Edit" : "Preview"}</button>}>
        {preview ? <Markdown text={form.rules_md} /> : (
          <Field label="Rules" hint="Use # for headings, - for bullet points, **bold** for emphasis.">
            <Textarea rows={16} value={form.rules_md} onChange={(e) => set("rules_md", e.target.value)} placeholder={"# Game rules\n- Games are 2 × 20-minute halves\n- Each team gets 2 timeouts per half"} />
          </Field>
        )}
      </Card>
      <div className="flex items-center gap-3 lg:col-span-2">
        <Button onClick={save}>Save settings</Button>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <Button variant="danger" className="ml-auto" onClick={remove}>Delete league</Button>
      </div>
    </div>
  );
}
