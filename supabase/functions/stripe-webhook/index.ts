// Receives events from Stripe. When a Checkout payment completes, it turns on
// the plan that was bought. Stripe signs every event; events with a wrong
// signature are rejected. (verify_jwt is off for this function in config.toml,
// because Stripe can't send a Supabase sign-in.)
import Stripe from "npm:stripe@17";
import { adminClient } from "../_shared/common.ts";
import { applyPaidSession, stripeClient } from "../_shared/purchases.ts";

const cryptoProvider = Stripe.createSubtleCryptoProvider();

Deno.serve(async (req) => {
  const stripe = stripeClient();
  const signature = req.headers.get("Stripe-Signature") ?? "";
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "", undefined, cryptoProvider);
  } catch (e) {
    console.error("Bad signature:", (e as Error).message);
    return new Response("Bad signature", { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status === "paid") await applyPaidSession(adminClient(), session);
    }
    return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("Webhook error:", (e as Error).message);
    // A 500 makes Stripe retry later.
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500 });
  }
});
