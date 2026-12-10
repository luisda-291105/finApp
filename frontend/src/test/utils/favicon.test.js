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
  esDominioPrivado,
  guardarFaviconCache,
  limpiarCacheFavicons,
  normalizarDominio,
  normalizarTamanoFavicon,
  obtenerFaviconCache,
  urlFaviconProveedor,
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

describe("esDominioPrivado", () => {
  it("reconoce IP privadas, localhost e IPv6", () => {
    expect(esDominioPrivado("192.168.1.200")).toBe(true);
    expect(esDominioPrivado("10.0.0.5")).toBe(true);
    expect(esDominioPrivado("localhost")).toBe(true);
    expect(esDominioPrivado("[::1]")).toBe(true);
  });

  it("permite dominios públicos", () => {
    expect(esDominioPrivado("cuenta.example.com")).toBe(false);
  });
});

describe("URLs de favicon", () => {
  it("genera la URL del proveedor para el dominio normalizado", () => {
    expect(urlFaviconProveedor("https://sub.ejemplo.com/ruta")).toBe(
      "https://icon.horse/icon/sub.ejemplo.com",
    );
  });

  it("no construye URL para dominios inválidos o privados", () => {
    expect(urlFaviconProveedor("")).toBe("");
    expect(urlFaviconProveedor("192.168.1.200")).toBe("");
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
