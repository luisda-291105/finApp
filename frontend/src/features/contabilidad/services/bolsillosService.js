import { getEndpoint } from "../../../config/api.config";
import {
  crear,
  obtener,
  actualizar,
  eliminar,
} from "../../../services/httpServicio";

const rutaBase = getEndpoint("bolsillo.base");

function adaptarBolsillo(bolsillo = {}) {
  return {
    ...bolsillo,
    idBolsillo: bolsillo.idBolsillo ?? bolsillo.id_bolsillo ?? bolsillo.id,
    montoObjetivo: bolsillo.montoObjetivo ?? bolsillo.meta ?? 0,
    fechaObjetivo: bolsillo.fechaObjetivo ?? bolsillo.fecha_objetivo ?? null,
    montoOriginal: bolsillo.montoOriginal ?? bolsillo.monto_original ?? null,
    saldoPendiente: bolsillo.saldoPendiente ?? bolsillo.saldo_pendiente ?? null,
    montoPagado: bolsillo.montoPagado ?? bolsillo.monto_pagado ?? 0,
    fechaVencimiento: bolsillo.fechaVencimiento ?? bolsillo.fecha_vencimiento ?? null,
    montoCuota: bolsillo.montoCuota ?? bolsillo.monto_cuota ?? null,
    idContacto: bolsillo.idContacto ?? bolsillo.id_contacto ?? null,
    idTercero: bolsillo.idTercero ?? bolsillo.id_tercero ?? null,
    configuracionAvanzada: bolsillo.configuracionAvanzada ?? {
      tasaInteres: bolsillo.tasa_interes ?? null,
      cuotasProgramadas: bolsillo.cuotas_programadas ?? null,
      moneda: bolsillo.moneda ?? "COP",
    },
  };
}

function adaptarRespuesta(respuesta) {
  if (Array.isArray(respuesta)) return respuesta.map(adaptarBolsillo);
  if (!respuesta || typeof respuesta !== "object") return respuesta;
  const cuerpo = respuesta.datos ?? respuesta.data;
  return {
    ...respuesta,
    ...(Array.isArray(cuerpo)
      ? { datos: cuerpo.map(adaptarBolsillo), data: cuerpo.map(adaptarBolsillo) }
      : cuerpo && typeof cuerpo === "object"
        ? { datos: adaptarBolsillo(cuerpo), data: adaptarBolsillo(cuerpo) }
        : {}),
  };
}

export function listarBolsillos() {
  return obtener(rutaBase).then(adaptarRespuesta);
}

export function crearBolsillo(bolsillo) {
  return crear(rutaBase, bolsillo).then(adaptarRespuesta);
}

export function actualizarBolsillo(idBolsillo, bolsillo) {
  return actualizar(`${rutaBase}/${encodeURIComponent(idBolsillo)}`, bolsillo).then(adaptarRespuesta);
}

export function eliminarBolsillo(idBolsillo) {
  return eliminar(`${rutaBase}/${encodeURIComponent(idBolsillo)}`);
}
