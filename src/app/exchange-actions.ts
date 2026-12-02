"use server";

// Cambios en los locales: traer las órdenes de cambio de Tiendanube, identificar lo que dejó el cliente,
// cerrar, reabrir y marcar lo cargado en Ecomm-App. Ver src/lib/cambios.ts.

import { revalidatePath } from "next/cache";
import { fetchExchanges, nextWindow, searchProducts, type ProductHit } from "@/lib/cambios";
import { LOCALES, type LocalId } from "@/lib/locales";
import { requireMember } from "@/lib/session";
import type { ActionResult } from "@/lib/types";

const PATH = "/locales/cambios";
const isLocal = (x: unknown): x is LocalId => LOCALES.some((l) => l.id === x);
/** El mensaje de la base cuando una regla rechaza algo (los raise exception de la migración 0033). */
const dbMessage = (e: { code?: string; message?: string } | null, fallback: string) => (e?.code === "P0001" && e.message ? e.message : fallback);

/**
 * Una pasada: revisa el próximo tramo de pedidos de Tiendanube y guarda los cambios nuevos.
 * La pantalla la llama hasta que done = true (la primera vez son varias, desde octubre; después, una).
 */
export async function syncExchanges(): Promise<ActionResult<{ done: boolean; added: number }>> {
  const { supabase } = await requireMember();
  const { data: st } = await supabase.from("local_exchange_sync").select("scanned_to").eq("id", 1).maybeSingle();
  const w = nextWindow(st?.scanned_to ?? null);
  const res = await fetchExchanges(w.from, w.to);
  if (!res.ok) return { ok: false, error: res.error };
  let added = 0;
  if (res.rows.length) {
    // Si ya estaba no se toca: puede estar identificada o cerrada.
    const { data, error } = await supabase.from("local_exchanges").upsert(res.rows, { onConflict: "order_id", ignoreDuplicates: true }).select("order_id");
    if (error) return { ok: false, error: "No se pudieron guardar los cambios." };
    added = data?.length ?? 0;
  }
  const { error } = await supabase
    .from("local_exchange_sync")
    .upsert({ id: 1, scanned_to: new Date(w.to).toISOString(), updated_at: new Date().toISOString() }, { onConflict: "id" });
  if (error) return { ok: false, error: "No se pudo guardar hasta dónde se revisó." };
  if (added) revalidatePath(PATH);
  return { ok: true, data: { done: w.done, added } };
}

export async function searchExchangeProducts(q: string): Promise<ProductHit[]> {
  await requireMember();
  return searchProducts(String(q ?? "").slice(0, 80));
}

export type LeftItem = { product_id: number | null; variant_id: number; product: string; variant: string; sku: string | null; qty: number };

/** Lo que dejó el cliente pasa a la lista de ingresos para Ecomm-App del local de la orden. */
export async function identifyExchange(orderId: number, items: LeftItem[]): Promise<ActionResult> {
  const { supabase } = await requireMember();
  if (!Array.isArray(items) || !items.length) return { ok: false, error: "Elegí al menos una prenda que dejó el cliente." };
  const clean = items.slice(0, 20).map((i) => ({
    product_id: Number.isFinite(Number(i.product_id)) ? Number(i.product_id) : null,
    variant_id: Number(i.variant_id),
    product: String(i.product ?? "").slice(0, 200),
    variant: String(i.variant ?? "").slice(0, 100),
    sku: i.sku ? String(i.sku).slice(0, 100) : null,
    qty: Math.round(Number(i.qty)),
  }));
  if (clean.some((i) => !Number.isFinite(i.variant_id) || !(i.qty >= 1 && i.qty <= 20))) return { ok: false, error: "Revisá las prendas: la cantidad va de 1 a 20." };
  const { error } = await supabase.rpc("identify_local_exchange", { p_order_id: orderId, p_items: clean });
  if (error) return { ok: false, error: dbMessage(error, "No se pudo guardar.") };
  revalidatePath(PATH);
  return { ok: true, message: "Listo: pasó a Ingresos para Ecomm-App." };
}

/** Saca la orden de la lista sin sumar stock (no era un cambio, la prenda no vuelve a la venta…). */
export async function closeExchange(orderId: number, reason: string): Promise<ActionResult> {
  const { supabase, me } = await requireMember();
  const why = String(reason ?? "").trim().slice(0, 300);
  if (why.length < 3) return { ok: false, error: "Contá por qué se cierra sin sumar stock." };
  const { data, error } = await supabase
    .from("local_exchanges")
    .update({ status: "cerrado", close_reason: why, resolved_by: me.email, resolved_at: new Date().toISOString() })
    .eq("order_id", orderId)
    .eq("status", "pendiente")
    .select("order_id");
  if (error) return { ok: false, error: "No se pudo cerrar." };
  if (!data?.length) return { ok: false, error: "Esa orden ya se resolvió." };
  revalidatePath(PATH);
  return { ok: true, message: "Orden cerrada." };
}

export async function reopenExchange(orderId: number): Promise<ActionResult> {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("reopen_local_exchange", { p_order_id: orderId });
  if (error) return { ok: false, error: dbMessage(error, "No se pudo reabrir.") };
  revalidatePath(PATH);
  return { ok: true, message: "Volvió a Por identificar." };
}

/** Lo ya cargado en Ecomm-App: esas filas, o todo lo pendiente del local. */
export async function markLoaded(local: LocalId, ids: number[] | null): Promise<ActionResult<{ count: number }>> {
  const { supabase, me } = await requireMember();
  if (!isLocal(local)) return { ok: false, error: "Local desconocido." };
  let q = supabase
    .from("local_exchange_items")
    .update({ loaded_by: me.email, loaded_at: new Date().toISOString() })
    .eq("local", local)
    .is("loaded_at", null)
    .is("voided_at", null);
  if (ids?.length) q = q.in("id", ids.map(Number).filter(Number.isFinite));
  const { data, error } = await q.select("id");
  if (error) return { ok: false, error: "No se pudo marcar." };
  revalidatePath(PATH);
  return { ok: true, data: { count: data?.length ?? 0 } };
}
