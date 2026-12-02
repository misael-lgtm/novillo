// Armar el objetivo del mes (solo admin): inflación, dólar, fechas especiales, cambio de estación, pauta, gastos fijos,
// ticket promedio, producto estrella y composición de la venta con el stock real. Sugiere el objetivo por canal.
import Link from "next/link";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { monthLabel, monthStart, TEAM_SCOPE } from "@/lib/goals";
import { addMonths, CANALES, channelOf, composicion, fechasDelMes, fetchIndicadores, inflacion, blueByMonth, sugerir, type PlanInputs } from "@/lib/plan";
import { formatMoney } from "@/lib/rules";
import { requireMember } from "@/lib/session";
import { monthHistory, productStock, type MonthHistory } from "@/lib/tiendanube";
import { ApplyPlanButton, PlanInputsForm } from "@/components/PlanForm";

export const metadata = { title: "Armar objetivo" };
// La primera vez que se mira un mes viejo se lee entero de Tiendanube (después queda guardado).
export const maxDuration = 120;

/** Lo vendido en un mes cerrado: de la base si ya se leyó; si no, de Tiendanube (y se guarda). */
async function getHistory(supabase: SupabaseClient, month: string, current: string): Promise<MonthHistory | null> {
  const { data } = await supabase.from("month_history").select("data").eq("month", month).maybeSingle();
  if (data) return data.data as MonthHistory;
  if (month >= current) return null;
  const r = await monthHistory(month);
  if (!r?.ok) return null;
  await supabase.from("month_history").upsert({ month, data: r.data, updated_at: new Date().toISOString() });
  return r.data;
}

const pct = (n: number | null | undefined, digits = 1) => (n == null ? "—" : `${n.toLocaleString("es-AR", { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`);
const money = (n: number | null | undefined) => (n == null ? "—" : formatMoney(Math.round(n)));
const usd = (n: number | null | undefined) => (n == null ? "—" : `US$ ${Math.round(n).toLocaleString("es-AR")}`);
const shortMonth = (m: string) => new Date(m + "T12:00:00Z").toLocaleDateString("es-AR", { timeZone: "UTC", month: "short", year: "2-digit" });

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "up" | "down" }) {
  return (
    <div className="card p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</p>
      <p className={`text-xl font-bold ${tone === "up" ? "text-rose-700" : tone === "down" ? "text-emerald-700" : ""}`}>{value}</p>
      {hint && <p className="text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

export default async function ArmarObjetivoPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { supabase, me } = await requireMember();
  if (!me.is_admin) redirect("/");
  const { mes } = await searchParams;
  const current = monthStart();
  const target = mes && /^\d{4}-\d{2}$/.test(mes) ? `${mes}-01` : current;
  // Último mes cerrado antes del objetivo (si el objetivo es este mes o el que viene, es el mes pasado).
  const ultimoCerrado = addMonths(target <= current ? target : current, -1);
  const lyTarget = addMonths(target, -12);
  const lyUltimo = addMonths(ultimoCerrado, -12);

  const [indic, anioPasado, anioPasadoUltimo, ultimo, stock, { data: plan }, { data: goalOff }, { data: goalLocals }] = await Promise.all([
    fetchIndicadores(),
    getHistory(supabase, lyTarget, current),
    getHistory(supabase, lyUltimo, current),
    getHistory(supabase, ultimoCerrado, current),
    productStock().catch(() => null),
    supabase.from("goal_plans").select("inputs").eq("month", target).maybeSingle(),
    supabase.from("monthly_goals").select("amount").eq("month", target).eq("scope", TEAM_SCOPE).maybeSingle(),
    supabase.from("local_goals").select("local, sales_count, avg_ticket").eq("month", target).eq("seller", ""),
  ]);
  const inputs = (plan?.inputs ?? {}) as PlanInputs;
  const inf = indic ? inflacion(indic.mensual, indic.interanual, indic.blue) : null;
  const blue = indic ? blueByMonth(indic.blue) : new Map<string, number>();

  const sug = CANALES.map((c) =>
    sugerir({
      canal: c.key,
      target,
      ultimoCerrado,
      anioPasado,
      anioPasadoUltimo,
      ultimo,
      interanual: inf?.interanual ?? null,
      intermensual: inf?.intermensual ?? 0,
      inputs,
    }),
  );
  const totalObjetivo = sug.reduce((s, x) => s + (x.objetivo ?? 0), 0);
  const totalLy = CANALES.reduce((s, c) => s + (channelOf(anioPasado, c.key)?.total ?? 0), 0);
  const dolarObjetivo = inf?.dolarHoy ?? null;
  const lyUsd = totalLy && blue.get(lyTarget) ? totalLy / blue.get(lyTarget)! : null;
  const objUsd = totalObjetivo && dolarObjetivo ? totalObjetivo / dolarObjetivo : null;

  const ref = anioPasado?.productos.length ? anioPasado : ultimo;
  const comp = composicion(ref, stock, 1 + (inputs.crecimientoReal ?? 0) / 100);
  const estrella = comp[0] ?? null;
  const fechas = fechasDelMes(target);
  const off = sug[0];
  const pautaVenta = inputs.pautaOff && inputs.roas ? inputs.pautaOff * inputs.roas : null;
  const cargadoLocal = (l: string) => (goalLocals ?? []).find((g) => g.local === l);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">📐 Armar objetivo de {monthLabel(target)}</h1>
          <p className="text-sm text-stone-500">
            Sugerencia por canal con la venta del año pasado, la del último mes, la inflación, el dólar, las fechas del mes, la pauta y los gastos fijos. Ajustá abajo y
            tocá &ldquo;Usar este objetivo&rdquo;.
          </p>
        </div>
        <nav className="flex gap-2 text-sm">
          <Link className="btn-secondary py-1.5" href={`/armar-objetivo?mes=${addMonths(target, -1).slice(0, 7)}`}>
            ← {shortMonth(addMonths(target, -1))}
          </Link>
          <Link className="btn-secondary py-1.5" href={`/armar-objetivo?mes=${addMonths(target, 1).slice(0, 7)}`}>
            {shortMonth(addMonths(target, 1))} →
          </Link>
        </nav>
      </div>

      {/* Inflación y dólar */}
      <section className="space-y-2">
        <h2 className="text-lg font-bold">Inflación y dólar {inf && <span className="text-sm font-normal text-stone-500">(último dato del INDEC: {monthLabel(inf.ultimoMes)})</span>}</h2>
        {inf ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Interanual" value={pct(inf.interanual)} hint="Contra el mismo mes del año pasado" />
            <Stat label="Intermensual" value={pct(inf.intermensual)} hint={`El mes anterior: ${pct(inf.intermensualAnterior)}`} />
            <Stat
              label="Contra el mes anterior"
              value={inf.contraMesAnterior == null ? "—" : `${inf.contraMesAnterior > 0 ? "+" : ""}${inf.contraMesAnterior.toLocaleString("es-AR")} pts`}
              hint={inf.contraMesAnterior == null ? undefined : inf.contraMesAnterior > 0 ? "Se aceleró" : inf.contraMesAnterior < 0 ? "Bajó" : "Igual"}
              tone={inf.contraMesAnterior == null || inf.contraMesAnterior === 0 ? undefined : inf.contraMesAnterior > 0 ? "up" : "down"}
            />
            <Stat label="Intermensual anualizada" value={pct(inf.intermensualAnualizada)} hint="Si todo el año fuera como este mes" />
            <Stat label="Inflación en dólares (anual)" value={pct(inf.enDolaresInteranual)} hint={`Dólar blue en 12 meses: ${pct(inf.dolarInteranual)}`} />
            <Stat label="Inflación en dólares (mes)" value={pct(inf.enDolaresMensual)} hint={`Dólar blue en el mes: ${pct(inf.dolarMensual)}`} />
            <Stat label="Dólar blue hoy" value={money(inf.dolarHoy)} />
            <div className="card p-3 text-xs text-stone-600">
              <p className="mb-1 font-semibold uppercase tracking-wide text-stone-500">Últimos meses</p>
              <div className="grid grid-cols-3 gap-x-2">
                {inf.ultimos.slice(-6).map((x) => (
                  <span key={x.mes}>
                    {shortMonth(x.mes)} <b>{pct(x.valor)}</b>
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <p className="card p-3 text-sm text-stone-500">No se pudo leer la inflación ahora. La cuenta usa lo que cargues en &ldquo;Inflación esperada&rdquo;.</p>
        )}
      </section>

      {/* Fechas especiales y estación */}
      <section className="space-y-2">
        <h2 className="text-lg font-bold">Época del año</h2>
        <div className="card p-3 text-sm">
          {fechas.length ? (
            <ul className="space-y-1">
              {fechas.map((f) => (
                <li key={f.nombre}>
                  {f.tipo === "estacion" ? "🍂" : f.tipo === "cobro" ? "💰" : "📅"} <b>{f.dia}</b> · {f.nombre}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-stone-500">Mes sin fechas especiales.</p>
          )}
          <p className="mt-2 text-xs text-stone-500">
            La sugerencia ya copia cómo pegaron estas fechas y la estación el año pasado (la &ldquo;estacionalidad&rdquo;: cuánto vendieron en {shortMonth(lyTarget)} contra {shortMonth(lyUltimo)}). Si
            este año esperás algo distinto, ponelo en los ajustes.
          </p>
        </div>
      </section>

      {/* Sugerencia por canal */}
      <section className="space-y-2">
        <h2 className="text-lg font-bold">Objetivo sugerido</h2>
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-3 py-2">Canal</th>
                <th className="px-3 py-2 text-right">{shortMonth(lyTarget)} (año pasado)</th>
                <th className="px-3 py-2 text-right">{shortMonth(ultimoCerrado)} (último mes)</th>
                <th className="px-3 py-2 text-right">Por año pasado + inflación</th>
                <th className="px-3 py-2 text-right">Por último mes + estacionalidad</th>
                <th className="px-3 py-2 text-right">Objetivo</th>
                <th className="px-3 py-2 text-right">Ventas × ticket</th>
                <th className="px-3 py-2 text-right">Prendas por venta</th>
                <th className="px-3 py-2 text-right">Punto de equilibrio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {sug.map((s, i) => {
                const ly = channelOf(anioPasado, s.canal);
                const last = channelOf(ultimo, s.canal);
                const loc = s.canal === "off" ? null : cargadoLocal(s.canal);
                const cargado = s.canal === "off" ? (goalOff ? Number(goalOff.amount) : null) : loc ? Number(loc.sales_count ?? 0) * Number(loc.avg_ticket ?? 0) || null : null;
                return (
                  <tr key={s.canal}>
                    <td className="px-3 py-2 font-semibold">
                      {CANALES[i].label}
                      {cargado != null && <p className="text-xs font-normal text-stone-500">Cargado hoy: {money(cargado)}</p>}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {money(ly?.total)}
                      {ly && <p className="text-xs text-stone-500">{Math.round(ly.ventas)} ventas</p>}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {money(last?.total)}
                      {last && <p className="text-xs text-stone-500">{Math.round(last.ventas)} ventas</p>}
                    </td>
                    <td className="px-3 py-2 text-right">{money(s.contraAnioPasado)}</td>
                    <td className="px-3 py-2 text-right">
                      {money(s.contraMesPasado)}
                      {s.estacionalidad != null && <p className="text-xs text-stone-500">×{s.estacionalidad.toLocaleString("es-AR", { maximumFractionDigits: 2 })} estacionalidad</p>}
                    </td>
                    <td className="px-3 py-2 text-right text-base font-bold">{money(s.objetivo)}</td>
                    <td className="px-3 py-2 text-right">
                      {s.ventas ?? "—"} × {money(s.ticket)}
                    </td>
                    <td className="px-3 py-2 text-right">{s.prendasPorTicket == null ? "—" : s.prendasPorTicket.toLocaleString("es-AR", { maximumFractionDigits: 2 })}</td>
                    <td className="px-3 py-2 text-right">
                      {s.equilibrio == null ? (
                        <span className="text-xs text-stone-500">{s.canal === "off" ? "cargá pauta y margen" : "cargá gasto fijo y margen"}</span>
                      ) : (
                        <>
                          {money(s.equilibrio)}
                          {s.objetivo != null && (
                            <p className={`text-xs font-semibold ${s.objetivo >= s.equilibrio ? "text-emerald-700" : "text-rose-700"}`}>
                              {s.objetivo >= s.equilibrio ? "✓ lo cubre" : `✗ faltan ${money(s.equilibrio - s.objetivo)}`}
                            </p>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-stone-50 font-bold">
                <td className="px-3 py-2">Total</td>
                <td className="px-3 py-2 text-right">{money(totalLy || null)}</td>
                <td className="px-3 py-2 text-right">{money(CANALES.reduce((s, c) => s + (channelOf(ultimo, c.key)?.total ?? 0), 0) || null)}</td>
                <td />
                <td />
                <td className="px-3 py-2 text-right text-base">{money(totalObjetivo || null)}</td>
                <td colSpan={3} className="px-3 py-2 text-right text-xs font-normal text-stone-600">
                  En dólares: {usd(objUsd)} contra {usd(lyUsd)} el año pasado
                  {objUsd && lyUsd ? (
                    <b className={objUsd >= lyUsd ? "text-emerald-700" : "text-rose-700"}> ({objUsd >= lyUsd ? "+" : ""}{pct((objUsd / lyUsd - 1) * 100, 0)})</b>
                  ) : null}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-stone-500">
          Objetivo = promedio de las dos cuentas × (1 + crecer por encima de la inflación) × ajustes. El ticket es el del último mes llevado por la inflación; las ventas
          salen de dividir. La web no entra en el objetivo (se muestra solo off y locales).
          {!anioPasado && " No hay ventas del año pasado para este mes: se usa solo el último mes."}
        </p>
        {pautaVenta != null && off.objetivo != null && (
          <p className="card p-3 text-sm">
            📣 Pauta off: {money(inputs.pautaOff)} × {inputs.roas} = <b>{money(pautaVenta)}</b> de venta esperada por anuncios ({pct((pautaVenta / off.objetivo) * 100, 0)} del objetivo
            off). La pauta es el {pct(((inputs.pautaOff ?? 0) / off.objetivo) * 100)} del objetivo off.
          </p>
        )}
        <ApplyPlanButton
          month={target}
          label={monthLabel(target)}
          plan={{
            off: off.objetivo,
            palermo: sug[1].ventas && sug[1].ticket ? { ventas: sug[1].ventas, ticket: sug[1].ticket } : null,
            guemes: sug[2].ventas && sug[2].ticket ? { ventas: sug[2].ventas, ticket: sug[2].ticket } : null,
          }}
        />
      </section>

      {/* Producto estrella y composición */}
      <section className="space-y-2">
        <h2 className="text-lg font-bold">Producto estrella y composición de la venta</h2>
        {estrella ? (
          <>
            <p className="card p-3 text-sm">
              ⭐ <b>{estrella.nombre}</b>: {pct(estrella.pct)} de lo vendido en {ref ? shortMonth(ref.month) : ""} ({estrella.unidades} prendas). Para {monthLabel(target)} harían falta
              unas <b>{estrella.esperadas}</b>
              {estrella.stock === undefined
                ? " (no encontré su stock)."
                : estrella.stock === null
                  ? " (stock sin límite)."
                  : `; hay ${estrella.stock} en stock ${estrella.cubre ? "✓" : "✗ no alcanza"}.`}
            </p>
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-3 py-2">Producto ({ref ? shortMonth(ref.month) : ""})</th>
                    <th className="px-3 py-2 text-right">% de la venta</th>
                    <th className="px-3 py-2 text-right">Prendas</th>
                    <th className="px-3 py-2 text-right">Harían falta</th>
                    <th className="px-3 py-2 text-right">Stock hoy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {comp.map((p) => (
                    <tr key={p.nombre}>
                      <td className="px-3 py-1.5">{p.nombre}</td>
                      <td className="px-3 py-1.5 text-right">{pct(p.pct)}</td>
                      <td className="px-3 py-1.5 text-right">{p.unidades}</td>
                      <td className="px-3 py-1.5 text-right">{p.esperadas}</td>
                      <td className={`px-3 py-1.5 text-right font-semibold ${p.cubre === false ? "text-rose-700" : p.cubre ? "text-emerald-700" : "text-stone-400"}`}>
                        {p.stock === undefined ? "—" : p.stock === null ? "sin límite" : p.stock}
                        {p.cubre === false && " ✗"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-stone-500">
              Toma {ref === anioPasado ? "el mismo mes del año pasado (por la estación)" : "el último mes cerrado"}. &ldquo;Harían falta&rdquo; = prendas de ese mes × (1 + crecer por encima de
              la inflación). En rojo, lo que no alcanza con el stock de hoy.
            </p>
          </>
        ) : (
          <p className="card p-3 text-sm text-stone-500">Sin datos de productos para comparar.</p>
        )}
      </section>

      {/* Lo que carga el admin */}
      <section className="space-y-2" id="datos">
        <h2 className="text-lg font-bold">Tus datos para {monthLabel(target)}</h2>
        <div className="card p-4">
          <PlanInputsForm key={target} month={target} inputs={inputs} />
        </div>
      </section>
    </div>
  );
}
