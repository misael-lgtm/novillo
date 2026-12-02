"use server";

// Armar el objetivo: guardar lo que carga el admin para el mes y pasar el objetivo sugerido a Equipo y Locales.

import { revalidatePath } from "next/cache";
import { TEAM_SCOPE } from "@/lib/goals";
import type { PlanInputs } from "@/lib/plan";
import { parseMoney } from "@/lib/rules";
import { requireMember } from "@/lib/session";
import type { ActionResult } from "@/lib/types";

const MONTH = /^\d{4}-\d{2}-01$/;
const MONEY_KEYS = ["pautaOff", "gastoFijoPalermo", "gastoFijoGuemes"] as const;
const NUMBER_KEYS = ["inflacionEsperada", "crecimientoReal", "ajusteFechas", "ajusteEstacion", "roas", "margen"] as const;

/** "2,5" → 2.5; "-3" → -3; vacío → null. */
function num(raw: string): number | null | undefined {
  const t = raw.trim().replace("%", "").replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

export async function savePlanInputs(month: string, raw: Record<string, string>): Promise<ActionResult> {
  const { supabase, me } = await requireMember();
  if (!me.is_admin) return { ok: false, error: "Solo el admin arma el objetivo." };
  if (!MONTH.test(month)) return { ok: false, error: "Mes inválido." };
  const inputs: PlanInputs = {};
  for (const k of MONEY_KEYS) {
    const v = (raw[k] ?? "").trim();
    if (!v) continue;
    const n = parseMoney(v);
    if (!n) return { ok: false, error: "Revisá los montos (ej. 1.500.000)." };
    inputs[k] = n;
  }
  for (const k of NUMBER_KEYS) {
    const n = num(raw[k] ?? "");
    if (n === undefined) return { ok: false, error: "Revisá los porcentajes (ej. 2,5)." };
    if (n !== null) inputs[k] = n;
  }
  if (inputs.margen != null && !(inputs.margen > 0 && inputs.margen <= 100)) return { ok: false, error: "El margen va entre 1 y 100%." };
  const { error } = await supabase
    .from("goal_plans")
    .upsert({ month, inputs, updated_by: me.email, updated_at: new Date().toISOString() }, { onConflict: "month" });
  if (error) return { ok: false, error: "No se pudo guardar." };
  revalidatePath("/armar-objetivo");
  return { ok: true, message: "Guardado ✔" };
}

/** Pasa el objetivo sugerido: off al objetivo del equipo; Palermo y Güemes como ventas × ticket del local. */
export async function applyPlan(
  month: string,
  plan: { off: number | null; palermo: { ventas: number; ticket: number } | null; guemes: { ventas: number; ticket: number } | null },
): Promise<ActionResult> {
  const { supabase, me } = await requireMember();
  if (!me.is_admin) return { ok: false, error: "Solo el admin carga objetivos." };
  if (!MONTH.test(month)) return { ok: false, error: "Mes inválido." };
  const now = new Date().toISOString();
  if (plan.off && plan.off > 0) {
    const { error } = await supabase.from("monthly_goals").upsert({ month, scope: TEAM_SCOPE, amount: Math.round(plan.off), updated_by: me.email, updated_at: now });
    if (error) return { ok: false, error: "No se pudo guardar el objetivo off." };
  }
  for (const local of ["palermo", "guemes"] as const) {
    const p = plan[local];
    if (!p || !(p.ventas > 0) || !(p.ticket > 0)) continue;
    const { error } = await supabase
      .from("local_goals")
      .upsert(
        { month, local, seller: "", sales_count: Math.round(p.ventas), avg_ticket: Math.round(p.ticket), updated_by: me.email, updated_at: now },
        { onConflict: "month,local,seller" },
      );
    if (error) return { ok: false, error: `No se pudo guardar el objetivo de ${local === "palermo" ? "Palermo" : "Güemes"}.` };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Listo: quedó cargado en Equipo y en Locales ✔" };
}
