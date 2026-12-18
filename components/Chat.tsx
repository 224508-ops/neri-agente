"use client";
import { useEffect, useRef, useState } from "react";

type Msg = { role: "user" | "assistant"; content: string };
const HELLO: Msg = {
  role: "assistant",
  content:
    "¡Hola! Soy el asistente virtual de Neri. Cuéntame qué necesitas y preparo tu solicitud o cotización. " +
    "Al continuar aceptas el uso de tus datos para responder tu consulta.",
};

export default function Chat() {
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const sid = useRef<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { sid.current = sessionStorage.getItem("sid"); }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput(""); setBusy(true);
    setMsgs((m) => [...m, { role: "user", content: text }]);
    try {
      const isTest = new URLSearchParams(location.search).get("test") === "1";
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sid.current, message: text, isTest }),
      });
      const d = await r.json();
      if (d.sessionId) { sid.current = d.sessionId; sessionStorage.setItem("sid", d.sessionId); }
      setMsgs((m) => [...m, { role: "assistant", content: d.reply ?? "Error, intenta de nuevo." }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Sin conexión. Intenta nuevamente." }]);
    } finally { setBusy(false); }
  }

  return (
    <div className="flex h-screen flex-col bg-white text-sm text-neutral-900">
      <header className="bg-neutral-900 p-3 font-semibold text-white">Asistente Neri</header>
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : ""}>
            <span className={"inline-block max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-left " +
              (m.role === "user" ? "bg-neutral-900 text-white" : "bg-neutral-100")}>
              {m.content}
            </span>
          </div>
        ))}
        {busy && <div className="text-neutral-400">Escribiendo…</div>}
        <div ref={end} />
      </div>
      <div className="flex gap-2 border-t p-2">
        <input className="flex-1 rounded border px-3 py-2" value={input} disabled={busy}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Escribe tu mensaje…" />
        <button className="rounded bg-neutral-900 px-4 text-white disabled:opacity-50"
          onClick={send} disabled={busy}>Enviar</button>
      </div>
    </div>
  );
}