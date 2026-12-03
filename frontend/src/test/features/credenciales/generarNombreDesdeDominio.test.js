import { describe, expect, it } from "vitest";
import { generarNombreDesdeDominio } from "../../../features/credenciales/utils/generarNombreDesdeDominio";

describe("generarNombreDesdeDominio", () => {
  it("extrae el nombre de dominio desde dominios y URL", () => {
    expect(generarNombreDesdeDominio("acme.com")).toBe("Acme");
    expect(generarNombreDesdeDominio("https://www.acme-labs.com/login")).toBe("Acme Labs");
    expect(generarNombreDesdeDominio("portal.ejemplo.com.co")).toBe("Ejemplo");
  });

  it("no propone nombres para IP ni valores inválidos", () => {
    expect(generarNombreDesdeDominio("192.168.1.200")).toBe("");
    expect(generarNombreDesdeDominio("localhost")).toBe("");
    expect(generarNombreDesdeDominio("no es un dominio")).toBe("");
  });
});
