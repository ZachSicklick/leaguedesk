"use client";
import { useState } from "react";
import { CreditCard } from "lucide-react";
import { callFunction } from "@/lib/supabase/client";
import { Button } from "./ui";

/**
 * Opens Stripe Checkout (test mode) for one of the plans:
 *   basic: a cloned season's Basic plan ($79)
 *   advanced: upgrade a league ($149)
 *   pro_team: Pro for one team ($39)
 *   pro_all: Pro for every team in the league (discounted)
 */
export default function CheckoutButton({
  kind, leagueId, teamId, label, returnPath,
}: {
  kind: "basic" | "advanced" | "pro_team" | "pro_all";
  leagueId: string;
  teamId?: string;
  label: string;
  returnPath: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      const { url } = await callFunction<{ url: string }>("create-checkout", { kind, league_id: leagueId, team_id: teamId, return_path: returnPath });
      window.location.href = url;
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <div className="space-y-1">
      <Button onClick={go} disabled={busy} variant="brand">
        <CreditCard className="h-4 w-4" /> {busy ? "Opening checkout…" : label}
      </Button>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <p className="text-xs text-slate-500">Test mode: use card 4242 4242 4242 4242, any future date, any CVC.</p>
    </div>
  );
}
