import { getEndpoint } from "../../../config/api.config";
import { crear, obtener } from "../../../services/httpServicio";

const rutaBase = getEndpoint("tercero.base");

/** Lista los terceros activos pertenecientes al usuario autenticado. */
export function listarTerceros() {
  return obtener(rutaBase);
}

/** Registra un tercero propio con sus datos de facturación y contacto. */
export function crearTercero(tercero) {
  return crear(rutaBase, tercero);
}
