import { getEndpoint } from "../../../config/api.config";
import { crear, obtener, actualizar, eliminar } from "../../../services/httpServicio";

const rutaBase = getEndpoint("tercero.base");

/** Lista los terceros activos pertenecientes al usuario autenticado. */
export function listarTerceros() {
  return obtener(rutaBase);
}

/** Registra un tercero propio con sus datos de facturación y contacto. */
export function crearTercero(tercero) {
  return crear(rutaBase, tercero);
}

/** Actualiza un tercero propio sin cambiar su identificador. */
export function actualizarTercero(idTercero, tercero) {
  return actualizar(`${rutaBase}/${encodeURIComponent(idTercero)}`, tercero);
}

/** Desactiva un tercero propio y conserva su relación con movimientos históricos. */
export function eliminarTercero(idTercero) {
  return eliminar(`${rutaBase}/${encodeURIComponent(idTercero)}`);
}
