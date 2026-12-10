/**
 * @uso        Proponer un nombre legible a partir del dominio de una credencial
 * @funciones  generarNombreDesdeDominio(dominio), normalizarNombreCredencial(nombre)
 * @datos      Dominio o URL introducida en el formulario
 * @eventos    N/A
 * @estados    N/A
 * @usadoPor   CredencialFormularioModal
 */
const SUFIJOS_COMPUESTOS = new Set([
  "com.ar", "com.au", "com.br", "com.co", "com.mx", "com.tr", "co.in",
  "co.jp", "co.nz", "co.uk", "com.sg", "com.tw", "com.ua", "com.ve",
]);

/**
 * Extrae la etiqueta registrable más probable como nombre hasta el primer punto.
 * @param {string} dominio dominio o URL
 * @returns {string} nombre sugerido, o cadena vacía si no puede inferirse
 */
export function generarNombreDesdeDominio(dominio) {
  const entrada = String(dominio ?? "").trim();
  if (!entrada || /^[a-z][a-z\d+.-]*:\/\/(?:localhost|\d{1,3}(?:\.\d{1,3}){3})/i.test(entrada)) return "";

  let host;
  try {
    host = new URL(/^https?:\/\//i.test(entrada) ? entrada : `https://${entrada}`).hostname
      .toLowerCase()
      .replace(/\.$/, "");
  } catch {
    return "";
  }

  if (host === "localhost" || host.includes(":") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return "";
  const partes = host.split(".");
  if (partes.length < 2 || partes.some((parte) => !parte)) return "";
  if (partes[0] === "www") partes.shift();
  if (partes.length < 2) return "";

  const sufijo = partes.slice(-2).join(".");
  const etiqueta = partes[partes.length - (SUFIJOS_COMPUESTOS.has(sufijo) ? 3 : 2)];
  if (!etiqueta || /^\d+$/.test(etiqueta)) return "";

  return etiqueta.toLowerCase();
}

/**
 * Conserva solo el nombre anterior al primer punto, ignorando prefijos web comunes.
 * @param {string} nombre texto escrito o pegado en el campo Nombre
 * @returns {string} nombre sin protocolo, www ni dominio después del primer punto
 */
export function normalizarNombreCredencial(nombre) {
  const original = String(nombre ?? "").trim();
  const sinPrefijos = original
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "");
  const nombreCorto = sinPrefijos.split(/[./?#]/, 1)[0].trim();
  return nombreCorto || original;
}
