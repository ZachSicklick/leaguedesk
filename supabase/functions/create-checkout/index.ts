// Starts a Stripe Checkout payment (test mode) for a LeagueDesk plan, or
// confirms one when the user comes back from Stripe.
//
// Start:   { kind, league_id, team_id?, return_path }  →  { url }
// Confirm: { action: "confirm", session_id }            →  { ok: true }
import { adminClient, json, requireUser, serve } from "../_shared/common.ts";
import { applyPaidSession, type Kind, PRICES_CENTS, stripeClient } from "../_shared/purchases.ts";

serve(async (req) => {
  const admin = adminClient();
  const user = await requireUser(req, admin);
  const body = await req.json();
  const stripe = stripeClient();

  if (body.action === "confirm") {
    const session = await stripe.checkout.sessions.retrieve(String(body.session_id));
    if (session.metadata?.user_id !== user.id) throw new Error("This payment belongs to another account.");
    await applyPaidSession(admin, session);
    return json({ ok: true });
  }

  const kind = body.kind as Kind;
  if (!["basic", "advanced", "pro_team", "pro_all"].includes(kind)) throw new Error("Unknown plan.");

  const { data: league } = await admin.from("leagues").select("*").eq("id", body.league_id).maybeSingle();
  if (!league) throw new Error("League not found.");
  const isOwner = league.owner_id === user.id;

  let amount = 0;
  let name = "";
  let teamId: string | null = null;

  if (kind === "advanced") {
    if (!isOwner) throw new Error("Only the commissioner can upgrade the league.");
    if (league.tier === "advanced") throw new Error("This league already has Advanced.");
    amount = PRICES_CENTS.advanced;
    name = `LeagueDesk Advanced: ${league.name} (${league.season_name})`;
  } else if (kind === "basic") {
    if (!isOwner) throw new Error("Only the commissioner can pay for the league.");
    if (!league.cloned_from || league.basic_paid) throw new Error("Basic is already covered for this season.");
    amount = PRICES_CENTS.basic;
    name = `LeagueDesk Basic: ${league.name} (${league.season_name})`;
  } else if (kind === "pro_team") {
    const { data: team } = await admin.from("teams").select("*").eq("id", body.team_id).eq("league_id", league.id).maybeSingle();
    if (!team) throw new Error("Team not found.");
    if (!isOwner && team.coach_user_id !== user.id) throw new Error("Only the team's coach or the commissioner can buy Pro.");
    if (team.is_pro) throw new Error("This team already has Pro.");
    amount = PRICES_CENTS.pro_team;
    name = `LeagueDesk Pro: ${team.name} (${league.season_name})`;
    teamId = team.id;
  } else {
    if (!isOwner) throw new Error("Only the commissioner can buy Pro for every team.");
    const { count } = await admin.from("teams").select("id", { count: "exact", head: true }).eq("league_id", league.id);
    if (!count) throw new Error("Add teams first.");
    amount = Math.round(count * PRICES_CENTS.pro_team * PRICES_CENTS.proAllDiscount);
    name = `LeagueDesk Pro for all ${count} teams: ${league.name} (${league.season_name})`;
  }

  // Send the user back to the page they came from (a path on this site only).
  const origin = req.headers.get("origin") ?? "http://localhost:3000";
  const path = typeof body.return_path === "string" && body.return_path.startsWith("/") && !body.return_path.startsWith("//") ? body.return_path : "/dashboard";
  const sep = path.includes("?") ? "&" : "?";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: user.email,
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: amount, product_data: { name } } }],
    metadata: { kind, league_id: league.id, team_id: teamId ?? "", user_id: user.id },
    success_url: `${origin}${path}${sep}checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${path}${sep}checkout=cancelled`,
  });

  await admin.from("purchases").insert({
    league_id: league.id, team_id: teamId, kind, stripe_session_id: session.id, amount_cents: amount, status: "pending", user_id: user.id,
  });

  return json({ url: session.url });
});
