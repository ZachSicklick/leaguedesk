// Shared helpers for LeagueDesk's Edge Functions.
import { createClient, type SupabaseClient, type User } from "jsr:@supabase/supabase-js@2";

// Supabase gives every Edge Function its project's keys as JSON objects in
// SUPABASE_PUBLISHABLE_KEYS and SUPABASE_SECRET_KEYS, e.g. {"default": "sb_secret_..."}.
function getKey(variable: string): string {
  let keys: Record<string, string> = {};
  try {
    keys = JSON.parse(Deno.env.get(variable) ?? "{}");
  } catch {
    // reported below
  }
  const key = keys["default"] ?? Object.values(keys)[0];
  if (!key) throw new Error(`No Supabase key found in ${variable}.`);
  return key;
}

export const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";

/** A client with the secret key: bypasses Row Level Security. Server-side only. */
export function adminClient(): SupabaseClient {
  return createClient(SUPABASE_URL, getKey("SUPABASE_SECRET_KEYS"), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

/** The signed-in user who called the function, from the Authorization header. */
export async function requireUser(req: Request, admin: SupabaseClient): Promise<User> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new Error("Please sign in again.");
  return data.user;
}

/** Wraps a handler with CORS and error handling. */
export function serve(handler: (req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    try {
      return await handler(req);
    } catch (e) {
      const message = (e as { message?: string })?.message ?? String(e);
      console.error(message);
      return json({ error: message }, 400);
    }
  });
}
