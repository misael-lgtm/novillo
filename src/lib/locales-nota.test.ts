import { describe, expect, it } from "vitest";
import { localOf } from "./tiendanube";

describe("localOf", () => {
  it("entiende las notas como las escriben los chicos", () => {
    expect(localOf("local/bruno/guemes/point mp")).toEqual({ local: "guemes", seller: "bruno" });
    expect(localOf("Local/Luana/Palermo/eft")).toEqual({ local: "palermo", seller: "Luana" });
    expect(localOf("Local/Palermo/Luana/Deb point mp")).toEqual({ local: "palermo", seller: "Luana" });
    expect(localOf("Local/Styven/Cambio/Palermo  #50974 deja Remera")).toEqual({ local: "palermo", seller: "Styven" });
    expect(localOf("Local/P/Cambio/Luana 47840 deja canterbury")).toEqual({ local: "palermo", seller: "Luana" });
    expect(localOf("locla/mariano/guemes")).toEqual({ local: "guemes", seller: "mariano" });
    expect(localOf("local/cambio/g deja grafton L")).toEqual({ local: "guemes", seller: null });
    expect(localOf("off/fabricio/wsp retira local mar del plata")).toBeNull();
    expect(localOf("")).toBeNull();
  });
});

describe("localOf con errores de tipeo", () => {
  it("entiende loca/, guermes, plermo, gumes", () => {
    expect(localOf("Loca/Luana/Palermo/Credito point mp")).toEqual({ local: "palermo", seller: "Luana" });
    expect(localOf("local/bruno/guermes point mp")).toEqual({ local: "guemes", seller: "bruno" });
    expect(localOf("Local/Luana/Plermo/Cred point mp")).toEqual({ local: "palermo", seller: "Luana" });
    expect(localOf("local/mariano/gumes")).toEqual({ local: "guemes", seller: "mariano" });
    expect(localOf("locla/mariano/guemes / Point MP")).toEqual({ local: "guemes", seller: "mariano" });
    expect(localOf("local/bruno/guemes")).toEqual({ local: "guemes", seller: "bruno" });
    expect(localOf("Local/Styven/Cambio/Palermo")).toEqual({ local: "palermo", seller: "Styven" });
    expect(localOf("off/fabricio/wsp retira local mar del plata")).toBeNull();
    // un nombre que empieza con p o g no se confunde con el local
    expect(localOf("local/pablo/guemes")).toEqual({ local: "guemes", seller: "pablo" });
    expect(localOf("local/gonzalo/palermo")).toEqual({ local: "palermo", seller: "gonzalo" });
  });
});

describe("marca off con errores de tipeo", () => {
  const OFF = /\b(?:of{1,3}|0f{1,2})\s*[\/|\-]\s*([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)/i;
  it("entiende off/, of/, 0ff/", () => {
    expect("off/fabricio/wsp".match(OFF)?.[1]).toBe("fabricio");
    expect("of/mariano/wsp".match(OFF)?.[1]).toBe("mariano");
    expect("0ff/bruno".match(OFF)?.[1]).toBe("bruno");
    expect("compra de pantalón".match(OFF)).toBeNull();
  });
});

import { isConvenirOrder, isTransferOrder } from "./tiendanube";
describe("pago a convenir", () => {
  it("detecta la promo Nación y no las transferencias", () => {
    expect(isConvenirOrder({ gateway: "offline", gateway_name: "NACION 30% OFF Y HASTA 12 CUOTAS PARA CLIENTES DEL BANCO", payment_details: { method: "custom" } })).toBe(true);
    expect(isConvenirOrder({ gateway: "offline", gateway_name: "Transferencia - 15% OFF", payment_details: { method: "custom" } })).toBe(false);
    expect(isTransferOrder({ gateway_name: "Transferencia - 15% OFF" })).toBe(true);
    expect(isConvenirOrder({ gateway_name: "Personalizado - A convenir" })).toBe(true);
  });
});
