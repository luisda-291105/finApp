/**
 * @uso        Acceso al catálogo de medios de pago del backend
 * @funciones  listarMediosPago(), crearMedioPago(nombre)
 * @datos      Lista de valores activos de catalogo_valores con tipo medio_pago
 * @eventos    Ninguno
 * @estados    Ninguno
 * @usadoPor   useCatalogoMediosPago
 */
import { getEndpoint } from "../../../config/api.config";
import { crear, obtener } from "../../../services/httpServicio";

const rutaMediosPago = getEndpoint("catalogo.medioPago");
const rutaTiposBolsillo = getEndpoint("catalogo.tipoBolsillo");

/** Devuelve los medios de pago activos del catálogo, ordenados. */
export function listarMediosPago() {
  return obtener(rutaMediosPago);
}

/** Registra un medio de pago nuevo en el catálogo. */
export function crearMedioPago(nombre) {
  return crear(rutaMediosPago, { nombre });
}

export function listarTiposBolsillo() {
  return obtener(rutaTiposBolsillo);
}

export function crearTipoBolsillo(nombre) {
  return crear(rutaTiposBolsillo, { nombre });
}
