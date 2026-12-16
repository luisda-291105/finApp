"""Reglas de dominio y operaciones transaccionales de bolsillos."""
from typing import Any

from sqlalchemy.engine import Connection

from app.modules.contabilidad.bolsillos import modelo
from app.modules.contabilidad.bolsillos.dto import BolsilloCrear, MovimientoBolsilloCrear


class BolsilloError(ValueError):
    """Error de reglas de negocio de bolsillos."""


def _datos_creacion(datos: BolsilloCrear) -> dict[str, Any]:
    avanzado = datos.configuracion_avanzada
    return {
        "nombre": datos.nombre,
        "tipo": datos.tipo,
        "meta": datos.meta,
        "fecha_objetivo": datos.fecha_objetivo,
        "contraparte": datos.contraparte,
        "acreedor": datos.acreedor,
        "id_contacto": datos.id_contacto,
        "id_tercero": datos.id_tercero,
        "monto_original": datos.monto_original,
        "saldo_pendiente": datos.saldo_pendiente,
        "fecha_vencimiento": datos.fecha_vencimiento,
        "monto_cuota": datos.monto_cuota,
        "tasa_interes": avanzado.tasa_interes,
        "cuotas_programadas": avanzado.cuotas_programadas,
        "moneda": avanzado.moneda or "COP",
    }


def crear(db: Connection, usuario_id: str, datos: BolsilloCrear) -> dict[str, Any]:
    valores = _datos_creacion(datos)
    if datos.id_contacto:
        contacto = modelo.obtener_contacto(db, usuario_id, datos.id_contacto)
        if contacto is None:
            raise BolsilloError("El contacto seleccionado no existe o no pertenece al usuario.")
        campo_nombre = "contraparte" if datos.tipo == "COBRO" else "acreedor"
        valores[campo_nombre] = contacto["nombre"].strip() or "Contacto"
    if datos.id_tercero:
        tercero = modelo.obtener_tercero(db, usuario_id, datos.id_tercero)
        if tercero is None:
            raise BolsilloError("El proveedor o cliente seleccionado no existe o está inactivo.")
        tipo_tercero = str(tercero["tipo"]).lower()
        tipos_permitidos = {"cliente", "ambos"} if datos.tipo == "COBRO" else {"proveedor", "ambos"}
        if tipo_tercero not in tipos_permitidos:
            esperado = "cliente o ambos" if datos.tipo == "COBRO" else "proveedor o ambos"
            raise BolsilloError(f"El tercero asociado debe ser {esperado}.")
        valores["contraparte" if datos.tipo == "COBRO" else "acreedor"] = tercero["nombre"]
    return modelo.crear(db, usuario_id, valores)


def listar(db: Connection, usuario_id: str) -> list[dict[str, Any]]:
    return modelo.listar(db, usuario_id)


def registrar_abono(
    db: Connection,
    usuario_id: str,
    id_bolsillo: int,
    datos: MovimientoBolsilloCrear,
    *,
    id_movimiento_contable: int | None = None,
) -> dict[str, Any]:
    bolsillo = modelo.obtener(db, usuario_id, id_bolsillo)
    if bolsillo is None:
        raise BolsilloError("Bolsillo no encontrado.")
    if bolsillo["tipo"] not in {"COBRO", "DEUDA"}:
        raise BolsilloError("Solo COBRO y DEUDA admiten abonos o pagos.")
    saldo = int(bolsillo["saldo_pendiente"])
    if datos.monto > saldo:
        raise BolsilloError("El monto supera el saldo pendiente.")
    saldo_nuevo = saldo - datos.monto
    tipo_movimiento = "INGRESO" if bolsillo["tipo"] == "COBRO" else "EGRESO"
    modelo.crear_movimiento(
        db,
        {
            "id_bolsillo": id_bolsillo,
            "usuario_id": usuario_id,
            "fecha": datos.fecha,
            "tipo": tipo_movimiento,
            "monto": datos.monto,
            "descripcion": datos.descripcion,
            "id_movimiento_contable": id_movimiento_contable,
        },
    )
    modelo.actualizar_saldo(db, id_bolsillo, usuario_id, saldo_nuevo)
    bolsillo["saldo_pendiente"] = saldo_nuevo
    bolsillo["monto_pagado"] = modelo.monto_pagado(bolsillo["monto_original"], saldo_nuevo)
    return bolsillo


def revertir_abono(
    db: Connection,
    usuario_id: str,
    id_bolsillo: int,
    monto: int,
    fecha: Any,
    descripcion: str | None,
    *,
    id_movimiento_contable: int,
) -> dict[str, Any]:
    bolsillo = modelo.obtener(db, usuario_id, id_bolsillo)
    if bolsillo is None:
        raise BolsilloError("Bolsillo no encontrado.")
    saldo = int(bolsillo["saldo_pendiente"])
    saldo_nuevo = saldo + monto
    if saldo_nuevo > int(bolsillo["monto_original"]):
        raise BolsilloError("La reversión supera el monto original del bolsillo.")
    tipo_reversion = "EGRESO" if bolsillo["tipo"] == "COBRO" else "INGRESO"
    modelo.crear_movimiento(
        db,
        {
            "id_bolsillo": id_bolsillo,
            "usuario_id": usuario_id,
            "id_movimiento_contable": id_movimiento_contable,
            "fecha": fecha,
            "tipo": tipo_reversion,
            "monto": monto,
            "descripcion": descripcion,
        },
    )
    modelo.actualizar_saldo(db, id_bolsillo, usuario_id, saldo_nuevo)
    bolsillo["saldo_pendiente"] = saldo_nuevo
    bolsillo["monto_pagado"] = modelo.monto_pagado(bolsillo["monto_original"], saldo_nuevo)
    return bolsillo
