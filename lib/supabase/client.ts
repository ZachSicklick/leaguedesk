"use client";
// Supabase client for code that runs in the browser (client components).
// Row Level Security decides what each signed-in user can read and change.

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function supabaseBrowser(): SupabaseClient {
  if (!client) {
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );
  }
  return client;
}

/** URL of an Edge Function, e.g. functionUrl("read-scoresheet"). */
export function functionUrl(name: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/${name}`;
}

/** Calls an Edge Function as the signed-in user and returns its JSON reply. */
export async function callFunction<T = any>(name: string, body: unknown): Promise<T> {
  const supabase = supabaseBrowser();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in again.");
  const res = await fetch(functionUrl(name), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({ error: `The server answered ${res.status}` }));
  if (!res.ok || json.error) throw new Error(json.error ?? `The server answered ${res.status}`);
  return json as T;
}
