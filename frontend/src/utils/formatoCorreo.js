/** Utilidades para separar y validar múltiples correos electrónicos en contactos. */

const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Separa correos guardados con delimitadores, los normaliza y elimina duplicados. */
export function separarCorreosContacto(valor) {
  const lista = Array.isArray(valor)
    ? valor
    : String(valor ?? "").split(/[,;\n]+/);
  const vistos = new Set();
  const resultado = [];

  for (const parte of lista) {
    const limpio = String(parte ?? "").trim();
    if (!limpio) continue;
    const clave = limpio.toLocaleLowerCase();
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    resultado.push(limpio);
  }

  return resultado;
}

/** Valida el formato básico y longitud RFC de un correo electrónico individual. */
export function esCorreoValido(valor) {
  const limpio = String(valor ?? "").trim();
  return Boolean(limpio && limpio.length <= 254 && REGEX_CORREO.test(limpio));
}
