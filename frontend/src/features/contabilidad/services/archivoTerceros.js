/**
 * @uso        Valida y exporta registros de terceros en archivos CSV/Excel
 * @funciones  exportarTerceros, leerTerceros, claveDocumentoTercero
 * @datos      Datos fiscales y de contacto de clientes y proveedores
 * @eventos    Descarga de archivos
 * @estados    Ninguno
 * @usadoPor   TercerosModal
 */
import * as XLSX from "xlsx";

export const COLUMNAS_TERCEROS = [
  "nombre", "tipo_documento", "numero_documento", "digito_verificacion",
  "tipo", "correo", "telefono", "direccion", "regimen",
];

const ALIAS = new Map([
  ["nombre", "nombre"], ["tipodocumento", "tipo_documento"],
  ["numerodocumento", "numero_documento"], ["documento", "numero_documento"],
  ["digitoverificacion", "digito_verificacion"], ["dv", "digito_verificacion"],
  ["tipo", "tipo"], ["correo", "correo"], ["email", "correo"],
  ["telefono", "telefono"], ["direccion", "direccion"], ["regimen", "regimen"],
]);

function normalizarEncabezado(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

// Repara texto UTF-8 que fue leído como Windows-1252/Latin-1 antes de guardarse en CSV.
function repararTexto(valor) {
  const texto = String(valor ?? "");
  if (!/[ÃÂ]/.test(texto)) return texto;
  try {
    const bytes = Uint8Array.from(texto, (caracter) => caracter.charCodeAt(0));
    const reparado = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return reparado;
  } catch {
    return texto;
  }
}

/** Clave documental compatible con la normalización del servicio de terceros. */
export function claveDocumentoTercero(tercero) {
  return `${String(tercero?.tipo_documento ?? tercero?.tipoDocumento ?? "").trim().toLowerCase()}|${String(tercero?.numero_documento ?? tercero?.numeroDocumento ?? "").replace(/[.\-\s]/g, "").toUpperCase()}`;
}

/** Descarga el catálogo activo de terceros como CSV o Excel. */
export function exportarTerceros(terceros, formato) {
  const filas = terceros.map((tercero) => Object.fromEntries(
    COLUMNAS_TERCEROS.map((campo) => [campo, tercero[campo] ?? ({ tipo_documento: tercero.tipoDocumento, numero_documento: tercero.numeroDocumento, digito_verificacion: tercero.digitoVerificacion })[campo] ?? ""]),
  ));
  const hoja = XLSX.utils.json_to_sheet(filas, { header: COLUMNAS_TERCEROS });
  hoja["!cols"] = COLUMNAS_TERCEROS.map((campo) => ({ wch: Math.max(16, campo.length + 2) }));
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, "Terceros");
  const extension = formato === "csv" ? "csv" : "xlsx";
  XLSX.writeFile(libro, `terceros-finapp.${extension}`, { bookType: extension });
}

/** Lee un libro y reporta registros válidos, errores por fila y duplicados internos. */
export function leerTerceros(hoja) {
  const filas = XLSX.utils.sheet_to_json(hoja, { defval: "", raw: true });
  if (!filas.length) return { terceros: [], errores: [], duplicados: 0 };
  const encabezados = new Map(Object.keys(filas[0]).map((campo) => [
    ALIAS.get(normalizarEncabezado(campo)), campo,
  ]));
  const faltantes = ["nombre", "tipo_documento", "numero_documento", "tipo"]
    .filter((campo) => !encabezados.has(campo));
  if (faltantes.length) {
    return { terceros: [], errores: [`Faltan columnas obligatorias: ${faltantes.join(", ")}.`], duplicados: 0 };
  }

  const terceros = [];
  const errores = [];
  const documentos = new Set();
  let duplicados = 0;
  filas.forEach((fila, indice) => {
    if (Object.values(fila).every((valor) => String(valor ?? "").trim() === "")) return;
    const dato = (campo) => fila[encabezados.get(campo)] ?? "";
    const nombre = repararTexto(dato("nombre")).trim().replace(/\s+/g, " ");
    const tipoDocumentoOriginal = String(dato("tipo_documento")).trim().toLowerCase();
    const tipoDocumento = tipoDocumentoOriginal === "cc" ? "cedula" : tipoDocumentoOriginal;
    const numeroDocumento = String(dato("numero_documento")).trim().replace(/[.\-\s]/g, "").toUpperCase();
    const tipo = String(dato("tipo")).trim().toLowerCase();
    const dvTexto = String(dato("digito_verificacion")).trim();
    const correo = repararTexto(dato("correo")).trim();
    const digitoVerificacion = dvTexto ? Number(dvTexto) : null;
    const fallas = [];
    if (!nombre) fallas.push("falta nombre");
    if (nombre.length > 255) fallas.push("nombre supera 255 caracteres");
    if (!["nit", "cedula", "pasaporte", "otro"].includes(tipoDocumento)) fallas.push("tipo_documento debe ser nit, cedula, pasaporte u otro");
    if (!numeroDocumento || numeroDocumento.length > 30) fallas.push("número de documento inválido");
    if (!["cliente", "proveedor", "ambos"].includes(tipo)) fallas.push("tipo debe ser cliente, proveedor o ambos");
    if (dvTexto && (!Number.isInteger(digitoVerificacion) || digitoVerificacion < 0 || digitoVerificacion > 9)) fallas.push("el dígito de verificación debe estar entre 0 y 9");
    if (tipoDocumento !== "nit" && digitoVerificacion !== null) fallas.push("el dígito de verificación solo aplica para NIT");
    if (correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) fallas.push("correo inválido");
    if (correo.length > 254) fallas.push("correo supera 254 caracteres");
    if (fallas.length) {
      errores.push(`Fila ${indice + 2}: ${fallas.join("; ")}.`);
      return;
    }
    const tercero = {
      nombre,
      tipo_documento: tipoDocumento,
      numero_documento: numeroDocumento,
      digito_verificacion: digitoVerificacion,
      tipo,
      correo: correo || null,
      telefono: repararTexto(dato("telefono")).trim() || null,
      direccion: repararTexto(dato("direccion")).trim() || null,
      regimen: repararTexto(dato("regimen")).trim() || null,
    };
    const clave = claveDocumentoTercero(tercero);
    if (documentos.has(clave)) {
      duplicados += 1;
      return;
    }
    documentos.add(clave);
    terceros.push(tercero);
  });
  return { terceros, errores, duplicados };
}
