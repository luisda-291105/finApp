import { describe, expect, it } from "vitest";
import {
  generarNombreDesdeDominio,
  normalizarNombreCredencial,
} from "../../../features/credenciales/utils/generarNombreDesdeDominio";

describe("generarNombreDesdeDominio", () => {
  it("extrae el nombre de dominio desde dominios y URL", () => {
    expect(generarNombreDesdeDominio("acme.com")).toBe("acme");
    expect(generarNombreDesdeDominio("https://www.acme-labs.com/login")).toBe("acme-labs");
    expect(generarNombreDesdeDominio("portal.ejemplo.com.co")).toBe("ejemplo");
  });

  it("no propone nombres para IP ni valores inválidos", () => {
    expect(generarNombreDesdeDominio("192.168.1.200")).toBe("");
    expect(generarNombreDesdeDominio("localhost")).toBe("");
    expect(generarNombreDesdeDominio("no es un dominio")).toBe("");
  });
});

describe("normalizarNombreCredencial", () => {
  it("recorta el nombre al primer punto sin contar protocolo ni www", () => {
    expect(normalizarNombreCredencial("coddy.com")).toBe("coddy");
    expect(normalizarNombreCredencial("https://www.coddy.com/login")).toBe("coddy");
    expect(normalizarNombreCredencial("WWW.coddy.co" )).toBe("coddy");
  });

  it("conserva nombres sin punto", () => {
    expect(normalizarNombreCredencial("Mi servidor principal")).toBe("Mi servidor principal");
  });
});
