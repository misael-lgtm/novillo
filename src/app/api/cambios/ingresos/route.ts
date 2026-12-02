// Excel (CSV) con lo que falta cargar en Ecomm-App de un local. Lo baja el botón de /locales/cambios.
import { itemsCsv, type PendingItem } from "@/lib/cambios";
import { LOCALES } from "@/lib/locales";
import { requireMember } from "@/lib/session";

export async function GET(req: Request) {
  const { supabase } = await requireMember();
  const local = LOCALES.find((l) => l.id === new URL(req.url).searchParams.get("local"));
  if (!local) return new Response("Local desconocido", { status: 400 });
  const { data, error } = await supabase
    .from("local_exchange_items")
    .select("product, variant, sku, qty, local_exchanges(number, ordered_at)")
    .eq("local", local.id)
    .is("loaded_at", null)
    .is("voided_at", null)
    .order("product")
    .order("variant");
  if (error) return new Response("No se pudo leer la lista", { status: 500 });
  type Row = { product: string; variant: string; sku: string | null; qty: number; local_exchanges: { number: number | null; ordered_at: string } | null };
  const items: PendingItem[] = ((data ?? []) as unknown as Row[]).map((r) => ({
    product: r.product,
    variant: r.variant,
    sku: r.sku,
    qty: r.qty,
    number: r.local_exchanges?.number ?? null,
    ordered_at: r.local_exchanges?.ordered_at ?? "",
  }));
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  return new Response(itemsCsv(local.label, items), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="ingresos-ecomm-app-${local.id}-${day}.csv"`,
      "cache-control": "no-store",
    },
  });
}
