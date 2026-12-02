import { describe, expect, it } from "vitest";
import { addMonths, channelOf, composicion, fechasDelMes, inflacion, monthsBetween, sugerir } from "./plan";
import type { MonthHistory } from "./tiendanube";

const t = (total: number, ventas: number, unidades = ventas) => ({ total, ventas, unidades });
const hist = (month: string, c: Partial<MonthHistory["canales"]>, productos: MonthHistory["productos"] = []): MonthHistory => ({
  month,
  canales: { off: t(0, 0), palermo: t(0, 0), guemes: t(0, 0), localSinMarca: t(0, 0), web: t(0, 0), ...c },
  productos,
  leidos: 0,
});

describe("meses", () => {
  it("suma y resta meses", () => {
    expect(addMonths("2026-12-01", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-01", -12)).toBe("2025-01-01");
    expect(monthsBetween("2026-11-01", "2027-01-01")).toBe(2);
  });
});

describe("inflacion", () => {
  it("calcula interanual, anualizada, contra el mes anterior y en dólares", () => {
    const i = inflacion(
      [
        { fecha: "2026-09-30", valor: 1.9 },
        { fecha: "2026-10-31", valor: 2.2 },
      ],
      [{ fecha: "2026-10-31", valor: 33.1 }],
      [
        { fecha: "2025-10-15", venta: 1000 },
        { fecha: "2026-09-15", venta: 1200 },
        { fecha: "2026-10-10", venta: 1200 },
        { fecha: "2026-10-20", venta: 1260 },
      ],
    );
    expect(i.contraMesAnterior).toBe(0.3);
    expect(i.intermensualAnualizada).toBeCloseTo(29.8, 1);
    expect(i.dolarMensual).toBeCloseTo(2.5, 5);
    expect(i.dolarInteranual).toBeCloseTo(23, 5);
    expect(i.enDolaresInteranual).toBeCloseTo((1.331 / 1.23 - 1) * 100, 5);
    expect(i.dolarHoy).toBe(1260);
  });
});

describe("fechasDelMes", () => {
  it("Día de la Madre 2026 es el 18/10 y Black Friday el 27/11", () => {
    expect(fechasDelMes("2026-10-01")[0]).toMatchObject({ dia: "18/10", nombre: "Día de la Madre" });
    expect(fechasDelMes("2026-11-01").find((f) => f.nombre === "Black Friday")?.dia).toBe("27/11");
  });
});

describe("channelOf", () => {
  it("reparte los punto de venta sin marca según Palermo/Güemes", () => {
    const h = hist("2025-12-01", { palermo: t(300, 3), guemes: t(100, 1), localSinMarca: t(400, 4) });
    expect(channelOf(h, "palermo")).toEqual(t(600, 6));
    expect(channelOf(h, "guemes")).toEqual(t(200, 2));
  });
});

describe("sugerir", () => {
  const ly = hist("2025-12-01", { off: t(2000, 20) });
  const lyL = hist("2025-11-01", { off: t(1000, 10) });
  const last = hist("2026-11-01", { off: t(1500, 10, 15) });
  it("promedia año pasado + inflación y último mes × estacionalidad, con ajustes y equilibrio", () => {
    const s = sugerir({
      canal: "off",
      target: "2026-12-01",
      ultimoCerrado: "2026-11-01",
      anioPasado: ly,
      anioPasadoUltimo: lyL,
      ultimo: last,
      interanual: 30,
      intermensual: 2,
      inputs: { crecimientoReal: 10, pautaOff: 100, margen: 50 },
    });
    expect(s.contraAnioPasado).toBe(2600);
    expect(s.estacionalidad).toBe(2);
    expect(s.contraMesPasado).toBeCloseTo(3060, 5);
    expect(s.objetivo).toBe(Math.round(((2600 + 3060) / 2) * 1.1));
    expect(s.ticket).toBe(153);
    expect(s.prendasPorTicket).toBe(1.5);
    expect(s.equilibrio).toBe(200);
  });
  it("sin año pasado usa solo el último mes", () => {
    const s = sugerir({ canal: "off", target: "2026-12-01", ultimoCerrado: "2026-11-01", anioPasado: null, anioPasadoUltimo: null, ultimo: last, interanual: 30, intermensual: 0, inputs: {} });
    expect(s.objetivo).toBe(1500);
  });
});

describe("composicion", () => {
  it("porcentaje por producto y si alcanza el stock", () => {
    const ref = hist("2025-12-01", {}, [
      { nombre: "Remera", total: 750, unidades: 10 },
      { nombre: "Jean", total: 250, unidades: 2 },
    ]);
    const c = composicion(ref, new Map([["remera", 5], ["jean", null]]), 1.1);
    expect(c[0]).toMatchObject({ pct: 75, esperadas: 11, stock: 5, cubre: false });
    expect(c[1]).toMatchObject({ cubre: true, stock: null });
  });
});
