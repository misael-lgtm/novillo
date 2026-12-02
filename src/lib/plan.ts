// Armar el objetivo del mes: inflación, dólar, fechas especiales, cambio de estación y la cuenta sugerida por canal.
// Las cuentas son puras (se prueban en plan.test.ts); los datos de inflación y dólar salen de argentinadatos.com (INDEC y dólar blue).

import type { ChannelTally, MonthHistory } from "./tiendanube";

const DATOS = "https://api.argentinadatos.com/v1";

export type Serie = { fecha: string; valor: number }[];

/** Inflación mensual e interanual del INDEC, y dólar blue diario. null si no responde. */
export async function fetchIndicadores(): Promise<{ mensual: Serie; interanual: Serie; blue: { fecha: string; venta: number }[] } | null> {
  const get = async <T>(path: string): Promise<T | null> => {
    try {
      const r = await fetch(`${DATOS}${path}`, { next: { revalidate: 6 * 3600 } });
      return r.ok ? ((await r.json()) as T) : null;
    } catch {
      return null;
    }
  };
  const [mensual, interanual, blue] = await Promise.all([
    get<Serie>("/finanzas/indices/inflacion"),
    get<Serie>("/finanzas/indices/inflacionInteranual"),
    get<{ fecha: string; venta: number }[]>("/cotizaciones/dolares/blue"),
  ]);
  if (!mensual?.length) return null;
  return { mensual, interanual: interanual ?? [], blue: blue ?? [] };
}

/** "2026-10-01" + n meses. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

/** Meses entre dos "YYYY-MM-01" (b − a). */
export function monthsBetween(a: string, b: string): number {
  const [ya, ma] = a.split("-").map(Number);
  const [yb, mb] = b.split("-").map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

/** Promedio del dólar blue (venta) de cada mes: "2026-10-01" → 1450. */
export function blueByMonth(blue: { fecha: string; venta: number }[]): Map<string, number> {
  const acc = new Map<string, { s: number; n: number }>();
  for (const b of blue) {
    if (!(b.venta > 0)) continue;
    const k = b.fecha.slice(0, 7) + "-01";
    const x = acc.get(k) ?? acc.set(k, { s: 0, n: 0 }).get(k)!;
    x.s += b.venta;
    x.n += 1;
  }
  return new Map([...acc].map(([k, v]) => [k, v.s / v.n]));
}

export type Inflacion = {
  /** Mes del último dato del INDEC ("2026-10-01"). */
  ultimoMes: string;
  /** Todo en % (2.2 = 2,2%). */
  intermensual: number;
  intermensualAnterior: number | null;
  /** Diferencia contra el mes anterior, en puntos (0.3 = subió 0,3 puntos). */
  contraMesAnterior: number | null;
  /** La intermensual llevada a un año: (1 + m)^12 − 1. */
  intermensualAnualizada: number;
  interanual: number | null;
  /** Dólar blue: variación del último mes y de los últimos 12, en %. */
  dolarMensual: number | null;
  dolarInteranual: number | null;
  /** Inflación en dólares: cuánto subieron los precios medidos en dólares. (1 + inflación) / (1 + suba del dólar) − 1. */
  enDolaresMensual: number | null;
  enDolaresInteranual: number | null;
  dolarHoy: number | null;
  /** Los últimos 13 meses, para la tablita. */
  ultimos: { mes: string; valor: number }[];
};

export function inflacion(mensual: Serie, interanual: Serie, blue: { fecha: string; venta: number }[]): Inflacion {
  const ult = mensual[mensual.length - 1];
  const prev = mensual.length > 1 ? mensual[mensual.length - 2] : null;
  const ultimoMes = ult.fecha.slice(0, 7) + "-01";
  const ia = interanual.find((x) => x.fecha.slice(0, 7) === ult.fecha.slice(0, 7))?.valor ?? interanual[interanual.length - 1]?.valor ?? null;
  const bm = blueByMonth(blue);
  const b0 = bm.get(ultimoMes);
  const b1 = bm.get(addMonths(ultimoMes, -1));
  const b12 = bm.get(addMonths(ultimoMes, -12));
  const dolarMensual = b0 && b1 ? (b0 / b1 - 1) * 100 : null;
  const dolarInteranual = b0 && b12 ? (b0 / b12 - 1) * 100 : null;
  const enUsd = (inf: number | null, dol: number | null) => (inf == null || dol == null ? null : ((1 + inf / 100) / (1 + dol / 100) - 1) * 100);
  return {
    ultimoMes,
    intermensual: ult.valor,
    intermensualAnterior: prev?.valor ?? null,
    contraMesAnterior: prev ? round1(ult.valor - prev.valor) : null,
    intermensualAnualizada: (Math.pow(1 + ult.valor / 100, 12) - 1) * 100,
    interanual: ia,
    dolarMensual,
    dolarInteranual,
    enDolaresMensual: enUsd(ult.valor, dolarMensual),
    enDolaresInteranual: enUsd(ia, dolarInteranual),
    dolarHoy: blue.length ? blue[blue.length - 1].venta : null,
    ultimos: mensual.slice(-13).map((x) => ({ mes: x.fecha.slice(0, 7) + "-01", valor: x.valor })),
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

// ── Fechas especiales y cambio de estación (Argentina) ──

/** El n-ésimo domingo de un mes (1 = primero). */
function nthSunday(y: number, m: number, n: number): number {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  return 1 + ((7 - first) % 7) + (n - 1) * 7;
}
/** Último viernes del mes. */
function lastFriday(y: number, m: number): number {
  const last = new Date(Date.UTC(y, m, 0));
  return last.getUTCDate() - ((last.getUTCDay() + 2) % 7);
}

export type Fecha = { dia: string; nombre: string; tipo: "fecha" | "estacion" | "cobro" };

/** Lo que pasa en el mes que mueve las ventas de ropa: fechas comerciales, cambio de estación, aguinaldo. */
export function fechasDelMes(month: string): Fecha[] {
  const [y, m] = month.split("-").map(Number);
  const d = (n: number | string) => `${n}/${m}`;
  const f: Fecha[] = [];
  if (m === 1) f.push({ dia: "todo el mes", nombre: "Vacaciones y liquidación de verano", tipo: "fecha" });
  if (m === 2) f.push({ dia: d(14), nombre: "San Valentín", tipo: "fecha" }, { dia: "fin de mes", nombre: "Llega la colección otoño-invierno; vuelta a clases", tipo: "estacion" });
  if (m === 3) f.push({ dia: d(21), nombre: "Empieza el otoño (cambio de estación)", tipo: "estacion" });
  if (m === 5) f.push({ dia: "mediados", nombre: "Hot Sale", tipo: "fecha" });
  if (m === 6)
    f.push(
      { dia: d(nthSunday(y, 6, 3)), nombre: "Día del Padre", tipo: "fecha" },
      { dia: d(21), nombre: "Empieza el invierno", tipo: "estacion" },
      { dia: d(30), nombre: "Aguinaldo (primera cuota)", tipo: "cobro" },
    );
  if (m === 7) f.push({ dia: "todo el mes", nombre: "Vacaciones de invierno y liquidación", tipo: "fecha" });
  if (m === 8) f.push({ dia: d(nthSunday(y, 8, 3)), nombre: "Día del Niño", tipo: "fecha" }, { dia: "fin de mes", nombre: "Llega la colección primavera-verano", tipo: "estacion" });
  if (m === 9) f.push({ dia: d(21), nombre: "Empieza la primavera (cambio de estación); Día del Estudiante", tipo: "estacion" });
  if (m === 10) f.push({ dia: d(nthSunday(y, 10, 3)), nombre: "Día de la Madre", tipo: "fecha" });
  if (m === 11) f.push({ dia: "principios", nombre: "CyberMonday", tipo: "fecha" }, { dia: d(lastFriday(y, 11)), nombre: "Black Friday", tipo: "fecha" });
  if (m === 12)
    f.push(
      { dia: d(18), nombre: "Aguinaldo (segunda cuota)", tipo: "cobro" },
      { dia: d(21), nombre: "Empieza el verano (cambio de estación)", tipo: "estacion" },
      { dia: d(24), nombre: "Navidad y Fiestas", tipo: "fecha" },
    );
  return f;
}

// ── La cuenta ──

export type Canal = "off" | "palermo" | "guemes";
export const CANALES: { key: Canal; label: string }[] = [
  { key: "off", label: "Off (WhatsApp e Instagram)" },
  { key: "palermo", label: "Palermo" },
  { key: "guemes", label: "Güemes" },
];

/** Lo que carga el admin para el mes (todo opcional). Porcentajes en % (10 = 10%). */
export type PlanInputs = {
  inflacionEsperada?: number | null;
  crecimientoReal?: number | null;
  ajusteFechas?: number | null;
  ajusteEstacion?: number | null;
  pautaOff?: number | null;
  /** Cuánto vende cada $1 de pauta (ej. 8 = $8 de venta por $1). */
  roas?: number | null;
  gastoFijoPalermo?: number | null;
  gastoFijoGuemes?: number | null;
  /** Margen bruto en % (lo que queda de cada venta después de pagar la mercadería). */
  margen?: number | null;
};

/**
 * Un canal en un mes histórico. Antes de que los chicos marcaran "local/…/Palermo" en la nota, los locales salían como
 * "punto de venta" sin marca: se reparten entre Palermo y Güemes según cómo se reparten las marcadas (o mitad y mitad).
 */
export function channelOf(h: MonthHistory | null, canal: Canal): ChannelTally | null {
  if (!h) return null;
  const c = h.canales;
  if (canal === "off") return c.off.ventas ? c.off : null;
  const marcadas = c.palermo.total + c.guemes.total;
  const share = marcadas > 0 ? c[canal].total / marcadas : 0.5;
  const sin = c.localSinMarca;
  const t: ChannelTally = { total: c[canal].total + sin.total * share, ventas: c[canal].ventas + sin.ventas * share, unidades: c[canal].unidades + sin.unidades * share };
  return t.ventas ? t : null;
}

export type Sugerencia = {
  canal: Canal;
  /** Mismo mes del año pasado × (1 + inflación interanual). */
  contraAnioPasado: number | null;
  /** Último mes cerrado × inflación hasta el mes objetivo × estacionalidad del año pasado (mes objetivo / último mes). */
  contraMesPasado: number | null;
  estacionalidad: number | null;
  /** Promedio de las dos (o la que haya), con los ajustes del admin. */
  objetivo: number | null;
  ticket: number | null;
  ventas: number | null;
  /** Prendas por venta (packs) del último mes cerrado. */
  prendasPorTicket: number | null;
  /** Punto de equilibrio: lo que hay que vender para cubrir los gastos fijos (o la pauta, en off). */
  equilibrio: number | null;
};

export function sugerir(opts: {
  canal: Canal;
  target: string;
  ultimoCerrado: string;
  anioPasado: MonthHistory | null;
  anioPasadoUltimo: MonthHistory | null;
  ultimo: MonthHistory | null;
  interanual: number | null;
  intermensual: number;
  inputs: PlanInputs;
}): Sugerencia {
  const { canal, inputs } = opts;
  const inf = (inputs.inflacionEsperada ?? opts.intermensual) / 100;
  const k = Math.max(1, monthsBetween(opts.ultimoCerrado, opts.target));
  const ly = channelOf(opts.anioPasado, canal);
  const lyL = channelOf(opts.anioPasadoUltimo, canal);
  const last = channelOf(opts.ultimo, canal);

  const contraAnioPasado = ly && opts.interanual != null ? ly.total * (1 + opts.interanual / 100) : null;
  const estacionalidad = ly && lyL && lyL.total > 0 ? ly.total / lyL.total : null;
  const contraMesPasado = last ? last.total * Math.pow(1 + inf, k) * (estacionalidad ?? 1) : null;
  const bases = [contraAnioPasado, contraMesPasado].filter((x): x is number => x != null && x > 0);
  const base = bases.length ? bases.reduce((s, x) => s + x, 0) / bases.length : null;
  const factor = (1 + (inputs.crecimientoReal ?? 0) / 100) * (1 + (inputs.ajusteFechas ?? 0) / 100) * (1 + (inputs.ajusteEstacion ?? 0) / 100);
  const objetivo = base != null ? Math.round(base * factor) : null;

  // Ticket: el del último mes cerrado llevado por la inflación (o el del año pasado por la interanual).
  const ticket = last ? (last.total / last.ventas) * Math.pow(1 + inf, k) : ly && opts.interanual != null ? (ly.total / ly.ventas) * (1 + opts.interanual / 100) : null;
  const ventas = objetivo && ticket ? Math.ceil(objetivo / ticket) : null;
  const prendasPorTicket = last && last.ventas ? last.unidades / last.ventas : null;

  const margen = (inputs.margen ?? 0) / 100;
  const fijo = canal === "off" ? inputs.pautaOff : canal === "palermo" ? inputs.gastoFijoPalermo : inputs.gastoFijoGuemes;
  const equilibrio = fijo && margen > 0 ? Math.round(fijo / margen) : null;

  return { canal, contraAnioPasado, contraMesPasado, estacionalidad, objetivo, ticket: ticket ? Math.round(ticket) : null, ventas, prendasPorTicket, equilibrio };
}

/** Composición de la venta por producto y si el stock alcanza para lo que se espera vender en el mes objetivo. */
export function composicion(
  ref: MonthHistory | null,
  stock: Map<string, number | null> | null,
  crecimientoUnidades: number,
  top = 15,
): { nombre: string; pct: number; total: number; unidades: number; esperadas: number; stock: number | null | undefined; cubre: boolean | null }[] {
  if (!ref) return [];
  const total = ref.productos.reduce((s, p) => s + p.total, 0);
  return ref.productos.slice(0, top).map((p) => {
    const esperadas = Math.ceil(p.unidades * crecimientoUnidades);
    const s = stock ? stock.get(p.nombre.toLowerCase()) : undefined;
    return { nombre: p.nombre, pct: total ? (p.total / total) * 100 : 0, total: p.total, unidades: p.unidades, esperadas, stock: s, cubre: s === undefined ? null : s === null ? true : s >= esperadas };
  });
}
