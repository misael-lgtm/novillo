import Link from "next/link";
import { LocalExchanges, type ExchangeView, type ItemView } from "@/components/LocalExchanges";
import { LOCALES, type LocalId } from "@/lib/locales";
import { getTeam, memberName, requireMember } from "@/lib/session";

export const metadata = { title: "Cambios" };
export const maxDuration = 60;

type ExchangeRow = {
  order_id: number;
  number: number | null;
  ordered_at: string;
  local: LocalId;
  note: string;
  took: { name: string; sku: string | null; qty: number }[];
  status: "pendiente" | "identificado" | "cerrado";
  close_reason: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  local_exchange_items?: ItemRow[];
};
type ItemRow = {
  id: number;
  order_id: number;
  product: string;
  variant: string;
  sku: string | null;
  qty: number;
  loaded_at: string | null;
  loaded_by: string | null;
  voided_at: string | null;
  local_exchanges?: { number: number | null; ordered_at: string } | null;
};

/** Cambios de los locales: lo que dejan los clientes, para que vuelva al stock (vía Ecomm-App). */
export default async function CambiosPage({ searchParams }: { searchParams: Promise<{ local?: string }> }) {
  const { supabase } = await requireMember();
  const { local: q } = await searchParams;
  const local = (LOCALES.find((l) => l.id === q)?.id ?? null) as LocalId | null;
  const cols = "order_id, number, ordered_at, local, note, took, status, close_reason, resolved_by, resolved_at";

  const [team, sync, pending, items, history] = await Promise.all([
    getTeam(),
    supabase.from("local_exchange_sync").select("scanned_to, updated_at").eq("id", 1).maybeSingle(),
    local
      ? supabase.from("local_exchanges").select(cols).eq("local", local).eq("status", "pendiente").order("ordered_at", { ascending: false }).limit(300).returns<ExchangeRow[]>()
      : null,
    local
      ? supabase
          .from("local_exchange_items")
          .select("id, order_id, product, variant, sku, qty, loaded_at, loaded_by, voided_at, local_exchanges(number, ordered_at)")
          .eq("local", local)
          .is("loaded_at", null)
          .is("voided_at", null)
          .order("product")
          .order("variant")
          .returns<ItemRow[]>()
      : null,
    local
      ? supabase
          .from("local_exchanges")
          .select(`${cols}, local_exchange_items(id, order_id, product, variant, sku, qty, loaded_at, loaded_by, voided_at)`)
          .eq("local", local)
          .neq("status", "pendiente")
          .order("resolved_at", { ascending: false })
          .limit(100)
          .returns<ExchangeRow[]>()
      : null,
  ]);

  const toView = (r: ExchangeRow): ExchangeView => ({
    orderId: r.order_id,
    number: r.number,
    orderedAt: r.ordered_at,
    note: r.note,
    took: r.took ?? [],
    status: r.status,
    closeReason: r.close_reason,
    resolvedBy: r.resolved_by ? memberName(team, r.resolved_by) : null,
    resolvedAt: r.resolved_at,
    left: (r.local_exchange_items ?? []).filter((i) => !i.voided_at).map((i) => toItem(i)),
  });
  const toItem = (i: ItemRow, ex?: { number: number | null; ordered_at: string } | null): ItemView => ({
    id: i.id,
    orderId: i.order_id,
    number: ex?.number ?? null,
    product: i.product,
    variant: i.variant,
    sku: i.sku,
    qty: i.qty,
    loadedAt: i.loaded_at,
    loadedBy: i.loaded_by ? memberName(team, i.loaded_by) : null,
  });

  const error = pending?.error || items?.error || history?.error;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <p className="text-sm">
            <Link href="/locales" className="text-stone-500 underline">
              🏬 Locales
            </Link>
          </p>
          <h1 className="text-2xl font-bold">🔄 Cambios</h1>
          <p className="text-sm text-stone-500">
            Lo que dejan los clientes en los locales, para que vuelva al stock. Salen de las órdenes del PDV con <b>“cambio”</b> en la nota.
          </p>
        </div>
      </div>
      {error ? (
        <p className="card p-4 text-sm">⚠️ No se pudo leer la lista de cambios. Si recién se publicó, puede faltar actualizar la base.</p>
      ) : (
        <LocalExchanges
          local={local}
          scannedTo={sync.data?.scanned_to ?? null}
          pending={(pending?.data ?? []).map(toView)}
          items={(items?.data ?? []).map((i) => toItem(i, i.local_exchanges))}
          history={(history?.data ?? []).map(toView)}
        />
      )}
    </div>
  );
}
