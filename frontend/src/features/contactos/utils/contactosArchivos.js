/**
 * @uso        Importa y exporta contactos en CSV, Excel y vCard
 * @funciones  leerArchivoContactos, descargarContactos
 * @datos      Convierte archivos locales a los campos del contacto
 * @eventos    Ninguno
 * @estados    Ninguno
 * @usadoPor   Modales de importación y exportación de contactos
 */
import { separarTelefonosContacto } from "../../../utils/formatoTelefono";
import { separarCorreosContacto } from "../../../utils/formatoCorreo";

const CAMPOS = ["nombre", "telefono", "correo", "cargo", "empresa", "notas", "foto_url"];
const ETIQUETAS = { nombre: "Nombre", telefono: "Telefono", correo: "Correo", cargo: "Cargo", empresa: "Empresa", notas: "Notas", foto_url: "Foto URL" };

function desdoblarVCard(texto) {
  return texto.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
}
function leerVCard(texto) {
  const bloques = texto.split(/BEGIN:VCARD/i).slice(1).map((bloque) => bloque.split(/END:VCARD/i)[0]);
  return bloques.map((bloque, indice) => {
    const valores = {};
    for (const linea of desdoblarVCard(bloque)) {
      const separador = linea.indexOf(":");
      if (separador < 0) continue;
      const clave = linea.slice(0, separador).split(";")[0].toUpperCase();
      const valor = linea.slice(separador + 1).replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\").trim();
      if (clave === "FN") valores.nombre = valor;
      if (clave === "TEL") valores.telefono = valores.telefono ? `${valores.telefono}, ${valor}` : valor;
      if (clave === "EMAIL") valores.correo = valores.correo ? `${valores.correo}, ${valor}` : valor;
      if (clave === "TITLE") valores.cargo = valor;
      if (clave === "ORG") valores.empresa = valor;
      if (clave === "NOTE") valores.notas = valor;
      if (clave === "PHOTO" && /^https?:\/\//i.test(valor)) valores.foto_url = valor;
      if (clave === "N" && !valores.nombre) valores.nombre = valor.split(";").filter(Boolean).reverse().join(" ");
    }
    return { numeroFila: indice + 1, ...Object.fromEntries(CAMPOS.map((campo) => [campo, valores[campo] || ""])) };
  }).filter((fila) => fila.nombre || fila.telefono || fila.correo);
}
function parsearCSV(texto) {
  const delimitador = (texto.split(/\r?\n/, 1)[0].match(/;/g) || []).length > (texto.split(/\r?\n/, 1)[0].match(/,/g) || []).length ? ";" : ",";
  const filas = []; let fila = []; let celda = ""; let comillas = false;
  const fuente = texto.replace(/^\uFEFF/, "");
  for (let i = 0; i < fuente.length; i += 1) {
    const c = fuente[i];
    if (c === '"' && comillas && fuente[i + 1] === '"') { celda += '"'; i += 1; }
    else if (c === '"') comillas = !comillas;
    else if (c === delimitador && !comillas) { fila.push(celda); celda = ""; }
    else if ((c === "\n" || c === "\r") && !comillas) { if (c === "\r" && fuente[i + 1] === "\n") i += 1; fila.push(celda); if (fila.some((v) => v.trim())) filas.push(fila); fila = []; celda = ""; }
    else celda += c;
  }
  fila.push(celda); if (fila.some((v) => v.trim())) filas.push(fila);
  if (comillas || !filas.length) throw new Error("El archivo CSV no es válido.");
  const normalizar = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const encabezados = filas[0].map(normalizar);
  const columnas = {
    nombre: encabezados.map((h, i) => /^(nombre|name|fn|fullname|displayname)$/.test(h) ? i : -1).filter((i) => i >= 0),
    partesNombre: ["givenname", "additionalname", "familyname"].map((parte) => encabezados.indexOf(parte)),
    telefono: encabezados.map((h, i) => /^(telefonos?|tels?|phones?|telephones?)\d*(value)?$/.test(h) ? i : -1).filter((i) => i >= 0),
    correo: encabezados.map((h, i) => /^(correos?|emails?)\d*(value)?$/.test(h) || /^emailaddress\d*$/.test(h) ? i : -1).filter((i) => i >= 0),
    telefonosCorreos: encabezados.map((h, i) => /^telefonosycorreos$/.test(h) ? i : -1).filter((i) => i >= 0),
    cargo: encabezados.map((h, i) => /^(cargo|title|jobtitle|organization\d*title|org\d*title|puesto)$/.test(h) ? i : -1).filter((i) => i >= 0),
    empresa: encabezados.map((h, i) => /^(empresa|empresas|company|organization|organizacion|organizaciones|organization\d*name|organizacion\d*nombre|org\d*name)$/.test(h) ? i : -1).filter((i) => i >= 0),
    notas: encabezados.map((h, i) => /^(notas?|notes?)$/.test(h) ? i : -1).filter((i) => i >= 0),
    foto_url: encabezados.map((h, i) => /^(fotourl|photourl|imageurl|photo)$/.test(h) ? i : -1).filter((i) => i >= 0),
  };
  if (!columnas.nombre.length && !columnas.partesNombre.some((i) => i >= 0) && !columnas.telefono.length && !columnas.correo.length && !columnas.telefonosCorreos.length) throw new Error("El archivo debe incluir encabezados de nombre, teléfono o correo.");
  const leerPrimero = (row, indices) => indices.map((indice) => row[indice]?.trim() || "").find(Boolean) || "";
  const resultado = filas.slice(1).map((row, i) => {
    const nombreSeparado = columnas.partesNombre.map((indice) => indice < 0 ? "" : row[indice]?.trim() || "").filter(Boolean).join(" ");
    const combinado = leerPrimero(row, columnas.telefonosCorreos);
    const correoCombinado = combinado.match(/[\w.!#$%&'*+/=?^`{|}~-]+@[\w.-]+\.[a-z]{2,}/i)?.[0] || "";
    const telefonos = [
      ...columnas.telefono.flatMap((indice) => separarTelefonosContacto(row[indice])),
      ...separarTelefonosContacto(combinado),
    ];
    const vistos = new Set();
    const telefono = telefonos.filter((numero) => {
      const clave = numero.replace(/\D/g, "").replace(/^57(?=\d{10}$)/, "");
      if (!clave || vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    }).join(", ");
    return {
      numeroFila: i + 2,
      nombre: leerPrimero(row, columnas.nombre) || nombreSeparado,
      telefono,
      correo: leerPrimero(row, columnas.correo) || correoCombinado,
      cargo: leerPrimero(row, columnas.cargo),
      empresa: leerPrimero(row, columnas.empresa),
      notas: leerPrimero(row, columnas.notas),
      foto_url: leerPrimero(row, columnas.foto_url),
    };
  }).filter((row) => row.nombre || row.telefono || row.correo);
  if (resultado.length > 1000) throw new Error("El archivo supera el límite de 1.000 contactos por importación.");
  return resultado;
}
export async function leerArchivoContactos(archivo) {
  if (archivo.size > 10 * 1024 * 1024) throw new Error("El archivo no puede superar 10 MB.");
  const nombre = archivo.name.toLowerCase();
  if (nombre.endsWith(".vcf")) {
    const filas = leerVCard(await archivo.text());
    if (filas.length > 1000) throw new Error("El archivo supera el límite de 1.000 contactos por importación.");
    return filas;
  }
  if (nombre.endsWith(".csv")) return parsearCSV(await archivo.text());
  if (nombre.endsWith(".xlsx")) {
    const XLSX = await import("xlsx");
    const libro = XLSX.read(await archivo.arrayBuffer(), { type: "array", sheets: [0], sheetRows: 1002 });
    const matriz = XLSX.utils.sheet_to_json(libro.Sheets[libro.SheetNames[0]], { header: 1, defval: "", raw: false });
    const filas = parsearCSV(matriz.map((fila) => fila.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n"));
    if (filas.length > 1000) throw new Error("El archivo supera el límite de 1.000 contactos por importación.");
    return filas;
  }
  throw new Error("Formato no admitido. Usa CSV, Excel (.xlsx) o VCF (.vcf).");
}
function escapar(valor) { return String(valor ?? "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;"); }
function descargar(blob, nombre) { const url = URL.createObjectURL(blob); const enlace = document.createElement("a"); enlace.href = url; enlace.download = nombre; enlace.click(); URL.revokeObjectURL(url); }
export async function descargarContactos(contactos, formato) {
  const fecha = new Date().toISOString().slice(0, 10);
  const telefonosDe = (contacto) => separarTelefonosContacto(contacto.telefono);
  const correosDe = (contacto) => separarCorreosContacto(contacto.correo);
  if (formato === "vcf") {
    const tarjetas = contactos.map((c) => [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${escapar(c.nombre)}`,
      ...telefonosDe(c).map((telefono) => `TEL:${escapar(telefono)}`),
      ...correosDe(c).map((correo) => `EMAIL:${escapar(correo)}`),
      `TITLE:${escapar(c.cargo)}`,
      `ORG:${escapar(c.empresa)}`,
      `NOTE:${escapar(c.notas)}`,
      "END:VCARD",
    ].filter((linea) => !linea.endsWith(":" )).join("\r\n")).join("\r\n");
    descargar(new Blob([tarjetas], { type: "text/vcard;charset=utf-8" }), `finapp-contactos-${fecha}.vcf`); return;
  }
  const seguro = (valor) => { const texto = String(valor ?? ""); return /^[\t\r\n ]*[=+\-@]/.test(texto) ? `'${texto}` : texto; };
  const filas = [CAMPOS.map((campo) => ETIQUETAS[campo]), ...contactos.map((c) => CAMPOS.map((campo) => {
    if (campo === "telefono") return seguro(telefonosDe(c).join(", "));
    if (campo === "correo") return seguro(correosDe(c).join(", "));
    return seguro(c[campo] ?? "");
  }))];
  if (formato === "csv") { const csv = filas.map((f) => f.map((v) => `"${v.replaceAll('"', '""')}"`).join(",")).join("\r\n"); descargar(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }), `finapp-contactos-${fecha}.csv`); return; }
  const XLSX = await import("xlsx"); const libro = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas), "Contactos"); XLSX.writeFileXLSX(libro, `finapp-contactos-${fecha}.xlsx`);
}
