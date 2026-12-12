/** Utilidades para mostrar y comparar teléfonos colombianos. */
const INDICATIVO_COLOMBIA = "57";

function soloDigitos(valor) {
  return String(valor ?? "").replace(/\D/g, "");
}

/** Separa teléfonos guardados con delimitadores o concatenados por versiones antiguas. */
export function separarTelefonosContacto(valor) {
  const partes = String(valor ?? "")
    .split(/[,;\n]+|(?=\+)/)
    .map((parte) => parte.trim())
    .filter(Boolean)
    .flatMap((parte) => {
      const digitos = soloDigitos(parte);
      // Algunas importaciones antiguas guardaron los números sin separadores.
      // Reconoce grupos nacionales de 10 dígitos o internacionales +57 de 12.
      if (digitos.startsWith(INDICATIVO_COLOMBIA) && digitos.length > 12 && digitos.length % 12 === 0)
        return digitos.match(/.{12}/g) || [parte];
      if (digitos.length > 10 && digitos.length % 10 === 0)
        return digitos.match(/.{10}/g) || [parte];
      return [parte];
    });
  const vistos = new Set();
  return partes.filter((parte) => {
    const clave = normalizarTelefonoColombia(parte);
    if (!clave || vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

/** Devuelve los diez dígitos nacionales, quitando +57 o 0057 cuando está presente. */
export function normalizarTelefonoColombia(valor) {
  let digitos = soloDigitos(valor);
  if (digitos.startsWith("00")) digitos = digitos.slice(2);
  if (digitos.startsWith(INDICATIVO_COLOMBIA) && digitos.length === 12)
    return digitos.slice(2);
  return digitos;
}

/** Muestra teléfonos colombianos de diez dígitos como +57 300 123 4567. */
export function formatearTelefonoColombia(valor) {
  const original = String(valor ?? "").trim();
  if (!original) return "";
  let digitos = soloDigitos(original);
  if (digitos.startsWith("00")) digitos = digitos.slice(2);
  if (digitos.startsWith("57") && digitos.length === 12) {
    const nacional = digitos.slice(2);
    return `+57 ${nacional.slice(0, 3)} ${nacional.slice(3, 6)} ${nacional.slice(6)}`;
  }
  if (digitos.startsWith("58")) {
    let nacional = digitos.slice(2);
    if (nacional.length === 11 && nacional.startsWith("0")) nacional = nacional.slice(1);
    if (nacional.length === 10) {
      return `+58 ${nacional.slice(0, 3)} ${nacional.slice(3, 6)} ${nacional.slice(6)}`;
    }
  }
  if (digitos.startsWith("52")) {
    let nacional = digitos.slice(2);
    if (nacional.length === 11 && nacional.startsWith("1")) nacional = nacional.slice(1);
    if (nacional.length === 10) {
      const lada = new Set(["33", "55", "81"]).has(nacional.slice(0, 2)) ? 2 : 3;
      return `+52 ${nacional.slice(0, lada)} ${nacional.slice(lada, lada + 4)} ${nacional.slice(lada + 4)}`;
    }
  }
  if (digitos.startsWith("1") && digitos.length === 11) {
    const nacional = digitos.slice(1);
    return `+1 ${nacional.slice(0, 3)} ${nacional.slice(3, 6)} ${nacional.slice(6)}`;
  }
  if (digitos.length === 11 && digitos.startsWith("0") && "24".includes(digitos[1])) {
    const nacional = digitos.slice(1);
    return `+58 ${nacional.slice(0, 3)} ${nacional.slice(3, 6)} ${nacional.slice(6)}`;
  }
  const nacional = normalizarTelefonoColombia(original);
  if (nacional.length === 10) {
    return `+57 ${nacional.slice(0, 3)} ${nacional.slice(3, 6)} ${nacional.slice(6)}`;
  }
  return original;
}
