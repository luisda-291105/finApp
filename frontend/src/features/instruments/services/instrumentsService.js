/**
 * @uso        Acceso HTTP al módulo unificado de instrumentos
 * @funciones  listarInstrumentos, guardarInstrumento, gestionarMovimientos, importar y exportar
 * @datos      Normaliza las respuestas del backend y delega el transporte compartido
 * @eventos    Ninguno
 * @estados    Ninguno
 * @usadoPor   useInstrumentos y los modales de instrumentos
 */
import { getEndpoint } from "../../../config/api.config";
import { actualizar, crear, descargar, eliminar, obtener, subir } from "../../../services/httpServicio";

const base = () => getEndpoint("instrumentos.base");
const datosDe = (respuesta) => respuesta?.datos ?? respuesta?.data ?? respuesta;

export async function listarInstrumentos(filtros = {}) {
  const parametros = new URLSearchParams();
  Object.entries(filtros).forEach(([campo, valor]) => {
    if (valor) parametros.set(campo, valor);
  });
  const query = parametros.toString();
  return datosDe(await obtener(query ? `${base()}?${query}` : base()));
}

export async function obtenerInstrumento(id) {
  return datosDe(await obtener(`${base()}/${encodeURIComponent(id)}`));
}

export async function crearInstrumento(datos) {
  return datosDe(await crear(base(), datos));
}

export async function actualizarInstrumento(id, datos) {
  return datosDe(await actualizar(`${base()}/${encodeURIComponent(id)}`, datos));
}

export function eliminarInstrumento(id) {
  return eliminar(`${base()}/${encodeURIComponent(id)}`);
}

export async function listarMovimientosInstrumento(id, estado = "") {
  const query = estado ? `?movement_status=${encodeURIComponent(estado)}` : "";
  return datosDe(await obtener(`${base()}/${encodeURIComponent(id)}/movements${query}`));
}

export async function crearMovimientoInstrumento(id, datos) {
  return datosDe(await crear(`${base()}/${encodeURIComponent(id)}/movements`, datos));
}

export async function aplicarMovimientoInstrumento(id, movimientoId) {
  return datosDe(await fetchActualizar(
    `${base()}/${encodeURIComponent(id)}/movements/${encodeURIComponent(movimientoId)}/status`,
    { movement_status: "POSTED" },
  ));
}

async function fetchActualizar(ruta, datos) {
  return actualizar(ruta, datos);
}

export async function importarInstrumentos(archivo) {
  const formulario = new FormData();
  formulario.append("archivo", archivo);
  return datosDe(await subir(`${base()}/import`, formulario));
}

export async function descargarExportacion(formato) {
  const archivo = await descargar(`${base()}/export?format=${encodeURIComponent(formato)}`);
  guardarArchivo(archivo, `instrumentos-financieros.${formato}`);
}

export async function descargarPlantilla(formato = "xlsx") {
  const archivo = await descargar(`${base()}/import/template?formato=${encodeURIComponent(formato)}`);
  guardarArchivo(archivo, `plantilla-instrumentos.${formato}`);
}

function guardarArchivo(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}
