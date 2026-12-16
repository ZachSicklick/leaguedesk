"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Sparkles, Wand2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { slugify } from "@/lib/format";
import { createDemoLeague, type DemoKind } from "@/lib/demo";
import type { League, Sport } from "@/lib/types";
import { TIMEZONES } from "./manage/SettingsTab";
import { Button, Card, Field, Input, Notice, Select, Textarea } from "./ui";

const STEPS = ["League", "Branding", "Teams", "Venue", "Done"];
const PALETTE = ["#1d4ed8", "#dc2626", "#16a34a", "#f59e0b", "#7c3aed", "#0891b2", "#db2777", "#475569", "#ea580c", "#065f46"];

/** Step-by-step season setup, or clone a past season, or a demo league. */
export default function SetupWizard({ userId, pastLeagues }: { userId: string; pastLeagues: League[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<"choose" | "wizard" | "clone">("choose");
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    name: "", slug: "", sport: "basketball" as Sport, season_name: `Season ${new Date().getFullYear()}`, is_youth: false,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York",
    primary_color: "#1d4ed8", secondary_color: "#f59e0b", tagline: "",
    teams: "", venueName: "", venueAddress: "", venueOutdoor: false,
  });
  const [clone, setClone] = useState({ source: pastLeagues[0]?.id ?? "", season: "", slug: "" });

  const set = (k: keyof typeof f, v: unknown) => setF((x) => ({ ...x, [k]: v, ...(k === "name" && !x.slug ? {} : {}) }));
  const slug = f.slug || slugify(f.name);

  async function demo(kind: DemoKind) {
    setBusy(true);
    setError(null);
    try {
      const s = await createDemoLeague(supabaseBrowser(), userId, kind);
      router.push(`/manage/${s}`);
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  async function finish() {
    setBusy(true);
    setError(null);
    const supabase = supabaseBrowser();
    const { data: league, error } = await supabase.from("leagues").insert({
      slug, name: f.name.trim(), sport: f.sport, season_name: f.season_name, is_youth: f.is_youth, timezone: f.timezone,
      primary_color: f.primary_color, secondary_color: f.secondary_color, tagline: f.tagline || null, owner_id: userId,
    }).select().single();
    if (error) {
      setBusy(false);
      return setError(error.message.includes("duplicate") ? "That web address is taken. Go back and choose another." : error.message);
    }
    const names = f.teams.split("\n").map((s) => s.trim()).filter(Boolean);
    if (names.length) {
      await supabase.from("teams").insert(names.map((name, i) => ({ league_id: league.id, name, color: PALETTE[i % PALETTE.length] })));
    }
    if (f.venueName.trim()) {
      await supabase.from("venues").insert({ league_id: league.id, name: f.venueName, address: f.venueAddress, is_outdoor: f.venueOutdoor });
    }
    router.push(`/manage/${league.slug}?tab=overview`);
  }

  async function doClone() {
    if (!clone.source || !clone.season.trim()) return setError("Choose a league and name the new season.");
    setBusy(true);
    setError(null);
    const src = pastLeagues.find((l) => l.id === clone.source)!;
    const newSlug = clone.slug || slugify(`${src.name} ${clone.season}`);
    const { error } = await supabaseBrowser().rpc("clone_league", { p_source_id: clone.source, p_new_slug: newSlug, p_season_name: clone.season });
    if (error) {
      setBusy(false);
      return setError(error.message.includes("duplicate") ? "That web address is taken. Choose another." : error.message);
    }
    router.push(`/manage/${newSlug}?tab=overview`);
  }

  if (mode === "choose") {
    return (
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
        <h1 className="text-2xl font-bold">Start a league</h1>
        <div className="grid gap-4 md:grid-cols-3">
          <Choice icon={<Wand2 className="h-6 w-6" />} title="Set up step by step" text="Name, colors, teams and venue in a few minutes. Your first season is free." onClick={() => setMode("wizard")} />
          <Choice icon={<Copy className="h-6 w-6" />} title="Clone last season" text={pastLeagues.length ? "Copy settings, teams, rosters and venues into a new season." : "You don't have a past season yet."} onClick={() => pastLeagues.length && setMode("clone")} disabled={!pastLeagues.length} />
          <Card>
            <div className="space-y-3">
              <Sparkles className="h-6 w-6 text-purple-700" />
              <p className="font-semibold">Try a demo league</p>
              <p className="text-sm text-slate-600">Six teams, full rosters and half a season of scores and stats, made up for you to explore.</p>
              <Button variant="secondary" className="w-full" disabled={busy} onClick={() => demo("youth-basketball")}>U16 basketball (youth)</Button>
              <Button variant="secondary" className="w-full" disabled={busy} onClick={() => demo("adult-softball")}>Adult softball</Button>
              <Button variant="secondary" className="w-full" disabled={busy} onClick={() => demo("adult-softball-finished")}>Adult softball (finished season + playoffs)</Button>
              {busy && <p className="text-sm text-slate-500">Building the demo league…</p>}
            </div>
          </Card>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
      </main>
    );
  }

  if (mode === "clone") {
    const src = pastLeagues.find((l) => l.id === clone.source);
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <Card title="Clone last season">
          <div className="space-y-3">
            <Field label="Copy from">
              <Select value={clone.source} onChange={(e) => setClone({ ...clone, source: e.target.value })}>
                {pastLeagues.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.season_name}</option>)}
              </Select>
            </Field>
            <Field label="New season name"><Input value={clone.season} onChange={(e) => setClone({ ...clone, season: e.target.value })} placeholder="Spring 2027" /></Field>
            <Field label="Web address" hint={`leaguedesk…/l/${clone.slug || slugify(`${src?.name ?? ""} ${clone.season}`)}`}>
              <Input value={clone.slug} onChange={(e) => setClone({ ...clone, slug: slugify(e.target.value) })} placeholder="optional" />
            </Field>
            <p className="text-sm text-slate-600">Copies settings, rules, branding, venues, teams and rosters. Games, stats and paid plans start fresh. A returning season&apos;s Basic plan is $79.</p>
            {error && <Notice tone="error">{error}</Notice>}
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setMode("choose")}>Back</Button>
              <Button onClick={doClone} disabled={busy}>{busy ? "Cloning…" : "Create new season"}</Button>
            </div>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <ol className="mb-6 flex gap-2 text-sm">
        {STEPS.map((s, i) => (
          <li key={s} className={`flex-1 rounded-full px-3 py-1 text-center ${i === step ? "bg-ink text-white" : i < step ? "bg-slate-200" : "bg-slate-100 text-slate-400"}`}>{i + 1}. {s}</li>
        ))}
      </ol>
      <Card>
        <div className="space-y-4">
          {step === 0 && (
            <>
              <Field label="League name"><Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Westside Men's Basketball" autoFocus /></Field>
              <Field label="Web address" hint={`Your league's site: /l/${slug || "your-league"}`}>
                <Input value={f.slug} onChange={(e) => set("slug", slugify(e.target.value))} placeholder={slugify(f.name) || "your-league"} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Sport">
                  <Select value={f.sport} onChange={(e) => set("sport", e.target.value)}>
                    <option value="basketball">Basketball</option>
                    <option value="baseball">Baseball</option>
                    <option value="softball">Softball</option>
                  </Select>
                </Field>
                <Field label="Season"><Input value={f.season_name} onChange={(e) => set("season_name", e.target.value)} /></Field>
              </div>
              <Field label="Time zone"><Select value={f.timezone} onChange={(e) => set("timezone", e.target.value)}>{[...new Set([f.timezone, ...TIMEZONES])].map((t) => <option key={t}>{t}</option>)}</Select></Field>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={f.is_youth} onChange={(e) => set("is_youth", e.target.checked)} />
                <span>Youth league (U16 or U18). Minors appear publicly with first name, last initial and number only; guardians control the rest.</span>
              </label>
            </>
          )}
          {step === 1 && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Main color"><Input type="color" className="h-12 p-1" value={f.primary_color} onChange={(e) => set("primary_color", e.target.value)} /></Field>
                <Field label="Accent color"><Input type="color" className="h-12 p-1" value={f.secondary_color} onChange={(e) => set("secondary_color", e.target.value)} /></Field>
              </div>
              <Field label="Tagline (optional)"><Input value={f.tagline} onChange={(e) => set("tagline", e.target.value)} placeholder="Tuesday nights at Westside Rec" /></Field>
              <div className="rounded-lg p-4" style={{ background: f.primary_color, color: "#fff" }}>
                <p className="text-lg font-bold">{f.name || "Your league"}</p>
                <p className="text-sm opacity-80">{f.season_name}{f.tagline && ` · ${f.tagline}`}</p>
              </div>
              <p className="text-xs text-slate-500">You can upload a logo after setup, in Settings.</p>
            </>
          )}
          {step === 2 && (
            <Field label="Teams, one per line" hint="You can add rosters next, or import them from a spreadsheet.">
              <Textarea rows={8} value={f.teams} onChange={(e) => set("teams", e.target.value)} placeholder={"Blue Herons\nRed Foxes\nGreen Owls\nGold Bears"} />
            </Field>
          )}
          {step === 3 && (
            <>
              <Field label="Main venue (optional)"><Input value={f.venueName} onChange={(e) => set("venueName", e.target.value)} placeholder="Westside Rec Center" /></Field>
              <Field label="Address"><Input value={f.venueAddress} onChange={(e) => set("venueAddress", e.target.value)} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.venueOutdoor} onChange={(e) => set("venueOutdoor", e.target.checked)} /> Outdoor</label>
            </>
          )}
          {step === 4 && (
            <div className="space-y-2 text-sm">
              <p className="text-lg font-semibold">Ready to create {f.name}</p>
              <p>{f.sport} · {f.season_name} · {f.is_youth ? "youth league" : "adult league"}</p>
              <p>{f.teams.split("\n").filter((s) => s.trim()).length} teams · {f.venueName ? f.venueName : "no venue yet"}</p>
              <Notice tone="success">Your first season is free on Basic. You can upgrade to Advanced at any time.</Notice>
            </div>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => (step === 0 ? setMode("choose") : setStep(step - 1))}>Back</Button>
            {step < 4 ? (
              <Button onClick={() => (step === 0 && (f.name.trim().length < 2 || slug.length < 2) ? setError("Give the league a name.") : (setError(null), setStep(step + 1)))}>Next</Button>
            ) : (
              <Button onClick={finish} disabled={busy}>{busy ? "Creating…" : "Create league"}</Button>
            )}
          </div>
        </div>
      </Card>
    </main>
  );
}

function Choice({ icon, title, text, onClick, disabled }: { icon: React.ReactNode; title: string; text: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-slate-400 disabled:opacity-50">
      {icon}
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-slate-600">{text}</p>
    </button>
  );
}
