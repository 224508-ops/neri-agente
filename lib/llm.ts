import OpenAI from "openai";
const client = new OpenAI({
  apiKey: process.env.LLM_API_KEY!,
  baseURL: process.env.LLM_BASE_URL!,
});

export async function askLLM(
  system: string,
  history: { role: "user" | "assistant"; content: string }[]
) {
  const r = await client.chat.completions.create({
    model: process.env.LLM_MODEL!,
    temperature: 0.2,
    reasoning_effort: "low",
    response_format: { type: "json_object" },
    messages: [{ role: "system", content: system }, ...history],
  });
  return r.choices[0].message.content ?? "{}";
}