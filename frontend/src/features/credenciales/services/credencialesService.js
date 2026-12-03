/**
 * @uso        Operaciones HTTP del administrador personal de credenciales
 * @funciones  listarCredenciales, guardarCredencial, eliminarCredencial, revelarContrasena
 * @datos      Delega transporte y rutas en httpServicio y api.config
 * @eventos    Ninguno
 * @estados    Ninguno
 * @usadoPor   useCredenciales y CredencialesPage
 */
import { getEndpoint } from "../../../config/api.config";
import { actualizar, crear, eliminar, obtener } from "../../../services/httpServicio";

/** @param {string} [termino] */
export function listarCredenciales(termino = "") {
  const consulta = termino.trim();
  if (!consulta) return obtener(getEndpoint("credencial.base"));
  return obtener(
    `${getEndpoint("credencial.buscar")}?termino=${encodeURIComponent(consulta)}`,
  );
}

/**
 * Busca credenciales propias por sitio o dominio usando el asistente.
 * La IA solo recibe dominios; nunca usuarios ni contraseñas.
 * @param {string} consulta
 */
export function buscarCredencialesIA(consulta) {
  return obtener(
    `${getEndpoint("credencial.base")}/buscar-ia?consulta=${encodeURIComponent(consulta.trim())}`,
  );
}

/** @param {object} datos @param {string} [idCredencial] */
export function guardarCredencial(datos, idCredencial) {
  if (idCredencial) {
    return actualizar(
      `${getEndpoint("credencial.base")}/${encodeURIComponent(idCredencial)}`,
      datos,
    );
  }
  return crear(getEndpoint("credencial.base"), datos);
}

/** @param {string} idCredencial */
export function eliminarCredencial(idCredencial) {
  return eliminar(
    `${getEndpoint("credencial.base")}/${encodeURIComponent(idCredencial)}`,
  );
}

/** @param {string} idCredencial */
export function revelarContrasena(idCredencial) {
  return obtener(
    `${getEndpoint("credencial.base")}/${encodeURIComponent(idCredencial)}/contrasena`,
    { cache: "no-store" },
  );
}
