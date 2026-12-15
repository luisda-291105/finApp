/**
 * @uso        Lee y exporta archivos del formato contable de FinApp
 * @funciones  exportarMovimientos, leerMovimientos
 * @datos      Fecha, valor, descripción, tipo, ámbito y datos opcionales del movimiento
 * @eventos    Descarga de archivos
 * @estados    Ninguno
 * @usadoPor   ImportarExportarMovimientos
 */
import * as XLSX from "xlsx";

export const COLUMNAS_MOVIMIENTOS = [
  "idMovimiento", "usuario_id", "fecha", "valor", "descripcion", "nota", "referencia",
  "tipo", "ambito", "categoria", "medio_pago", "tercero_id", "retencion",
  "tarifa_iva", "adjunto", "creado_en", "anulado_en", "motivo_anulacion",
  "recuperado_en",
];

const normalizarTextoClave = (valor) => String(valor ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .toLowerCase()
  .replace(/\s+/g, " ");

/** Claves de duplicado: fecha de factura + referencia; o campos base si no hay referencia. */
export function clavesDuplicadoMovimiento(movimiento) {
  const fechaFactura = fechaDe(movimiento.fecha);
  const referencia = normalizarTextoClave(movimiento.referencia);
  const claves = [];
  if (referencia) claves.push(JSON.stringify(["referencia", fechaFactura, referencia]));
  claves.push(JSON.stringify([
    "movimiento",
    fechaFactura,
    Number(movimiento.valor ?? movimiento.monto),
    normalizarTextoClave(movimiento.tipo),
    normalizarTextoClave(movimiento.ambito),
    normalizarTextoClave(movimiento.descripcion ?? movimiento.concepto),
  ]));
  return claves;
}

const ALIAS = new Map([
  ["id", "idMovimiento"], ["idmovimiento", "idMovimiento"], ["idmovimientos", "idMovimiento"],
  ["usuarioid", "usuario_id"], ["fecha", "fecha"], ["valor", "valor"],
  ["monto", "valor"], ["descripcion", "descripcion"], ["concepto", "descripcion"],
  ["nota", "nota"], ["referencia", "referencia"], ["tipo", "tipo"],
  ["ambito", "ambito"], ["categoria", "categoria"],
  ["mediopago", "medio_pago"], ["terceroid", "tercero_id"],
  ["retencion", "retencion"], ["tarifaiva", "tarifa_iva"],
  ["adjunto", "adjunto"], ["creadoen", "creado_en"],
  ["anuladoen", "anulado_en"], ["motivoanulacion", "motivo_anulacion"],
  ["recuperadoen", "recuperado_en"],
  // Compatibilidad con la plantilla anterior de movimientos por bolsillo.
  ["origentipo", "medio_pago"],
  ["nombreorigen", "medio_pago"],
]);

const normalizarEncabezado = (valor) => String(valor ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]/g, "");

function fechaDe(valor) {
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return `${valor.getFullYear()}-${String(valor.getMonth() + 1).padStart(2, "0")}-${String(valor.getDate()).padStart(2, "0")}`;
  }
  if (typeof valor === "number") {
    const fecha = XLSX.SSF.parse_date_code(valor);
    if (fecha) return `${fecha.y}-${String(fecha.m).padStart(2, "0")}-${String(fecha.d).padStart(2, "0")}`;
  }
  const texto = String(valor ?? "").trim();
  const iso = texto.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  const local = texto.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (local) return `${local[3]}-${local[2].padStart(2, "0")}-${local[1].padStart(2, "0")}`;
  return "";
}

function enteroDe(valor) {
  if (typeof valor === "number") return Number.isSafeInteger(valor) ? valor : NaN;
  let texto = String(valor ?? "").trim().replace(/[^\d,.-]/g, "");
  if (texto.includes(",") && texto.includes(".")) {
    texto = texto.lastIndexOf(",") > texto.lastIndexOf(".")
      ? texto.replace(/\./g, "").replace(",", ".")
      : texto.replace(/,/g, "");
  } else if (texto.includes(",")) {
    texto = /,\d{1,2}$/.test(texto) ? texto.replace(",", ".") : texto.replace(/,/g, "");
  } else if (/\.\d{3}$/.test(texto)) {
    texto = texto.replace(/\./g, "");
  }
  const numero = Number(texto);
  return Number.isSafeInteger(numero) ? numero : NaN;
}

function campoPorAlias(encabezados) {
  return new Map(encabezados.map((encabezado) => [
    ALIAS.get(normalizarEncabezado(encabezado)), encabezado,
  ]));
}

function instanteDe(valor) {
  const texto = String(valor ?? "").trim();
  const normalizado = texto.replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{1,2}):/, (_, fecha, hora) => `${fecha}T${hora.padStart(2, "0")}:`);
  const instante = Date.parse(normalizado);
  return Number.isNaN(instante) ? null : instante;
}

/** Descarga movimientos en CSV o Excel con las columnas contables del backend. */
export function exportarMovimientos(movimientos, formato) {
  const filas = movimientos.map((movimiento) => Object.fromEntries(
    COLUMNAS_MOVIMIENTOS.map((campo) => [
      campo,
      campo === "idMovimiento" ? (movimiento.idMovimiento ?? movimiento.id ?? "") : (movimiento[campo] ?? ""),
    ]),
  ));
  const hoja = XLSX.utils.json_to_sheet(filas, { header: COLUMNAS_MOVIMIENTOS });
  hoja["!cols"] = COLUMNAS_MOVIMIENTOS.map((campo) => ({ wch: Math.max(14, campo.length + 2) }));
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, "Movimientos");
  const extension = formato === "csv" ? "csv" : "xlsx";
  XLSX.writeFile(libro, `movimientos-contables-finapp.${extension}`, { bookType: extension });
}

/** Interpreta el CSV/Excel y devuelve payloads aceptados por MovimientoCrear. */
export function leerMovimientos(datos) {
  const filas = XLSX.utils.sheet_to_json(datos, { defval: "", raw: true });
  if (filas.length === 0) return { movimientos: [], errores: ["El archivo no contiene filas de movimientos."] };
  const encabezados = campoPorAlias(Object.keys(filas[0]));
  const obtener = (fila, campo) => fila[encabezados.get(campo)] ?? "";
  const faltantes = ["fecha", "valor", "descripcion", "tipo"].filter((campo) => !encabezados.has(campo));
  if (faltantes.length) return { movimientos: [], errores: [`Faltan columnas requeridas: ${faltantes.join(", ")}.`] };

  const movimientos = [];
  const errores = [];
  filas.forEach((fila, indice) => {
    if (Object.values(fila).every((valor) => String(valor ?? "").trim() === "")) return;
    const numeroFila = indice + 2;
    const fecha = fechaDe(obtener(fila, "fecha"));
    const valor = enteroDe(obtener(fila, "valor"));
    const descripcion = String(obtener(fila, "descripcion") ?? "").trim();
    const tipoEntrada = String(obtener(fila, "tipo")).trim().toLowerCase();
    const tipo = ({ ingreso: "ingreso", gasto: "gasto", bolsillo: "bolsillo", ahorro: "bolsillo", transferencia: "gasto" })[tipoEntrada] || "";
    const ambito = String(obtener(fila, "ambito") || "personal").trim().toLowerCase();
    const anuladoEn = String(obtener(fila, "anulado_en") ?? "").trim();
    const recuperadoEn = String(obtener(fila, "recuperado_en") ?? "").trim();
    const tiempoAnulacion = instanteDe(anuladoEn);
    const tiempoRecuperacion = instanteDe(recuperadoEn);
    const anuladoSigueVigente = anuladoEn && (!recuperadoEn || tiempoRecuperacion === null || tiempoAnulacion === null || tiempoRecuperacion <= tiempoAnulacion);
    const fallas = [];
    const partesFecha = fecha.split("-").map(Number);
    const fechaUtc = new Date(Date.UTC(partesFecha[0], partesFecha[1] - 1, partesFecha[2]));
    const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(fecha) && fechaUtc.getUTCFullYear() === partesFecha[0] && fechaUtc.getUTCMonth() === partesFecha[1] - 1 && fechaUtc.getUTCDate() === partesFecha[2];
    if (!fechaValida) fallas.push("fecha inválida");
    if (!Number.isSafeInteger(valor) || valor <= 0) fallas.push("valor debe ser un entero mayor que cero");
    if (!descripcion) fallas.push("falta descripción");
    if (descripcion.length > 255) fallas.push("descripción supera 255 caracteres");
    if (!tipo) fallas.push("tipo debe ser ingreso, gasto o bolsillo");
    if (!["personal", "negocio"].includes(ambito)) fallas.push("ámbito debe ser personal o negocio");
    if (anuladoSigueVigente) fallas.push("el movimiento permanece anulado y no se puede importar como vigente");

    const retencionTexto = String(obtener(fila, "retencion") ?? "").trim();
    const retencion = retencionTexto ? enteroDe(retencionTexto) : null;
    const ivaTexto = String(obtener(fila, "tarifa_iva") ?? "").trim().replace(",", ".");
    const iva = ivaTexto ? Number(ivaTexto) : null;
    if (retencionTexto && (!Number.isSafeInteger(retencion) || retencion < 0)) fallas.push("retención debe ser un entero igual o mayor a cero");
    if (ivaTexto && (!Number.isFinite(iva) || iva < 0 || iva > 100)) fallas.push("tarifa de IVA debe estar entre 0 y 100");
    if (fallas.length) {
      errores.push(`Fila ${numeroFila}: ${fallas.join("; ")}.`);
      return;
    }

    const idMovimiento = String(obtener(fila, "idMovimiento") ?? "").trim() || null;
    movimientos.push({
      idMovimiento,
      fecha,
      valor,
      descripcion,
      tipo,
      ambito,
      nota: String(obtener(fila, "nota") ?? "").trim() || null,
      referencia: String(obtener(fila, "referencia") ?? "").trim() || null,
      categoria: String(obtener(fila, "categoria") ?? "").trim() || null,
      medio_pago: String(obtener(fila, "medio_pago") ?? "").trim() || null,
      tercero_id: String(obtener(fila, "tercero_id") ?? "").trim() || null,
      retencion,
      tarifa_iva: iva,
      adjunto: String(obtener(fila, "adjunto") ?? "").trim() || null,
    });
  });
  return { movimientos, errores };
}
