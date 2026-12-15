/**
 * @uso        Lee plantillas CSV/XLSX y genera copias CSV/XLSX de credenciales
 * @funciones  leerArchivoCredenciales, descargarCredenciales
 * @datos      Convierte entre filas de archivo y los campos exportables de una credencial
 * @eventos    Ninguno
 * @estados    Ninguno
 * @usadoPor   ImportarCredencialesModal y ExportarCredencialesModal
 */

const ENCABEZADOS = ["titulo", "nombre", "dominio", "recurso", "usuario", "contrasena", "descripcion", "imagen"];
const MAX_ARCHIVO_BYTES = 10 * 1024 * 1024;
const MAX_FILAS = 500;
const ALIAS = {
  titulo: ["titulo", "title"],
  nombre: ["nombre", "name", "servicio", "sitio"],
  dominio: ["dominio", "domain", "dns", "host", "url", "website"],
  recurso: ["recurso", "resource"],
  usuario: ["usuario", "username", "loginusername", "loginuser", "user", "cuenta", "account"],
  contrasena: ["contrasena", "password", "loginpassword", "clave", "secret"],
  descripcion: ["descripcion", "description", "nota", "note"],
  imagen: ["imagen", "imagenurl", "image", "imageurl", "icono", "icon", "favicon"],
};
const TIPOS_ARCHIVO = [".csv", ".xlsx"];

function normalizarEncabezado(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function desprotegerCampo(valor) {
  const texto = String(valor ?? "");
  return /^'[\t\r\n ]*[=+\-@]/.test(texto) ? texto.slice(1) : texto;
}

async function leerTextoCSV(archivo) {
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const texto = new TextDecoder("utf-8").decode(bytes);
  if (texto.includes("\uFFFD")) return new TextDecoder("windows-1252").decode(bytes);
  return texto;
}

function detectarDelimitador(texto) {
  let entreComillas = false;
  let comas = 0;
  let puntosYComas = 0;
  for (let indice = 0; indice < texto.length; indice += 1) {
    const caracter = texto[indice];
    if (caracter === '"') {
      if (entreComillas && texto[indice + 1] === '"') indice += 1;
      else entreComillas = !entreComillas;
    } else if (caracter === "\n" || caracter === "\r") {
      if (!entreComillas) break;
    } else if (!entreComillas && caracter === ",") comas += 1;
    else if (!entreComillas && caracter === ";") puntosYComas += 1;
  }
  return puntosYComas > comas ? ";" : ",";
}

function parsearCSV(texto) {
  const filas = [];
  let fila = [];
  let campo = "";
  let entreComillas = false;
  const fuente = texto.replace(/^\uFEFF/, "");
  const delimitador = detectarDelimitador(fuente);

  for (let indice = 0; indice < fuente.length; indice += 1) {
    const caracter = fuente[indice];
    if (caracter === '"') {
      if (entreComillas && fuente[indice + 1] === '"') {
        campo += '"';
        indice += 1;
      } else {
        entreComillas = !entreComillas;
      }
    } else if (caracter === delimitador && !entreComillas) {
      fila.push(campo);
      campo = "";
    } else if ((caracter === "\n" || caracter === "\r") && !entreComillas) {
      if (caracter === "\r" && fuente[indice + 1] === "\n") indice += 1;
      fila.push(campo);
      if (fila.some((celda) => String(celda).trim() !== "")) filas.push(fila);
      fila = [];
      campo = "";
    } else {
      campo += caracter;
    }
  }
  if (entreComillas) throw new Error("El CSV contiene comillas sin cerrar.");
  fila.push(campo);
  if (fila.some((celda) => String(celda).trim() !== "")) filas.push(fila);
  return filas;
}

function filasDeMatriz(matriz) {
  if (!matriz.length) throw new Error("El archivo no contiene filas.");
  const encabezados = matriz[0].map(normalizarEncabezado);
  const indices = Object.fromEntries(
    Object.entries(ALIAS).map(([campo, alias]) => [
      campo,
      encabezados.findIndex((encabezado) => alias.includes(encabezado)),
    ]),
  );
  if (![indices.titulo, indices.nombre, indices.dominio, indices.recurso].some((indice) => indice !== -1)
    || indices.usuario === -1 || indices.contrasena === -1) {
    throw new Error("Incluye usuario y contrasena, y al menos una columna entre titulo, nombre, dominio o recurso.");
  }

  const datos = matriz.slice(1).filter((fila) => fila.some((celda) => String(celda).trim() !== ""));
  if (datos.length > MAX_FILAS) throw new Error(`El archivo supera el límite de ${MAX_FILAS} credenciales por importación.`);
  return datos.map((fila, indice) => {
    const leer = (columna) => columna === -1 ? "" : desprotegerCampo(fila[columna]).trim();
    const dominio = leer(indices.dominio);
    const recurso = leer(indices.recurso);
    const titulo = leer(indices.titulo);
    const nombreArchivo = leer(indices.nombre);
    const nombre = nombreArchivo || (!dominio && !titulo ? recurso : "");
    return {
      numeroFila: indice + 2,
      titulo,
      nombre,
      dominio,
      recurso,
      usuario: leer(indices.usuario),
      contrasena: desprotegerCampo(fila[indices.contrasena]),
      descripcion: leer(indices.descripcion),
      imagen: leer(indices.imagen),
    };
  });
}

/** Lee y valida el formato de entrada, sin enviar el contenido del archivo al backend. */
export async function leerArchivoCredenciales(archivo) {
  if (archivo.size > MAX_ARCHIVO_BYTES) throw new Error("El archivo no puede superar 10 MB.");
  const nombre = String(archivo?.name || "").toLowerCase();
  if (nombre.endsWith(".csv")) {
    return filasDeMatriz(parsearCSV(await leerTextoCSV(archivo)));
  }
  if (nombre.endsWith(".xlsx")) {
    const XLSX = await import("xlsx");
    const libro = XLSX.read(await archivo.arrayBuffer(), {
      type: "array",
      cellText: true,
      sheets: [0],
      sheetRows: MAX_FILAS + 2,
    });
    const hoja = libro.Sheets[libro.SheetNames[0]];
    if (!hoja) throw new Error("El libro no contiene una hoja para importar.");
    return filasDeMatriz(XLSX.utils.sheet_to_json(hoja, { header: 1, defval: "", raw: false }));
  }
  throw new Error(`Formato no admitido. Usa ${TIPOS_ARCHIVO.join(" o ")}.`);
}

function protegerFormula(valor) {
  const texto = String(valor ?? "");
  return /^[\t\r\n ]*[=+\-@]/.test(texto) ? `'${texto}` : texto;
}

function nombreArchivo(extension) {
  const fecha = new Date().toISOString().slice(0, 10);
  return `credenciales-finapp-${fecha}.${extension}`;
}

function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.style.display = "none";
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function celdasDeExportacion(credenciales) {
  return [ENCABEZADOS, ...credenciales.map((credencial) => [
    protegerFormula(credencial.titulo),
    protegerFormula(credencial.nombre),
    protegerFormula(credencial.dominio),
    protegerFormula(credencial.recurso),
    protegerFormula(credencial.usuario),
    protegerFormula(credencial.contrasena),
    protegerFormula(credencial.descripcion),
    protegerFormula(credencial.imagen ?? credencial.imagen_url),
  ])];
}

function descargarCSV(credenciales) {
  const contenido = celdasDeExportacion(credenciales)
    .map((fila) => fila.map((valor) => `"${String(valor).replaceAll('"', '""')}"`).join(","))
    .join("\r\n");
  descargarBlob(new Blob(["\uFEFF", contenido], { type: "text/csv;charset=utf-8" }), nombreArchivo("csv"));
}

async function descargarExcel(credenciales) {
  const XLSX = await import("xlsx");
  const libro = XLSX.utils.book_new();
  const hoja = XLSX.utils.aoa_to_sheet(celdasDeExportacion(credenciales));
  hoja["!cols"] = [{ wch: 24 }, { wch: 30 }, { wch: 32 }, { wch: 32 }, { wch: 30 }, { wch: 38 }, { wch: 40 }, { wch: 48 }];
  XLSX.utils.book_append_sheet(libro, hoja, "Credenciales");
  XLSX.writeFileXLSX(libro, nombreArchivo("xlsx"), { compression: true });
}

/** Descarga una exportación local en el formato elegido; el secreto no se envía a otro servidor. */
export async function descargarCredenciales(credenciales, formato) {
  if (formato === "csv") return descargarCSV(credenciales);
  if (formato === "xlsx") return descargarExcel(credenciales);
  throw new Error("El formato de exportación no está admitido.");
}
