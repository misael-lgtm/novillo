"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { closeExchange, identifyExchange, markLoaded, reopenExchange, searchExchangeProducts, syncExchanges, type LeftItem } from "@/app/exchange-actions";
import type { ProductHit } from "@/lib/cambios";
import { LOCALES, type LocalId } from "@/lib/locales";

export type ItemView = {
  id: number;
  orderId: number;
  number: number | null;
  product: string;
  variant: string;
  sku: string | null;
  qty: number;
  loadedAt: string | null;
  loadedBy: string | null;
};
export type ExchangeView = {
  orderId: number;
  number: number | null;
  orderedAt: string;
  note: string;
  took: { name: string; sku: string | null; qty: number }[];
  status: "pendiente" | "identificado" | "cerrado";
  closeReason: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  left: ItemView[];
};

const LABEL = Object.fromEntries(LOCALES.map((l) => [l.id, l.label])) as Record<LocalId, string>;
const STORE_KEY = "cambios_local";
/** Si se revisó Tiendanube hace menos que esto, al abrir no se vuelve a mirar (el botón "Buscar nuevas" sí). */
const FRESH_MS = 5 * 60_000;

const when = (iso: string | null, withTime = false) =>
  iso
    ? new Date(iso).toLocaleString("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        day: "2-digit",
        month: "2-digit",
        ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
      })
    : "";
const tookText = (e: ExchangeView) => e.took.map((t) => (t.qty > 1 ? `${t.qty}× ` : "") + t.name).join(" · ");

function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (m: string) => {
    setMsg(m);
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => setMsg(null), 2600);
  };
  const node = msg ? (
    <div role="status" className="fixed inset-x-0 bottom-24 z-50 mx-auto w-fit rounded-full bg-stone-900 px-4 py-2.5 text-sm text-white shadow-lg md:bottom-8">
      {msg}
    </div>
  ) : null;
  return { show, node };
}

export function LocalExchanges({
  local,
  scannedTo,
  pending,
  items,
  history,
}: {
  local: LocalId | null;
  scannedTo: string | null;
  pending: ExchangeView[];
  items: ItemView[];
  history: ExchangeView[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<"pend" | "ing" | "hist">("pend");
  const [syncing, setSyncing] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastScan, setLastScan] = useState(scannedTo);

  // Sin local elegido: el último que usó esta persona en este celu/compu.
  useEffect(() => {
    if (local) {
      try {
        localStorage.setItem(STORE_KEY, local);
      } catch {}
      return;
    }
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORE_KEY);
    } catch {}
    if (saved && LOCALES.some((l) => l.id === saved)) router.replace(`/locales/cambios?local=${saved}`);
  }, [local, router]);

  // Buscar cambios nuevos en Tiendanube, de a tramos hasta ponerse al día.
  async function sync(force: boolean) {
    if (syncing) return;
    if (!force && lastScan && Date.now() - Date.parse(lastScan) < FRESH_MS) return;
    setSyncError(null);
    setSyncing(lastScan ? "Buscando cambios nuevos en Tiendanube…" : "Trayendo los cambios desde octubre (la primera vez tarda un poco)…");
    let added = 0;
    try {
      for (let i = 0; i < 15; i++) {
        const r = await syncExchanges();
        if (!r.ok) {
          setSyncError(r.error);
          break;
        }
        added += r.data?.added ?? 0;
        if (r.data?.done) break;
      }
    } catch {
      setSyncError("No se pudo conectar. Probá de nuevo en un rato.");
    }
    setLastScan(new Date().toISOString());
    setSyncing(null);
    if (added) router.refresh();
    if (force) toast.show(added ? `${added} ${added === 1 ? "cambio nuevo" : "cambios nuevos"}` : "No hay cambios nuevos");
  }
  useEffect(() => {
    if (local) sync(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local]);

  const pendingCount = pending.length;
  const itemsCount = items.reduce((s, i) => s + i.qty, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Local">
          {LOCALES.map((l) => (
            <Link
              key={l.id}
              href={`/locales/cambios?local=${l.id}`}
              className={`rounded-lg border px-5 py-2.5 text-center text-sm font-semibold ${local === l.id ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white"}`}
            >
              {l.label}
            </Link>
          ))}
        </div>
        {local && (
          <div className="ml-auto flex items-center gap-2 text-xs text-stone-500">
            {syncing ? <span>⏳ {syncing}</span> : lastScan ? <span>Revisado el {when(lastScan, true)}</span> : null}
            <button className="btn-secondary px-3 py-1.5 text-xs" onClick={() => sync(true)} disabled={!!syncing}>
              Buscar nuevas
            </button>
          </div>
        )}
      </div>
      {syncError && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">⚠️ {syncError}</p>}

      {!local ? (
        <p className="card p-6 text-center text-stone-500">Elegí el local: Palermo o Güemes.</p>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto" role="tablist">
            {(
              [
                ["pend", "Por identificar", pendingCount],
                ["ing", "Ingresos para Ecomm-App", itemsCount],
                ["hist", "Historial", null],
              ] as const
            ).map(([id, label, n]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${tab === id ? "border-stone-300 bg-stone-200" : "border-stone-300 bg-white"}`}
              >
                {label}
                {n !== null && <span className="rounded-full border border-stone-300 bg-white px-2 text-xs">{n}</span>}
              </button>
            ))}
          </div>
          {tab === "pend" && <Pending local={local} rows={pending} toast={toast.show} />}
          {tab === "ing" && <Items local={local} rows={items} toast={toast.show} />}
          {tab === "hist" && <History rows={history} toast={toast.show} />}
        </>
      )}
      {toast.node}
    </div>
  );
}

// ── Por identificar ──

function Pending({ local, rows, toast }: { local: LocalId; rows: ExchangeView[]; toast: (m: string) => void }) {
  const router = useRouter();
  const [sel, setSel] = useState<number | null>(null);
  const [closing, setClosing] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const current = rows.find((r) => r.orderId === sel) ?? null;

  function close(orderId: number) {
    start(async () => {
      const r = await closeExchange(orderId, reason);
      if (!r.ok) return toast(r.error);
      toast("Orden cerrada");
      setClosing(null);
      setReason("");
      if (sel === orderId) setSel(null);
      router.refresh();
    });
  }

  if (!rows.length) return <p className="card p-6 text-center text-stone-500">No hay cambios por identificar en {LABEL[local]}. 🎉</p>;

  return (
    <div className={`grid gap-5 ${current ? "lg:grid-cols-[minmax(0,1fr)_400px]" : ""}`}>
      <div className={current ? "hidden lg:block" : ""}>
        <p className="mb-2 text-xs text-stone-500">Tocá una orden para elegir qué dejó el cliente. Lo que se llevó ya lo descontó la orden.</p>
        <ul className="card divide-y divide-stone-200 overflow-hidden">
          {rows.map((r) => (
            <li key={r.orderId} className={`flex flex-wrap items-start gap-3 p-3 sm:flex-nowrap ${sel === r.orderId ? "bg-stone-100 shadow-[inset_3px_0_0_var(--color-stone-900)]" : ""}`}>
              <button className="min-w-0 flex-1 text-left" onClick={() => setSel(r.orderId)} aria-label={`Identificar la orden ${r.number ?? ""}`}>
                <div className="flex items-baseline gap-2">
                  <b>#{r.number}</b>
                  <span className="text-xs text-stone-500">{when(r.orderedAt)}</span>
                </div>
                <p className="mt-0.5 text-sm italic text-stone-700">“{r.note}”</p>
                <p className="mt-0.5 text-xs text-stone-500">Se llevó: {tookText(r)}</p>
              </button>
              <div className="flex shrink-0 items-center gap-2">
                {closing === r.orderId ? (
                  <form
                    className="flex flex-wrap items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      close(r.orderId);
                    }}
                  >
                    <input
                      className="input w-56 py-1.5 text-sm"
                      autoFocus
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="¿Por qué se cierra sin sumar stock?"
                      aria-label="Motivo"
                    />
                    <button className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700" disabled={pending}>
                      Cerrar
                    </button>
                    <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setClosing(null)}>
                      No
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="hidden rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs text-amber-700 xl:inline">Falta identificar</span>
                    <button className="btn-secondary whitespace-nowrap px-3 py-1.5 text-xs" onClick={() => (setClosing(r.orderId), setReason(""))}>
                      ✕ Cerrar
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
      {current && <Identify key={current.orderId} local={local} ex={current} onBack={() => setSel(null)} toast={toast} />}
    </div>
  );
}

function Identify({ local, ex, onBack, toast }: { local: LocalId; ex: ExchangeView; onBack: () => void; toast: (m: string) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ProductHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [left, setLeft] = useState<LeftItem[]>([]);
  const [saving, start] = useTransition();
  const last = useRef("");

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setHits(null);
      return;
    }
    const t = setTimeout(async () => {
      last.current = term;
      setSearching(true);
      const r = await searchExchangeProducts(term).catch(() => []);
      if (last.current === term) {
        setHits(r);
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  function add(p: ProductHit, v: ProductHit["variants"][number]) {
    setLeft((cur) => {
      const i = cur.findIndex((x) => x.variant_id === v.variant_id);
      if (i >= 0) return cur.map((x, j) => (j === i ? { ...x, qty: Math.min(20, x.qty + 1) } : x));
      return [...cur, { product_id: p.product_id, variant_id: v.variant_id, product: p.product, variant: v.variant, sku: v.sku, qty: 1 }];
    });
    setQ("");
    setHits(null);
  }
  function bump(i: number, d: number) {
    setLeft((cur) => cur.flatMap((x, j) => (j !== i ? [x] : x.qty + d <= 0 ? [] : [{ ...x, qty: Math.min(20, x.qty + d) }])));
  }
  function confirm() {
    start(async () => {
      const r = await identifyExchange(ex.orderId, left);
      if (!r.ok) return toast(r.error);
      toast("Listo: pasó a Ingresos para Ecomm-App");
      onBack();
      router.refresh();
    });
  }

  return (
    <aside className="card h-fit space-y-3 p-4 lg:sticky lg:top-20">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">Orden #{ex.number}</h2>
        <button className="btn-secondary px-3 py-1.5 text-xs" onClick={onBack}>
          Volver
        </button>
      </div>
      <p className="-mt-2 text-xs text-stone-500">
        {LABEL[local]} · {when(ex.orderedAt, true)}
      </p>
      <p className="rounded-lg bg-stone-100 px-3 py-2 text-sm italic text-stone-700">“{ex.note}”</p>
      <p className="text-xs text-stone-500">Se llevó: {tookText(ex)} (ya lo descontó la orden)</p>

      <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-stone-500">¿Qué dejó el cliente?</p>
      <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto o SKU" autoComplete="off" aria-label="Buscar producto" />
      {searching && <p className="text-xs text-stone-500">Buscando…</p>}
      {hits && !searching && !hits.length && <p className="text-xs text-stone-500">Sin resultados. Probá con otra palabra o el SKU.</p>}
      {hits?.map((p) => (
        <div key={p.product_id} className="rounded-xl border border-stone-200 p-3">
          <p className="mb-2 text-sm font-semibold">{p.product}</p>
          <div className="flex flex-wrap gap-1.5">
            {p.variants.map((v) => (
              <button key={v.variant_id} className="min-w-11 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-100" onClick={() => add(p, v)}>
                {v.variant}
              </button>
            ))}
          </div>
        </div>
      ))}

      {left.map((i, idx) => (
        <div key={i.variant_id} className="flex items-center gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3">
          <b className="text-emerald-700">+{i.qty}</b>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              {i.product} · {i.variant}
            </p>
            <p className="text-xs text-stone-500">entra al stock de {LABEL[local]}</p>
          </div>
          <button className="h-8 w-8 rounded-lg border border-stone-300 bg-white" onClick={() => bump(idx, -1)} aria-label="Uno menos">
            −
          </button>
          <button className="h-8 w-8 rounded-lg border border-stone-300 bg-white" onClick={() => bump(idx, 1)} aria-label="Uno más">
            +
          </button>
        </div>
      ))}

      <button className="btn-primary w-full py-3" disabled={!left.length || saving} onClick={confirm}>
        {saving ? "Guardando…" : "Confirmar"}
      </button>
    </aside>
  );
}

// ── Ingresos para Ecomm-App ──

function Items({ local, rows, toast }: { local: LocalId; rows: ItemView[]; toast: (m: string) => void }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, start] = useTransition();
  const total = rows.reduce((s, i) => s + i.qty, 0);

  function mark(ids: number[] | null) {
    start(async () => {
      const r = await markLoaded(local, ids);
      if (!r.ok) return toast(r.error);
      const n = r.data?.count ?? 0;
      toast(n === 1 ? "Cerrado" : `${n} cerrados`);
      setAsking(false);
      router.refresh();
    });
  }

  if (!rows.length) return <p className="card p-6 text-center text-stone-500">Nada pendiente de cargar en Ecomm-App para {LABEL[local]}.</p>;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        <p className="mb-2 text-xs text-stone-500">
          Lo que hay que ingresar en Ecomm-App, en el punto de venta <b>{LABEL[local]}</b>. Cuando lo cargues, cerralo.
        </p>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
                <th className="px-3 py-2.5">Producto</th>
                <th className="px-3 py-2.5">Talle</th>
                <th className="hidden px-3 py-2.5 md:table-cell">SKU</th>
                <th className="px-3 py-2.5">Orden</th>
                <th className="px-3 py-2.5 text-right">Ingresa</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {rows.map((i) => (
                <tr key={i.id}>
                  <td className="px-3 py-2.5">{i.product}</td>
                  <td className="px-3 py-2.5">{i.variant}</td>
                  <td className="hidden px-3 py-2.5 font-mono text-xs text-stone-500 md:table-cell">{i.sku}</td>
                  <td className="px-3 py-2.5 text-xs text-stone-500">#{i.number}</td>
                  <td className="px-3 py-2.5 text-right font-bold tabular-nums text-emerald-700">+{i.qty}</td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      className="whitespace-nowrap rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700"
                      disabled={busy}
                      onClick={() => mark([i.id])}
                    >
                      ✓ Cargado, cerrar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <aside className="card h-fit space-y-3 p-4">
        <p className="text-2xl font-bold">
          {total} {total === 1 ? "prenda" : "prendas"}
        </p>
        <p className="-mt-2 text-xs uppercase tracking-wide text-stone-500">pendientes de cargar en {LABEL[local]}</p>
        <a className="btn-secondary block w-full text-center" href={`/api/cambios/ingresos?local=${local}`}>
          Descargar Excel para Ecomm-App
        </a>
        {asking ? (
          <div className="space-y-2">
            <p className="text-sm">¿Cargaste las {total} en Ecomm-App?</p>
            <div className="flex gap-2">
              <button className="flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-semibold text-emerald-700" disabled={busy} onClick={() => mark(null)}>
                Sí, cerrar todo
              </button>
              <button className="btn-secondary flex-1" onClick={() => setAsking(false)}>
                No
              </button>
            </div>
          </div>
        ) : (
          <button className="btn-primary w-full" onClick={() => setAsking(true)}>
            Ya cargué todo en Ecomm-App
          </button>
        )}
        <p className="text-xs text-stone-500">Con la API Pública de Ecomm-App, este paso se va a hacer solo.</p>
      </aside>
    </div>
  );
}

// ── Historial ──

function History({ rows, toast }: { rows: ExchangeView[]; toast: (m: string) => void }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  if (!rows.length) return <p className="card p-6 text-center text-stone-500">Todavía no se resolvió ningún cambio.</p>;

  function reopen(orderId: number) {
    start(async () => {
      const r = await reopenExchange(orderId);
      if (!r.ok) return toast(r.error);
      toast("Volvió a Por identificar");
      router.refresh();
    });
  }

  return (
    <ul className="card divide-y divide-stone-200 overflow-hidden">
      {rows.map((r) => {
        const loaded = r.left.some((i) => i.loadedAt);
        const allLoaded = r.left.length > 0 && r.left.every((i) => i.loadedAt);
        return (
          <li key={r.orderId} className="flex flex-wrap items-start gap-3 p-3 sm:flex-nowrap">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <b>#{r.number}</b>
                <span className="text-xs text-stone-500">
                  {when(r.orderedAt)} · {r.resolvedBy}
                </span>
                {r.status === "cerrado" ? (
                  <span className="rounded-full border border-stone-300 px-2.5 py-0.5 text-xs text-stone-600">Cerrada</span>
                ) : allLoaded ? (
                  <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs text-emerald-700">En Ecomm-App</span>
                ) : (
                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs text-amber-700">Falta cargar</span>
                )}
              </div>
              {r.status === "cerrado" ? (
                <p className="mt-0.5 text-sm text-stone-600">No suma stock: {r.closeReason}</p>
              ) : (
                <ul className="mt-0.5 text-sm">
                  {r.left.map((i) => (
                    <li key={i.id}>
                      <b className="text-emerald-700">+{i.qty}</b> {i.product} · {i.variant}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-0.5 text-xs italic text-stone-500">“{r.note}”</p>
            </div>
            {!loaded && (
              <button className="btn-secondary shrink-0 px-3 py-1.5 text-xs" disabled={busy} onClick={() => reopen(r.orderId)}>
                Reabrir
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
