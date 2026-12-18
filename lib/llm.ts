import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.LLM_API_KEY!,
  baseURL: process.env.LLM_BASE_URL!,
  timeout: 8000,     // corta llamadas colgadas
  maxRetries: 0,     // los reintentos los controlamos abajo
});

type Msg = { role: "user" | "assistant"; content: string };

async function call(model: string, system: string, history: Msg[]) {
  const effort = process.env.LLM_REASONING_EFFORT; // "low", "minimal" o vacío
  const r = await client.chat.completions.create({
    model,
    temperature: 0.2,
    response_format: { type: "json_object" },
    ...(effort ? { reasoning_effort: effort as any } : {}),
    messages: [{ role: "system", content: system }, ...history],
  });
  return r.choices[0].message.content ?? "{}";
}

export async function askLLM(system: string, history: Msg[]) {
  // 1er intento, reintento del mismo modelo, y respaldo
  const attempts = [
    process.env.LLM_MODEL,
    process.env.LLM_MODEL,
    process.env.LLM_FALLBACK_MODEL,
  ].filter(Boolean) as string[];

  let lastErr: unknown;
  for (const model of attempts) {
    try {
      return await call(model, system, history);
    } catch (e: any) {
      lastErr = e;
      console.error(`LLM error [${model}]`, e?.status, String(e?.message).slice(0, 200));
      await new Promise((r) => setTimeout(r, 700));
    }
  }
  throw lastErr;
}