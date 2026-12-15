// What each plan costs, and what happens when it is paid for.
// Used by create-checkout (to start and confirm payments) and stripe-webhook.
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import Stripe from "npm:stripe@17";

export type Kind = "basic" | "advanced" | "pro_team" | "pro_all";

export const PRICES_CENTS = {
  basic: 7900,
  advanced: 14900,
  pro_team: 3900,
  proAllDiscount: 0.75, // 25% off when the league buys Pro for every team
};

export function stripeClient(): Stripe {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set (npx supabase secrets set STRIPE_SECRET_KEY=...).");
  if (!key.startsWith("sk_test_") && !key.startsWith("rk_test_")) {
    throw new Error("LeagueDesk only runs Stripe in test mode. Use a test key (sk_test_...).");
  }
  return new Stripe(key, { apiVersion: "2024-06-20", httpClient: Stripe.createFetchHttpClient() });
}

/**
 * Applies a paid Checkout Session: marks the purchase paid and turns on the
 * plan. Safe to call twice (the webhook and the return page both call it).
 */
export async function applyPaidSession(admin: SupabaseClient, session: Stripe.Checkout.Session): Promise<void> {
  if (session.payment_status !== "paid") throw new Error("This payment is not complete.");
  const kind = session.metadata?.kind as Kind | undefined;
  const leagueId = session.metadata?.league_id;
  const teamId = session.metadata?.team_id || null;
  if (!kind || !leagueId) throw new Error("This payment is missing its LeagueDesk details.");

  const { error: pErr } = await admin
    .from("purchases")
    .upsert(
      {
        stripe_session_id: session.id, league_id: leagueId, team_id: teamId, kind,
        amount_cents: session.amount_total, status: "paid", user_id: session.metadata?.user_id || null,
      },
      { onConflict: "stripe_session_id" }
    );
  if (pErr) throw pErr;

  let res;
  if (kind === "advanced") res = await admin.from("leagues").update({ tier: "advanced" }).eq("id", leagueId);
  else if (kind === "basic") res = await admin.from("leagues").update({ basic_paid: true }).eq("id", leagueId);
  else if (kind === "pro_team") res = await admin.from("teams").update({ is_pro: true }).eq("id", teamId).eq("league_id", leagueId);
  else if (kind === "pro_all") res = await admin.from("teams").update({ is_pro: true }).eq("league_id", leagueId);
  if (res?.error) throw res.error;
}
