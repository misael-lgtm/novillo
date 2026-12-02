import { describe, expect, it } from "vitest";
import { exchangeOf, itemsCsv, nextWindow, searchProducts, SCAN_FROM, type TnExchangeOrder } from "./cambios";

const GUEMES = "01JWGS0JDV9CA9897W1A8KK9S4";
const PALERMO = "01JWH9M6DQFPTYQP5JYA9HKXEE";
const MEXICO = "01GQ7Y8ZGZD81DV2DY50RZFY5C";

const order = (owner_note: string, extra: Partial<TnExchangeOrder> = {}): TnExchangeOrder => ({
  id: 1,
  number: 52854,
  created_at: "2026-11-30T15:00:00+0000",
  owner_note,
  status: "open",
  storefront: "pos",
  products: [{ name: "Remera Identity Negro (M)", sku: "ID-M", quantity: 1 }],
  fulfillments: [{ assigned_location: { location_id: GUEMES } }],
  ...extra,
});

describe("exchangeOf: qué pedidos son cambios de un local", () => {
  it("notas reales de los chicos", () => {
    expect(exchangeOf(order("local/cambio/g deja identity L blanca"))?.local).toBe("guemes");
    expect(exchangeOf(order("Local/Styven/Cambio/p #50819 deja Traje de baño One Negro talle L"))?.local).toBe("palermo");
    expect(exchangeOf(order("cambio/local/p 51659 deja tale L"))?.local).toBe("palermo");
    expect(exchangeOf(order("local/bruno/cambio/guemes orden 52503 dejo palmefarer en L"))?.local).toBe("guemes");
  });

  it("si la nota no dice el local, lo saca de dónde se retiró", () => {
    expect(exchangeOf(order("cambio deja buzo M", { fulfillments: [{ assigned_location: { location_id: PALERMO } }] }))?.local).toBe("palermo");
  });

  it("no son cambios de un local", () => {
    expect(exchangeOf(order("local/fabricio/guemes/point mp"))).toBeNull(); // venta común
    expect(exchangeOf(order("local/cambio/g deja algo", { status: "cancelled" }))).toBeNull();
    expect(exchangeOf(order("Cambio Direccion: Córdoba", { storefront: "mobile", fulfillments: [{ assigned_location: { location_id: MEXICO } }] }))).toBeNull();
  });

  it("guarda lo que se llevó", () => {
    const r = exchangeOf(order("local/cambio/g deja identity L blanca"))!;
    expect(r.took).toEqual([{ name: "Remera Identity Negro (M)", sku: "ID-M", qty: 1 }]);
    expect(r.number).toBe(52854);
  });
});

describe("nextWindow: de a tramos, sin que ninguna llamada tarde demasiado", () => {
  it("la primera vez arranca el 2/12, de a 10 días", () => {
    const w = nextWindow(null, Date.parse("2026-12-30T18:00:00Z"));
    expect(new Date(w.from).toISOString()).toBe("2026-12-02T03:00:00.000Z");
    expect(w.to - w.from).toBe(10 * 86_400_000);
    expect(w.done).toBe(false);
  });
  it("después retoma 3 días antes de donde quedó y termina en ahora", () => {
    const later = Date.parse("2026-12-20T18:00:00Z");
    const w = nextWindow("2026-12-15T18:00:00Z", later);
    expect(new Date(w.from).toISOString()).toBe("2026-12-12T18:00:00.000Z");
    expect(w.to).toBe(later);
    expect(w.done).toBe(true);
  });
  it("nunca mira antes del 2/12, aunque retome 3 días antes", () => {
    const w = nextWindow("2026-12-02T15:00:00Z", Date.parse("2026-12-02T18:00:00Z"));
    expect(w.from).toBe(Date.parse(SCAN_FROM));
  });
});

describe("searchProducts", () => {
  const catalog = [
    { id: 1, name: { es: "Remera Identity Blanco" }, variants: [{ id: 11, sku: "ID-L", values: [{ es: "L" }] }] },
    { id: 2, name: { es: "Remera Honey Crudo" }, variants: [{ id: 21, sku: "HO-S", values: [{ es: "S" }] }] },
    { id: 3, name: { es: "Buzo Canterbury Blanco" }, variants: [{ id: 31, sku: null, values: [] }] },
  ];
  // Como Tiendanube: tienen que estar todas las palabras.
  const fake = async (q: string) => catalog.filter((p) => q.toLowerCase().split(/\s+/).every((w) => p.name.es.toLowerCase().includes(w)));

  it("busca la frase entera", async () => {
    const r = await searchProducts("identity blanco", fake);
    expect(r.map((p) => p.product)).toEqual(["Remera Identity Blanco"]);
    expect(r[0].variants).toEqual([{ variant_id: 11, variant: "L", sku: "ID-L" }]);
  });

  it("tolera los nombres a ojo de las notas: la palabra más específica primero", async () => {
    const r = await searchProducts("honey blanco", fake);
    expect(r[0].product).toBe("Remera Honey Crudo");
    expect(new Set(r.map((p) => p.product_id)).size).toBe(r.length);
  });

  it("sin variantes con nombre: Único", async () => {
    expect((await searchProducts("canterbury", fake))[0].variants[0].variant).toBe("Único");
  });
});

describe("itemsCsv", () => {
  it("abre bien en Excel en castellano", () => {
    const csv = itemsCsv("Güemes", [{ product: 'Remera "Identity"; Blanco', variant: "L", sku: "ID-L", qty: 1, number: 52854, ordered_at: "2026-11-30T15:00:00+0000" }]);
    expect(csv.startsWith("﻿Punto de venta;Producto;Talle;SKU;Cantidad;Orden de cambio;Fecha\r\n")).toBe(true);
    expect(csv).toContain('Güemes;"Remera ""Identity""; Blanco";L;ID-L;1;52854;2026-11-30');
  });
});
