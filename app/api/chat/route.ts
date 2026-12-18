import { NextResponse } from "next/server";
import { sb } from "@/lib/supabase";
import { askLLM } from "@/lib/llm";
import { cleanFields, REQUIRED } from "@/lib/fields";
import { buildSystemPrompt } from "@/lib/prompt";
import { buildQuote } from "@/lib/quote";
import { after } from "next/server";
import { sendConfirmation } from "@/lib/email";

export const maxDuration = 30;
const MAX_MSGS = 40;

export async function POST(req: Request) {
  try {
    return await handle(req);
  } catch (e) {
    console.error("chat error:", e);
    return NextResponse.json(
      { error: "server_error", reply: "Tuve un inconveniente técnico. Intenta nuevamente en unos segundos." },
      { status: 500 }
    );
  }
}

async function handle(req: Request) {

  const t0 = Date.now();

  let body: any;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const { sessionId, message, isTest } = body;


  const text = String(message ?? "").trim().slice(0, 1000);
  if (!text) return NextResponse.json({ error: "empty" }, { status: 400 });

  // 1) Sesión
  let session: any = null;
  if (sessionId) {
    const r = await sb.from("sessions").select("*").eq("id", sessionId).maybeSingle();
    if (r.error) throw new Error("Supabase select sessions: " + r.error.message);
    session = r.data;
  }
  if (!session) {
    const r = await sb.from("sessions")
      .insert({ is_test: !!isTest, first_user_msg_at: new Date(t0).toISOString() })
      .select().single();
    if (r.error) throw new Error("Supabase insert sessions: " + r.error.message);
    session = r.data;
  }

  // 2) Límite anti-abuso
  const { count } = await sb.from("messages")
    .select("*", { count: "exact", head: true }).eq("session_id", session.id);
  if ((count ?? 0) >= MAX_MSGS) {
    return NextResponse.json({
      sessionId: session.id, status: session.status,
      reply: "Llegamos al límite de esta conversación. Un asesor te escribirá al correo indicado.",
    });
  }

  // 3) Historial y catálogo
  await sb.from("messages").insert({ session_id: session.id, role: "user", content: text });
  const { data: hist } = await sb.from("messages")
    .select("role,content").eq("session_id", session.id).order("id").limit(MAX_MSGS);
  const { data: products } = await sb.from("catalog_products")
    .select("id,name,description,unit,unit_price,catalog_lines(name)").eq("active", true);

  // 4) LLM
  let out: any;
  try {
    out = JSON.parse(await askLLM(buildSystemPrompt(products ?? [], session), (hist ?? []) as any));
  } catch {
    out = { reply: "Disculpa, tuve un inconveniente técnico. Un asesor te contactará.",
            needs_human: true, human_reason: "error_modelo" };
  }

  // 5) Validación y lógica de negocio (servidor)
  const fields = cleanFields(out.fields);
  const merged: any = { ...session, ...fields };
  const update: any = { ...fields, last_activity_at: new Date().toISOString() };
  let reply = String(out.reply ?? "").slice(0, 1500);
  let status = session.status;
  let quoteText: string | null = null;

  const nombreProd = String(merged.producto_interes ?? "").toLowerCase();
  const product = (products ?? []).find((p: any) => p.name.toLowerCase() === nombreProd);
  const general = /asesor[ií]a general/i.test(nombreProd);
  const complete = REQUIRED.every((k) => merged[k]);

  const escalate = (reason: string, msg?: string) => {
    update.escalated = true; update.escalation_reason = reason; status = "escalada";
    if (msg) reply = msg;
  };

  if (out.needs_human) {
    escalate(String(out.human_reason || "solicitud_agente").slice(0, 120));
  } else if (complete && !session.quote_issued_at && !session.escalated) {
    update.data_complete_at = session.data_complete_at ?? new Date(t0).toISOString();
    if (general) {
      escalate("asesoria_general",
        "Gracias. Registré tus datos y un asesor te contactará por correo para orientarte.");
    } else if (!product) {
      escalate("producto_fuera_de_catalogo",
        "Ese producto no figura en mi catálogo. Registré tu solicitud y un asesor te contactará.");
    } else {
      const q = buildQuote(product, Number(merged.cantidad) || 1);
      reply = `${reply}\n\n${q.text}`.trim();
      update.quote_total = q.total;
      update.quote_issued_at = new Date().toISOString();
      status = "cotizada";
    }
  }
  update.status = status;

  // 6) Registro (timestamps de servidor)
  const now = new Date();
  if (!session.first_agent_resp_at) update.first_agent_resp_at = now.toISOString();
  await sb.from("messages").insert({
    session_id: session.id, role: "assistant", content: reply, latency_ms: now.getTime() - t0,
  });
  await sb.from("sessions").update(update).eq("id", session.id);

  // Correo de confirmación: se envía DESPUÉS de responder, sin afectar los tiempos medidos
  if ((update.quote_issued_at || update.escalated) && !session.email_sent_at && merged.correo) {
  after(async () => {
    try {
      await sendConfirmation(merged, quoteText);
      await sb.from("sessions")
        .update({ email_sent_at: new Date().toISOString(), email_error: null })
        .eq("id", session.id);
    } catch (e: any) {
      console.error("email error:", e);
      await sb.from("sessions")
        .update({ email_error: String(e?.message ?? e).slice(0, 300) })
        .eq("id", session.id);
    }
  });
}

  return NextResponse.json({ sessionId: session.id, reply, status });
}
