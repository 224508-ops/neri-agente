import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)
  );

export async function sendConfirmation(s: any, quoteText: string | null) {
  const testTo = process.env.EMAIL_TEST_TO;
  const to = testTo || s.correo;
  const site = process.env.SITE_URL || "https://www.neri.biz";
  const from = process.env.EMAIL_FROM || "Neri <onboarding@resend.dev>";

  const filas: [string, unknown][] = [
    ["Nombre", s.nombre],
    ["Entidad", s.entidad],
    ["Tipo de cliente", String(s.tipo_cliente ?? "").replace(/_/g, " ")],
    ["Línea de interés", s.linea_interes],
    ["Producto", s.producto_interes],
    ["Cantidad", s.cantidad],
  ];
  const resumen = filas
    .filter(([, v]) => v)
    .map(([k, v]) =>
      `<tr><td style="padding:4px 14px 4px 0;color:#666">${k}</td><td><b>${esc(v)}</b></td></tr>`)
    .join("");

  const cuerpo = quoteText
    ? `<p>Esta es tu proforma referencial:</p>
       <pre style="background:#f5f5f5;padding:12px;border-radius:8px;white-space:pre-wrap;font-family:inherit">${esc(quoteText)}</pre>`
    : `<p>Un asesor de Neri revisará tu solicitud y te contactará a este correo.</p>`;

  const aviso = testTo
    ? `<p style="background:#fff3cd;padding:8px 12px;border-radius:6px;font-size:12px">
         Correo de prueba. Destinatario real: ${esc(s.correo)}</p>`
    : "";

  const html = `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#222">
    ${aviso}
    <h2 style="margin-bottom:4px">¡Gracias por escribirnos, ${esc(s.nombre)}!</h2>
    <p>Recibimos tu solicitud y ya quedó registrada.</p>
    <table style="font-size:14px">${resumen}</table>
    ${cuerpo}
    <hr style="border:none;border-top:1px solid #ddd;margin:20px 0">
    <h3 style="margin-bottom:6px">Sigamos conectados</h3>
    <p>Conoce nuestras líneas de productos y proyectos, y escríbenos cuando lo necesites:
       basta con responder este correo.</p>
    <p><a href="${esc(site)}"
          style="background:#111;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">
       Visitar neri.biz</a></p>
    <p style="font-size:12px;color:#888">Recibes este mensaje porque enviaste una solicitud
       en nuestro sitio web.</p>
  </div>`;

  const { error } = await resend.emails.send({
    from,
    to,
    subject: `${testTo ? "[PRUEBA] " : ""}Recibimos tu solicitud – Neri`,
    html,
    replyTo: process.env.EMAIL_REPLY_TO || undefined,
  });
  if (error) throw new Error(error.message);
}