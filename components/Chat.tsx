"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

type Msg = { role: "user" | "assistant"; content: string };
const HELLO: Msg = {
  role: "assistant",
  content:
    "¡Hola! Soy el asistente virtual de Neri. Cuéntame qué necesitas y preparo tu solicitud o cotización. " +
    "Al continuar aceptas el uso de tus datos para responder tu consulta.",
};

function renderLinkifiedText(text: string, isUser: boolean): ReactNode {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  return parts.map((part, i) => {
    if (!part.startsWith("http://") && !part.startsWith("https://")) {
      return <span key={i}>{part}</span>;
    }

    // Separa signos de puntuación finales que no suelen formar parte del URL
    const match = part.match(/^(.*?)([.,;:!?)]*)$/);
    const rawUrl = match?.[1] ?? part;
    const trailing = match?.[2] ?? "";

    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return <span key={i}>{part}</span>;
      }
      return (
        <span key={i}>
          <a
            href={parsed.toString()}
            target="_blank"
            rel="noopener noreferrer"
            className={
              "underline break-all " +
              (isUser ? "text-sky-200 hover:text-white" : "text-blue-700 hover:text-blue-900")
            }
          >
            {parsed.toString()}
          </a>
          {trailing}
        </span>
      );
    } catch {
      return <span key={i}>{part}</span>;
    }
  });
}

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
        {msgs.map((m, i) => {
          const isUser = m.role === "user";
          return (
            <div key={i} className={isUser ? "text-right" : ""}>
              <span
                className={
                  "inline-block max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-left " +
                  (isUser ? "bg-neutral-900 text-white" : "bg-neutral-100")
                }
              >
                {renderLinkifiedText(m.content, isUser)}
              </span>
            </div>
          );
        })}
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