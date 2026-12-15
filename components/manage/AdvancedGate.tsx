"use client";
import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import type { League } from "@/lib/types";
import CheckoutButton from "../CheckoutButton";

/** Shows its children on Advanced leagues, and an upgrade offer on Basic ones. */
export default function AdvancedGate({ league, feature, children }: { league: League; feature: string; children: ReactNode }) {
  if (league.tier === "advanced") return <>{children}</>;
  return (
    <div className="rounded-xl border border-dashed border-purple-300 bg-purple-50/50 p-5">
      <p className="flex items-center gap-2 font-semibold text-purple-900"><Lock className="h-4 w-4" /> {feature} is part of Advanced</p>
      <p className="mt-1 mb-3 text-sm text-slate-600">
        Advanced adds the commissioner tools: schedule builder with conflict warnings, AI score-sheet reader, spreadsheet import,
        stat error checker, weather, polls, league messaging and automatic playoff seeding.
      </p>
      <CheckoutButton kind="advanced" leagueId={league.id} label="Upgrade to Advanced: $149 / season" returnPath={`/manage/${league.slug}?tab=overview`} />
    </div>
  );
}
