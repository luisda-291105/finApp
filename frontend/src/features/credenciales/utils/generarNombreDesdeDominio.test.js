import { describe, expect, it } from "vitest";
import {
  generarNombreDesdeDominio,
  normalizarNombreCredencial,
} from "./generarNombreDesdeDominio";

describe("generarNombreDesdeDominio", () => {
  it("extrae el nombre principal de dominios y URLs comunes", () => {
    expect(generarNombreDesdeDominio("accounts.google.com")).toBe("google");
    expect(generarNombreDesdeDominio("https://www.github.com/login")).toBe("github");
    expect(generarNombreDesdeDominio("mi.banco.com.co")).toBe("banco");
    expect(generarNombreDesdeDominio("app.slack.com")).toBe("slack");
  });

  it("devuelve cadena vacía para localhost, IPs, puertos o valores vacíos", () => {
    expect(generarNombreDesdeDominio("")).toBe("");
    expect(generarNombreDesdeDominio("   ")).toBe("");
    expect(generarNombreDesdeDominio("http://localhost:5173")).toBe("");
    expect(generarNombreDesdeDominio("localhost")).toBe("");
    expect(generarNombreDesdeDominio("192.168.1.10")).toBe("");
    expect(generarNombreDesdeDominio("http://127.0.0.1:8085")).toBe("");
    expect(generarNombreDesdeDominio("123.com")).toBe("");
  });
});

describe("normalizarNombreCredencial", () => {
  it("elimina protocolo, www y todo lo posterior al primer separador web", () => {
    expect(normalizarNombreCredencial("https://www.github.com/usuario")).toBe("github");
    expect(normalizarNombreCredencial("http://banco.ejemplo.com?a=1")).toBe("banco");
    expect(normalizarNombreCredencial("  miServicio  ")).toBe("miServicio");
  });
});
