import { z } from "zod";

export const TIPOS = ["municipalidad", "estudio_arquitectura", "empresa", "distribuidor"] as const;
export const REQUIRED = ["nombre", "entidad", "tipo_cliente", "correo", "linea_interes", "producto_interes"] as const;

const schemas = {
  nombre: z.string().trim().min(2).max(120),
  cargo: z.string().trim().max(80),
  entidad: z.string().trim().min(2).max(160),
  tipo_cliente: z.enum(TIPOS),
  correo: z.string().trim().email().max(160),
  telefono: z.string().trim().max(30),
  ciudad: z.string().trim().max(80),
  linea_interes: z.string().trim().max(120),
  producto_interes: z.string().trim().max(160),
  mensaje: z.string().trim().max(600),
  cantidad: z.coerce.number().int().min(1).max(100000),
};
type Key = keyof typeof schemas;

// Acepta solo campos válidos; descarta lo demás.
export function cleanFields(raw: any = {}) {
  const out: Record<string, string | number> = {};
  for (const k of Object.keys(schemas) as Key[]) {
    const v = raw?.[k];
    if (v === null || v === undefined || v === "") continue;
    const p = schemas[k].safeParse(v);
    if (p.success) out[k] = p.data as string | number;
  }
  return out;
}