// Calls the OpenAI API and returns JSON that matches a schema
// (OpenAI "structured outputs"), so the reply can be checked by code.
import OpenAI from "npm:openai@4";

export const TEXT_MODEL = Deno.env.get("OPENAI_MODEL") ?? "gpt-4o-mini";
export const VISION_MODEL = Deno.env.get("OPENAI_VISION_MODEL") ?? "gpt-4o";

export async function jsonCompletion<T>(opts: {
  model: string;
  system: string;
  user: OpenAI.Chat.Completions.ChatCompletionContentPart[] | string;
  schemaName: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
}): Promise<T> {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("OPENAI_API_KEY is not set (npx supabase secrets set OPENAI_API_KEY=...).");
  const openai = new OpenAI({ apiKey: key });
  const completion = await openai.chat.completions.create({
    model: opts.model,
    temperature: 0,
    max_tokens: opts.maxTokens ?? 2000,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
    response_format: { type: "json_schema", json_schema: { name: opts.schemaName, strict: true, schema: opts.schema } },
  });
  const choice = completion.choices[0];
  if (choice.message.refusal) throw new Error(`The AI declined: ${choice.message.refusal}`);
  if (choice.finish_reason === "length") throw new Error("The AI's answer was cut off. Try again.");
  return JSON.parse(choice.message.content ?? "{}") as T;
}
