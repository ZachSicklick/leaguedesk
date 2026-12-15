"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { callFunction } from "@/lib/supabase/client";
import { Notice } from "./ui";

/**
 * After Stripe Checkout sends the user back (?checkout=success&session_id=…),
 * ask the server to confirm the payment with Stripe. The Stripe webhook does
 * the same thing; this makes the upgrade show up at once, and also works on a
 * computer where the webhook can't reach the app.
 */
export default function CheckoutReturn() {
  const params = useSearchParams();
  const router = useRouter();
  const status = params.get("checkout");
  const sessionId = params.get("session_id");
  const [msg, setMsg] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(
    status === "cancelled" ? { tone: "info", text: "Checkout cancelled. You were not charged." } : null
  );

  useEffect(() => {
    if (status !== "success" || !sessionId) return;
    setMsg({ tone: "info", text: "Confirming your payment…" });
    callFunction("create-checkout", { action: "confirm", session_id: sessionId })
      .then(() => {
        setMsg({ tone: "success", text: "Payment received (test mode). Your plan is active." });
        router.replace(window.location.pathname);
        router.refresh();
      })
      .catch((e) => setMsg({ tone: "error", text: e.message }));
  }, [status, sessionId, router]);

  return msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null;
}
