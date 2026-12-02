// Cambios en los locales: lo que deja el cliente tiene que volver al stock.
//
// En un cambio, los chicos hacen una orden del PDV con lo que se lleva el cliente (eso ya baja el stock)
// y anotan lo que dejó en la nota: "local/cambio/g orden 52057 dejo camisa habano en L". Acá se traen esas
// órdenes de Tiendanube, el vendedor identifica la prenda que dejó, y sale la lista para cargar en Ecomm-App.
// Lo que se llevó no se toca nunca. Depósito México no entra.

import { localOf, tiendanube, isConnected } from "./tiendanube";
import type { LocalId } from "./locales";

const API = process.env.TIENDANUBE_API_URL?.trim() || "https://api.tiendanube.com/v1";
const UA = "Wayfarer CRM (https://wayfarer-crm.vercel.app)";

/** Desde cuándo se toman los cambios (Misael, 2/12/2026: "a partir de hoy"). Nunca se mira antes de esto. */
export const SCAN_FROM = "2026-12-02T00:00:00-03:00";
/** Cada pasada revisa como mucho estos días de pedidos (así ninguna llamada tarda demasiado). */
const WINDOW_DAYS = 10;
/** Se vuelve a mirar desde unos días antes, por si la nota de cambio se agregó después de crear la orden. */
const OVERLAP_DAYS = 3;
const DAY = 86_400_000;

/** Locations de Tiendanube de cada local, por si la nota no dice el local. */
const LOCATION_OF: Record<string, LocalId> = {
  "01JWH9M6DQFPTYQP5JYA9HKXEE": "palermo",
  "01JWGS0JDV9CA9897W1A8KK9S4": "guemes",
};

export type TnExchangeOrder = {
  id: number;
  number?: number | null;
  created_at?: string | null;
  owner_note?: string | null;
  status?: string | null;
  storefront?: string | null;
  products?: { name?: string | null; sku?: string | null; quantity?: number | string | null }[] | null;
  fulfillments?: { assigned_location?: { location_id?: string | null } | null }[] | null;
};

export type ExchangeRow = {
  order_id: number;
  number: number | null;
  ordered_at: string;
  local: LocalId;
  note: string;
  took: { name: string; sku: string | null; qty: number }[];
};

/** Si el pedido es un cambio de un local: la fila para guardar. Si no, null. */
export function exchangeOf(o: TnExchangeOrder): ExchangeRow | null {
  const note = (o.owner_note ?? "").trim();
  if (o.status === "cancelled" || !/cambi/i.test(note) || !o.created_at) return null;
  const local =
    localOf(note)?.local ??
    (o.fulfillments ?? []).map((f) => LOCATION_OF[f?.assigned_location?.location_id ?? ""]).find(Boolean) ??
    null;
  if (!local) return null;
  return {
    order_id: o.id,
    number: o.number ?? null,
    ordered_at: o.created_at,
    local,
    note: note.slice(0, 1000),
    took: (o.products ?? []).map((p) => ({ name: (p.name ?? "").trim(), sku: p.sku || null, qty: Number(p.quantity) || 1 })),
  };
}

/** El tramo de pedidos a revisar en esta pasada, según hasta dónde se revisó antes. */
export function nextWindow(scannedTo: string | null, now = Date.now()): { from: number; to: number; done: boolean } {
  const start = Date.parse(SCAN_FROM);
  const from = scannedTo ? Math.max(start, Date.parse(scannedTo) - OVERLAP_DAYS * DAY) : start;
  const to = Math.min(from + WINDOW_DAYS * DAY, now);
  return { from, to, done: to >= now };
}

/** Los cambios de los locales entre esas fechas (por fecha de creación). */
export async function fetchExchanges(from: number, to: number): Promise<{ ok: true; rows: ExchangeRow[] } | { ok: false; error: string }> {
  if (!isConnected()) return { ok: false, error: "La tienda no está conectada" };
  const rows: ExchangeRow[] = [];
  try {
    for (let page = 1; page <= 30; page++) {
      const url = new URL(`${API}/${tiendanube.storeId}/orders`);
      url.search = new URLSearchParams({
        created_at_min: new Date(from).toISOString(),
        created_at_max: new Date(to).toISOString(),
        status: "any",
        per_page: "200",
        page: String(page),
        fields: "id,number,created_at,owner_note,status,storefront,products,fulfillments",
      }).toString();
      const res = await fetch(url, { headers: { Authentication: `bearer ${tiendanube.token}`, "User-Agent": UA }, cache: "no-store" });
      if (res.status === 404) break; // no hay más páginas
      if (res.status === 401 || res.status === 403) return { ok: false, error: "Tiendanube rechazó el token" };
      if (!res.ok) return { ok: false, error: `Tiendanube respondió ${res.status}` };
      const list = (await res.json()) as TnExchangeOrder[];
      for (const o of list) {
        const r = exchangeOf(o);
        if (r) rows.push(r);
      }
      if (list.length < 200) break;
    }
  } catch {
    return { ok: false, error: "No se pudo conectar con Tiendanube" };
  }
  return { ok: true, rows };
}

// ── Buscador de productos (para elegir lo que dejó) ──

export type ProductHit = { product_id: number; product: string; variants: { variant_id: number; variant: string; sku: string | null }[] };

const textOf = (x: unknown) => (typeof x === "string" ? x : x && typeof x === "object" ? (Object.values(x as Record<string, string>)[0] ?? "") : "");

type TnProduct = { id: number; name?: unknown; variants?: { id: number; sku?: string | null; values?: unknown[] }[] };

async function searchOnce(q: string): Promise<TnProduct[]> {
  const url = new URL(`${API}/${tiendanube.storeId}/products`);
  url.search = new URLSearchParams({ q, per_page: "10", fields: "id,name,variants" }).toString();
  const res = await fetch(url, { headers: { Authentication: `bearer ${tiendanube.token}`, "User-Agent": UA }, next: { revalidate: 600 } });
  if (!res.ok) return [];
  return (await res.json()) as TnProduct[];
}

/**
 * Busca en Tiendanube. Tiendanube exige que estén todas las palabras, y las notas usan nombres a ojo
 * ("honey blanco" cuando el color se llama Crudo): si la frase no trae nada, se busca palabra por palabra
 * y va primero lo de la palabra más específica (la que trae menos productos).
 */
export async function searchProducts(q: string, search: (q: string) => Promise<TnProduct[]> = searchOnce): Promise<ProductHit[]> {
  q = q.trim();
  if (q.length < 2 || (search === searchOnce && !isConnected())) return [];
  let found = await search(q);
  if (!found.length) {
    const words = [...new Set(q.toLowerCase().split(/\s+/).filter((w) => w.length >= 3))].slice(0, 4);
    const lists = (await Promise.all(words.map((w) => search(w)))).filter((l) => l.length).sort((a, b) => a.length - b.length);
    const seen = new Set<number>();
    found = lists.flat().filter((p) => !seen.has(p.id) && !!seen.add(p.id));
  }
  return found.slice(0, 10).map((p) => ({
    product_id: p.id,
    product: textOf(p.name),
    variants: (p.variants ?? []).map((v) => ({ variant_id: v.id, variant: (v.values ?? []).map(textOf).join(" / ") || "Único", sku: v.sku || null })),
  }));
}

// ── Excel para Ecomm-App ──

export type PendingItem = { product: string; variant: string; sku: string | null; qty: number; number: number | null; ordered_at: string };

/** CSV con punto y coma y BOM: así lo abre bien el Excel en castellano. */
export function itemsCsv(localLabel: string, items: PendingItem[]): string {
  const cell = (v: unknown) => {
    const s = String(v ?? "");
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [["Punto de venta", "Producto", "Talle", "SKU", "Cantidad", "Orden de cambio", "Fecha"]];
  for (const i of items) rows.push([localLabel, i.product, i.variant, i.sku ?? "", String(i.qty), i.number ? String(i.number) : "", i.ordered_at.slice(0, 10)]);
  return "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}
