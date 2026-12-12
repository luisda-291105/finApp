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
 * @param {object} datos
 * @param {string} [idCredencial]
 * @param {{ confirmarDuplicado?: boolean }} [opciones]
 */
export function guardarCredencial(datos, idCredencial, opciones = {}) {
  const consulta = opciones.confirmarDuplicado ? "?confirmarDuplicado=true" : "";
  if (idCredencial) {
    return actualizar(
      `${getEndpoint("credencial.base")}/id/${encodeURIComponent(idCredencial)}${consulta}`,
      datos,
    );
  }
  return crear(`${getEndpoint("credencial.base")}${consulta}`, datos);
}

/** @param {string} idCredencial */
export function eliminarCredencial(idCredencial) {
  return eliminar(
    `${getEndpoint("credencial.base")}/id/${encodeURIComponent(idCredencial)}`,
  );
}

/** @param {string} idCredencial */
export function revelarContrasena(idCredencial) {
  const id = String(idCredencial ?? "").trim();
  if (!id || id === "undefined" || id === "null") {
    return Promise.reject(new Error("La credencial no tiene un identificador válido."));
  }
  return obtener(
    `${getEndpoint("credencial.base")}/${encodeURIComponent(id)}/contrasena`,
    { cache: "no-store" },
  );
}

/** @param {string} idCredencial */
export function listarHistorialContrasenas(idCredencial) {
  const id = String(idCredencial ?? "").trim();
  if (!id || id === "undefined" || id === "null") {
    return Promise.reject(new Error("La credencial no tiene un identificador válido."));
  }
  return obtener(
    `${getEndpoint("credencial.base")}/${encodeURIComponent(id)}/historial`,
    { cache: "no-store" },
  );
}
