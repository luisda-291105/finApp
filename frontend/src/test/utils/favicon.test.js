/**
 * @uso        Pruebas unitarias de la utilidad de favicons
 * @funciones  normalizarDominio, normalizarTamanoFavicon, urlFaviconGoogle, urlFaviconRespaldo, caché
 * @datos      Dominios y URLs de ejemplo
 * @eventos    N/A
 * @estados    Caché en memoria
 * @usadoPor   vitest (npm run test)
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  claveCacheFavicon,
  guardarFaviconCache,
  limpiarCacheFavicons,
  normalizarDominio,
  normalizarTamanoFavicon,
  obtenerFaviconCache,
  urlFaviconGoogle,
  urlFaviconRespaldo,
} from "../../utils/favicon";

describe("normalizarDominio", () => {
  it("extrae el dominio de una URL completa", () => {
    expect(normalizarDominio("https://comfama.airavirtual.com/login")).toBe(
      "comfama.airavirtual.com",
    );
  });

  it("elimina protocolo, ruta, parámetros y fragmento", () => {
    expect(
      normalizarDominio("http://google.com:8080/buscar?q=algo#resultado"),
    ).toBe("google.com");
  });

  it("acepta un dominio sin esquema", () => {
    expect(normalizarDominio("  www.Google.com  ")).toBe("www.google.com");
  });

  it("conserva los subdominios", () => {
    expect(normalizarDominio("https://a.b.ejemplo.co/path")).toBe(
      "a.b.ejemplo.co",
    );
  });

  it("devuelve vacío para valores no web o inválidos", () => {
    expect(normalizarDominio("")).toBe("");
    expect(normalizarDominio(null)).toBe("");
    expect(normalizarDominio("ftp://archivos.com")).toBe("");
    expect(normalizarDominio("javascript:alert(1)")).toBe("");
    expect(normalizarDominio("https://")).toBe("");
  });
});

describe("normalizarTamanoFavicon", () => {
  it("respeta tamaños válidos", () => {
    expect(normalizarTamanoFavicon(64)).toBe(64);
    expect(normalizarTamanoFavicon("128")).toBe(128);
  });

  it("limita el tamaño al rango admitido", () => {
    expect(normalizarTamanoFavicon(1000)).toBe(256);
    expect(normalizarTamanoFavicon(1)).toBe(16);
    expect(normalizarTamanoFavicon("no-es-numero")).toBe(128);
  });
});

describe("URLs de favicon", () => {
  it("genera la URL de Google a partir de una URL", () => {
    expect(urlFaviconGoogle("https://comfama.airavirtual.com/login", 64)).toBe(
      "https://www.google.com/s2/favicons?domain=comfama.airavirtual.com&sz=64",
    );
  });

  it("genera la URL de respaldo del dominio", () => {
    expect(urlFaviconRespaldo("https://sub.ejemplo.com/ruta")).toBe(
      "https://sub.ejemplo.com/favicon.ico",
    );
  });

  it("devuelve vacío cuando no hay dominio válido", () => {
    expect(urlFaviconGoogle("")).toBe("");
    expect(urlFaviconRespaldo("")).toBe("");
  });
});

describe("caché de favicons", () => {
  beforeEach(() => {
    limpiarCacheFavicons();
  });

  it("usa la misma clave para URL y dominio equivalentes", () => {
    expect(claveCacheFavicon("https://google.com/x", 64)).toBe(
      claveCacheFavicon("google.com", "64"),
    );
  });

  it("guarda y recupera resultados", () => {
    const clave = claveCacheFavicon("google.com", 128);
    guardarFaviconCache(clave, { intento: 0, url: "https://google.com/favicon.ico" });

    expect(obtenerFaviconCache(clave)).toEqual({
      intento: 0,
      url: "https://google.com/favicon.ico",
    });
  });

  it("limpia la caché", () => {
    const clave = claveCacheFavicon("google.com", 128);
    guardarFaviconCache(clave, { fallo: true });
    limpiarCacheFavicons();

    expect(obtenerFaviconCache(clave)).toBeNull();
  });
});
