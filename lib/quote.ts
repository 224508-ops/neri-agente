export function buildQuote(product: any, cantidad: number) {
  const qty = cantidad || 1;
  const head = `PROFORMA REFERENCIAL\nProducto: ${product.name}\nCantidad: ${qty} ${product.unit ?? "unidad"}(es)`;
  if (product.unit_price == null) {
    return {
      text: `${head}\nPrecio: por confirmar por un asesor.\nValidez: 7 días.`,
      total: null as number | null,
    };
  }
  const sub = Number(product.unit_price) * qty;
  const igv = sub * 0.18;
  const total = sub + igv;
  const f = (n: number) => `S/ ${n.toFixed(2)}`;
  return {
    text:
      `${head}\nPrecio unitario: ${f(Number(product.unit_price))}\n` +
      `Subtotal: ${f(sub)}\nIGV (18%): ${f(igv)}\nTotal: ${f(total)}\n` +
      `Validez: 7 días. Sujeto a confirmación de stock y entrega.`,
    total,
  };
}