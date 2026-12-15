"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { TabProps } from "./useLeagueAdmin";
import { Badge, Card, Notice } from "../ui";
import CheckoutButton from "../CheckoutButton";

interface Purchase { id: string; kind: string; amount_cents: number | null; status: string; created_at: string; team_id: string | null }

export default function OverviewTab({ data }: TabProps) {
  const { league, teams, players, venues, games } = data;
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  useEffect(() => {
    supabaseBrowser().from("purchases").select("*").eq("league_id", league.id).order("created_at", { ascending: false })
      .then(({ data }) => setPurchases((data ?? []) as Purchase[]));
  }, [league.id]);

  const finals = games.filter((g) => g.status === "final").length;
  const steps = [
    { done: teams.length >= 2, text: "Add at least two teams", tab: "teams" },
    { done: players.length > 0, text: "Add players to rosters", tab: "teams" },
    { done: venues.length > 0, text: "Add a venue", tab: "venues" },
    { done: games.length > 0, text: "Build the schedule", tab: "schedule" },
    { done: league.rules_md.trim().length > 0, text: "Post the rulebook", tab: "settings" },
    { done: finals > 0, text: "Enter your first final score", tab: "scores" },
  ];
  const firstSeason = !league.cloned_from;
  const proTeams = teams.filter((t) => t.is_pro).length;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card title="Getting started">
          <ul className="space-y-2">
            {steps.map((s) => (
              <li key={s.text} className="flex items-center gap-2 text-sm">
                {s.done ? <CheckCircle2 className="h-5 w-5 text-green-600" /> : <Circle className="h-5 w-5 text-slate-300" />}
                <a href={`?tab=${s.tab}`} className={s.done ? "text-slate-500 line-through" : "hover:underline"}>{s.text}</a>
              </li>
            ))}
          </ul>
        </Card>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[["Teams", teams.length], ["Players", players.length], ["Games", games.length], ["Finals", finals]].map(([l, v]) => (
            <div key={l} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{l}</p>
              <p className="text-2xl font-bold">{v}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-6">
        <Card title="Plan and billing">
          <div className="space-y-4 text-sm">
            <p>
              Current plan: <Badge tone={league.tier === "advanced" ? "purple" : "slate"}>{league.tier === "advanced" ? "Advanced" : "Basic"}</Badge>
              {proTeams > 0 && <> · <Badge tone="purple">Pro: {proTeams} team{proTeams > 1 ? "s" : ""}</Badge></>}
            </p>
            {firstSeason ? (
              <Notice tone="success">Basic is free for your league&apos;s first season.</Notice>
            ) : league.basic_paid ? (
              <Notice tone="success">Basic is paid for this season.</Notice>
            ) : (
              <div className="space-y-2">
                <Notice tone="warn">This is a returning season: Basic is $79 per season.</Notice>
                <CheckoutButton kind="basic" leagueId={league.id} label="Pay for Basic: $79" returnPath={`/manage/${league.slug}?tab=overview`} />
              </div>
            )}
            {league.tier === "basic" && (
              <CheckoutButton kind="advanced" leagueId={league.id} label="Upgrade to Advanced: $149" returnPath={`/manage/${league.slug}?tab=overview`} />
            )}
            {teams.length > 0 && proTeams < teams.length && (
              <CheckoutButton kind="pro_all" leagueId={league.id} label={`Pro for all teams: $${Math.round(teams.length * 39 * 0.75)}`} returnPath={`/manage/${league.slug}?tab=overview`} />
            )}
            {purchases.length > 0 && (
              <div>
                <p className="mb-1 font-medium">Payments (test mode)</p>
                <ul className="space-y-1 text-xs text-slate-600">
                  {purchases.map((p) => (
                    <li key={p.id} className="flex justify-between">
                      <span>{label(p.kind)}{p.team_id ? `: ${teams.find((t) => t.id === p.team_id)?.name ?? ""}` : ""}</span>
                      <span>{p.amount_cents != null ? `$${(p.amount_cents / 100).toFixed(2)}` : ""} · {p.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function label(kind: string) {
  return { basic: "Basic season", advanced: "Advanced upgrade", pro_team: "Pro team", pro_all: "Pro for all teams" }[kind] ?? kind;
}
