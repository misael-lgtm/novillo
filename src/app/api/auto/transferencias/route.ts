// Reloj de la base (cada 5 min): ventas del mes para los objetivos, mensajes de transferencias y de carritos. Lo llama la base con su clave.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AUTO_CART, AUTO_TRANSFER } from "@/lib/config";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { monthStart } from "@/lib/goals";
import { abandonedCarts, cartMessage, pendingTransferOrders, storeSalesForMonth } from "@/lib/tiendanube";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const key = params.get("key") ?? "";
  // "ventas" = solo guardar las ventas del mes (cada minuto); "mensajes" = solo los mensajes automáticos (cada 5 min).
  const parte = params.get("parte");
  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data: valid } = await db.rpc("auto_check_key", { p_key: key });
  if (!valid) return Response.json({ error: "clave inválida" }, { status: 401 });

  // Una vez: subir la foto del QR de +Pagos al depósito de fotos (la base lo permite solo para ese archivo).
  if (params.get("subir_qr") === "1") {
    const file = AUTO_TRANSFER.mediaConvenir.split("/").pop()!;
    const img = await fetch(new URL(`/auto/${file}`, req.url), { cache: "no-store" });
    if (!img.ok) return Response.json({ error: `no se pudo leer la foto (${img.status})` }, { status: 502 });
    const { error } = await db.storage
      .from("wa-media")
      .upload(AUTO_TRANSFER.mediaConvenir, await img.arrayBuffer(), { contentType: file.endsWith(".png") ? "image/png" : "image/jpeg", upsert: false });
    return Response.json({ subido: !error, error: error?.message ?? null });
  }

  // De paso, guardar las ventas del mes frescas para el objetivo (el CRM las lee de la base).
  if (parte !== "mensajes" && parte !== "convenir") {
    const month = monthStart();
    // Liviano: casi siempre se leen solo los pedidos que cambiaron desde la última vez (con unos minutos de margen)
    // y se mezclan con lo guardado. Una vez por hora (o si hace mucho que no se guardaba) se relee el mes entero.
    const { data: last } = await db.rpc("store_snapshot_updated_at", { p_key: key, p_month: month });
    const lastMs = last ? Date.parse(last as string) : NaN;
    const minute = new Date().getUTCMinutes();
    const full = params.get("todo") === "1" || !Number.isFinite(lastMs) || Date.now() - lastMs > 30 * 60_000 || minute < 5;
    const sales = await storeSalesForMonth(month, { fresh: true, updatedSince: full ? undefined : lastMs - 5 * 60_000 });
    if (sales?.ok) {
      const { seen = [], ...data } = sales;
      if (full) await db.rpc("save_store_snapshot", { p_key: key, p_month: month, p_data: data });
      else await db.rpc("merge_store_snapshot", { p_key: key, p_month: month, p_seen: seen, p_data: data });
    }
    // Cada minuto, además, el mensaje a los carritos nuevos (así sale apenas entra el carrito).
    if (parte === "ventas") {
      const carritos = await queueCarts(db, key);
      return Response.json({ ventas: sales?.ok ? "ok" : "sin datos", carritos }, { headers: { "cache-control": "no-store" } });
    }
  }

  const now = Date.now();
  // "convenir" (cada minuto): solo los pedidos con la promo Nación, a los 3 minutos. El resto espera su tiempo.
  const onlyConvenir = parte === "convenir";
  const res = await pendingTransferOrders(now - AUTO_TRANSFER.untilMinutes * 60_000, now - AUTO_TRANSFER.afterMinutesConvenir * 60_000);
  if (!res) return Response.json({ error: "la tienda no está conectada" });
  if (!res.ok) return Response.json({ error: res.error }, { status: 502 });
  const transferUntil = now - AUTO_TRANSFER.afterMinutes * 60_000;
  const orders = res.orders.filter((o) =>
    o.kind === "convenir" ? true : !onlyConvenir && Date.parse(o.createdAt) <= transferUntil,
  );

  const queued: number[] = [];
  const skipped: { order: number | null; reason: string }[] = [];
  for (const o of orders) {
    if (!o.phone) {
      skipped.push({ order: o.number, reason: "sin celular" });
      continue;
    }
    const body: string = o.kind === "convenir" ? AUTO_TRANSFER.bodyConvenir : AUTO_TRANSFER.body;
    if (!body) {
      skipped.push({ order: o.number, reason: "a convenir: falta el mensaje" });
      continue;
    }
    const { data, error } =
      o.kind === "convenir"
        ? await db.rpc("auto_queue_convenir", {
            p_key: key,
            p_order_id: o.id,
            p_order_number: o.number,
            p_line: AUTO_TRANSFER.lineConvenir,
            p_phone: o.phone,
            p_body: body,
            p_media_path: AUTO_TRANSFER.mediaConvenir,
          })
        : await db.rpc("auto_queue_transfer", {
            p_key: key,
            p_order_id: o.id,
            p_order_number: o.number,
            p_line: AUTO_TRANSFER.line,
            p_phone: o.phone,
            p_body: body,
          });
    if (error) skipped.push({ order: o.number, reason: error.message });
    else if (data) queued.push(o.number ?? o.id);
  }
  const carritos = onlyConvenir ? [] : await queueCarts(db, key);

  return Response.json(
    { pendientes: orders.length, mandados: queued, salteados: skipped, carritos },
    { headers: { "cache-control": "no-store" } },
  );
}

/** Carritos abandonados: el mismo mensaje que /carrito, desde el Teléfono Carritos (una sola vez por persona). */
async function queueCarts(db: SupabaseClient, key: string): Promise<number[] | string> {
  const now = Date.now();
  const carts = await abandonedCarts(1);
  if (!carts?.ok) return carts?.error ?? "sin tienda";
  const queued: number[] = [];
  for (const c of carts.carts) {
    const t = Date.parse(c.createdAt);
    if (!c.phone || !Number.isFinite(t) || t > now - AUTO_CART.afterMinutes * 60_000 || t < now - AUTO_CART.untilMinutes * 60_000) continue;
    const { data } = await db.rpc("auto_queue_cart", { p_key: key, p_cart_id: c.id, p_line: AUTO_CART.line, p_phone: c.phone, p_body: cartMessage() });
    if (data) queued.push(c.id);
  }
  return queued;
}
