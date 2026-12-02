"use client";

// Armar el objetivo: lo que carga el admin (pauta, gastos fijos, margen, ajustes) y el botón para usar lo sugerido.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { applyPlan, savePlanInputs } from "@/app/plan-actions";
import type { PlanInputs } from "@/lib/plan";

const FIELDS: { key: keyof PlanInputs; label: string; hint: string; money?: boolean; placeholder: string }[] = [
  { key: "inflacionEsperada", label: "Inflación esperada del mes (%)", hint: "Vacío = la última del INDEC", placeholder: "2,2" },
  { key: "crecimientoReal", label: "Crecer por encima de la inflación (%)", hint: "Cuánto más querés vender en serio", placeholder: "10" },
  { key: "ajusteFechas", label: "Ajuste por fechas especiales (%)", hint: "Si este año la fecha pega distinto que el año pasado", placeholder: "0" },
  { key: "ajusteEstacion", label: "Ajuste por cambio de estación (%)", hint: "Ej. si la colección nueva llega antes o después", placeholder: "0" },
  { key: "pautaOff", label: "Presupuesto de pauta para off ($)", hint: "Lo que vas a poner en anuncios", money: true, placeholder: "$ 1.500.000" },
  { key: "roas", label: "Venta por cada $1 de pauta", hint: "Ej. 8 = cada $1 trae $8 de venta", placeholder: "8" },
  { key: "gastoFijoPalermo", label: "Gasto fijo Palermo ($)", hint: "Alquiler, sueldos, expensas, servicios", money: true, placeholder: "$ 6.000.000" },
  { key: "gastoFijoGuemes", label: "Gasto fijo Güemes ($)", hint: "Alquiler, sueldos, expensas, servicios", money: true, placeholder: "$ 5.000.000" },
  { key: "margen", label: "Margen bruto (%)", hint: "Lo que queda de cada venta después de pagar la prenda", placeholder: "55" },
];

const show = (v: number | null | undefined, money?: boolean) => (v == null ? "" : money ? Math.round(v).toLocaleString("es-AR") : String(v).replace(".", ","));

export function PlanInputsForm({ month, inputs }: { month: string; inputs: PlanInputs }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map((f) => [f.key, show(inputs[f.key], f.money)])));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMsg(null);
        const r = await savePlanInputs(month, values);
        setBusy(false);
        setMsg(r.ok ? { ok: true, text: r.message ?? "Guardado ✔" } : { ok: false, text: r.error });
        if (r.ok) router.refresh();
      }}
      className="space-y-3"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f.key} className="block text-sm font-semibold text-stone-700">
            {f.label}
            <input
              value={values[f.key] ?? ""}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              inputMode="decimal"
              placeholder={f.placeholder}
              className="input mt-1 w-full"
            />
            <span className="mt-0.5 block text-xs font-normal text-stone-500">{f.hint}</span>
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={busy}>
          {busy ? "Guardando…" : "Guardar y recalcular"}
        </button>
        {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.text}</p>}
      </div>
    </form>
  );
}

export function ApplyPlanButton({
  month,
  label,
  plan,
}: {
  month: string;
  label: string;
  plan: { off: number | null; palermo: { ventas: number; ticket: number } | null; guemes: { ventas: number; ticket: number } | null };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className="btn-primary"
        disabled={busy || (!plan.off && !plan.palermo && !plan.guemes)}
        onClick={async () => {
          if (!confirm(`¿Cargar este objetivo para ${label}? Reemplaza el objetivo del equipo (off) y el de cada local.`)) return;
          setBusy(true);
          const r = await applyPlan(month, plan);
          setBusy(false);
          setMsg(r.ok ? { ok: true, text: r.message ?? "Listo ✔" } : { ok: false, text: r.error });
          if (r.ok) router.refresh();
        }}
      >
        {busy ? "Cargando…" : "🎯 Usar este objetivo"}
      </button>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.text}</p>}
    </div>
  );
}
