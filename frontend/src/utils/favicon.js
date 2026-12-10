/**
 * @uso        Obtener el favicon de un sitio a partir de un dominio o URL
 * @funciones  normalizarDominio, esDominioPrivado, normalizarTamanoFavicon, urlFaviconProveedor,
 *             claveCacheFavicon, obtenerFaviconCache, guardarFaviconCache, limpiarCacheFavicons
 * @datos      Dominio normalizado y URLs de favicon; caché en memoria por dominio y tamaño
 * @eventos    Ninguno
 * @estados    Caché de resultados (cargado o fallido) para evitar solicitudes repetidas
 * @usadoPor   Favicon, funciones que muestren sitios por dominio
 */

const TAMANO_POR_DEFECTO = 128;
const TAMANO_MINIMO = 16;
const TAMANO_MAXIMO = 256;
const CACHE = new Map();

/**
 * Convierte un dominio o una URL completa en un dominio normalizado.
 * Elimina protocolo, credenciales, puerto, ruta, parámetros y fragmento.
 * Conserva subdominios: `https://comfama.airavirtual.com/login` → `comfama.airavirtual.com`.
 *
 * @param {string} valor dominio o URL
 * @returns {string} dominio normalizado o cadena vacía si no es válido
 */
export function normalizarDominio(valor) {
  const original = String(valor ?? "").trim();
  if (!original) return "";

  // Descarta esquemas que no son web; acepta dominios sin esquema y URLs protocol-relative.
  if (/^[a-z][a-z0-9+.-]*:/i.test(original) && !/^https?:/i.test(original)) return "";
  const conEsquema = /^https?:\/\//i.test(original)
    ? original
    : `https://${original.replace(/^\/\//, "")}`;

  let url;
  try {
    url = new URL(conEsquema);
  } catch {
    return "";
  }

  let dominio = url.hostname.toLowerCase();
  if (dominio.endsWith(".")) dominio = dominio.slice(0, -1);
  return dominio;
}

/** Evita enviar IP privadas o nombres locales a un proveedor externo. */
export function esDominioPrivado(dominio) {
  const host = normalizarDominio(dominio);
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  if (host.includes(":")) return true;

  const octetos = host.split(".").map(Number);
  if (octetos.length !== 4 || octetos.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }

  return octetos[0] === 10
    || octetos[0] === 127
    || (octetos[0] === 172 && octetos[1] >= 16 && octetos[1] <= 31)
    || (octetos[0] === 192 && octetos[1] === 168)
    || (octetos[0] === 169 && octetos[1] === 254)
    || octetos[0] === 0;
}

/**
 * Ajusta el tamaño solicitado al rango admitido por el servicio de favicons.
 *
 * @param {number|string} tamano tamaño en píxeles
 * @param {number} [porDefecto=128] valor usado cuando el tamaño no es válido
 * @returns {number} tamaño entre 16 y 256
 */
export function normalizarTamanoFavicon(tamano, porDefecto = TAMANO_POR_DEFECTO) {
  const numero = Number(tamano);
  if (!Number.isFinite(numero) || numero <= 0) return porDefecto;
  return Math.min(TAMANO_MAXIMO, Math.max(TAMANO_MINIMO, Math.round(numero)));
}

/**
 * URL del favicon en el servicio principal de Google.
 *
 * @param {string} dominio dominio o URL
 * @param {number|string} [tamano=128] tamaño en píxeles
 * @returns {string} URL del favicon o cadena vacía si el dominio no es válido
 */
export function urlFaviconGoogle(dominio, tamano = TAMANO_POR_DEFECTO) {
  const normalizado = normalizarDominio(dominio);
  if (!normalizado) return "";
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(normalizado)}&sz=${normalizarTamanoFavicon(tamano)}`;
}

/** URL del proveedor de favicon, con respuesta de imagen genérica cuando el sitio no tiene icono. */
export function urlFaviconProveedor(dominio) {
  const normalizado = normalizarDominio(dominio);
  if (!normalizado || esDominioPrivado(normalizado)) return "";
  return `https://icon.horse/icon/${encodeURIComponent(normalizado)}`;
}

/** Clave estable usada por la caché de favicons. */
export function claveCacheFavicon(dominio, tamano) {
  const normalizado = normalizarDominio(dominio);
  if (!normalizado) return "";
  return `${normalizado}|${normalizarTamanoFavicon(tamano)}`;
}

/** Devuelve el resultado cacheado de un favicon, o `null` si aún no se conoce. */
export function obtenerFaviconCache(clave) {
  return clave ? CACHE.get(clave) ?? null : null;
}

/** Guarda el resultado de un favicon para reutilizarlo en montajes posteriores. */
export function guardarFaviconCache(clave, resultado) {
  if (clave && resultado) CACHE.set(clave, resultado);
}

/** Vacía la caché; útil en pruebas o al cerrar sesión. */
export function limpiarCacheFavicons() {
  CACHE.clear();
}
