/**
 * @uso        Operaciones HTTP propias de contactos
 * @funciones  crearContacto, obtenerContactosPorUsuario, actualizarContacto, eliminarContacto
 * @datos      Delega transporte y rutas en capas compartidas
 * @eventos    Ninguno
 * @estados    Ninguno
 * @usadoPor   useContactos y CrearContactoModal
 */
import { getEndpoint } from "../../../config/api.config";
import {
  crear,
  obtener,
  actualizar,
  eliminar,
} from "../../../services/httpServicio";
const rutaBase = getEndpoint("contacto.base");

/** @param {object} contacto */
export function crearContacto(contacto) {
  return crear(rutaBase, contacto);
}
/** Importa en lote los contactos de Google; el backend evita duplicados por resourceName. */
export function importarContactosGoogle(contactos) {
  return crear(`${rutaBase}/importar-google`, contactos);
}
/** @param {string|number} idUsuario */
export function obtenerContactosPorUsuario(idUsuario) {
  return obtener(`${rutaBase}/usuario/${encodeURIComponent(idUsuario)}`);
}
/** @param {string|number} idContacto */
export function eliminarContacto(idContacto) {
  return eliminar(`${rutaBase}/${encodeURIComponent(idContacto)}`);
}
/** @param {string|number} idContacto @param {object} contacto */
export function actualizarContacto(idContacto, contacto) {
  return actualizar(`${rutaBase}/${encodeURIComponent(idContacto)}`, contacto);
}
/** Relaciona manualmente dos contactos propios. */
export function listarRelacionesContacto(idContacto) {
  return obtener(`${rutaBase}/${encodeURIComponent(idContacto)}/relaciones`);
}
export function crearRelacionContacto(idContacto, destinoId, tipo) {
  return crear(`${rutaBase}/${encodeURIComponent(idContacto)}/relaciones`, {
    destino_id: destinoId,
    tipo,
  });
}
export function eliminarRelacionContacto(idContacto, idRelacion) {
  return eliminar(
    `${rutaBase}/${encodeURIComponent(idContacto)}/relaciones?id_relacion=${encodeURIComponent(idRelacion)}`,
  );
}
/** @param {object} contacto */
export function obtenerContactos() {
  return obtener(rutaBase);
}
/** @param {string|number} idContacto */
export function obtenerContactoPorId(idContacto) {
  return obtener(
    `${getEndpoint("contacto.porId")}/${encodeURIComponent(idContacto)}`,
  );
}
/** @param {string} nombre */
export function obtenerContactoPorNombre(nombre) {
  return obtener(
    `${getEndpoint("contacto.porNombre")}/${encodeURIComponent(nombre)}`,
  );
}
/** @param {string} nota */
export function obtenerContactoPorNota(nota) {
  return obtener(
    `${getEndpoint("contacto.porNota")}/${encodeURIComponent(nota)}`,
  );
}
/** @param {string} telefono */
export function obtenerContactoPorTelefono(telefono) {
  return obtener(
    `${getEndpoint("contacto.porTelefono")}/${encodeURIComponent(telefono)}`,
  );
}

/** @param {string} idContacto */
export function listarHistorialContacto(idContacto) {
  const id = String(idContacto ?? "").trim();
  if (!id || id === "undefined" || id === "null") {
    return Promise.reject(new Error("El contacto no tiene un identificador válido."));
  }
  return obtener(
    `${getEndpoint("contacto.base")}/${encodeURIComponent(id)}/historial`,
    { cache: "no-store" },
  );
}
