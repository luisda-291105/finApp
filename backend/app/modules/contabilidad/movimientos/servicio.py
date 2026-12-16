"""Reglas de dominio para movimientos contables."""
from typing import Any

from sqlalchemy.engine import Connection

from app.modules.contabilidad.bolsillos import servicio as servicio_bolsillos
from app.modules.contabilidad.bolsillos.dto import MovimientoBolsilloCrear
from app.modules.contabilidad.bolsillos.servicio import BolsilloError
from app.modules.contabilidad.movimientos import modelo


class MovimientoContableError(ValueError):
    """Error de validación de las reglas de movimientos contables."""


def crear(usuario_id: str, db: Connection, datos: dict[str, Any]) -> dict[str, Any]:
    tercero_id = datos.get("tercero_id")
    if tercero_id and not modelo.tercero_existe(usuario_id, db, tercero_id):
        raise MovimientoContableError("El tercero seleccionado no existe o está inactivo.")
    id_bolsillo = datos.get("id_bolsillo")
    bolsillo = None
    if datos["tipo"] == "ahorro" and id_bolsillo is None:
        raise MovimientoContableError("Selecciona un bolsillo AHORRO para registrar el aporte.")
    if datos["tipo"] == "ahorro":
        balance = modelo.balance_disponible(usuario_id, db, datos.get("fecha"))
        valor = int(datos.get("valor") or 0)
        if valor > balance:
            raise MovimientoContableError(
                f"El ahorro no puede superar el balance disponible de {max(balance, 0)}."
            )
    if id_bolsillo is not None:
        bolsillo = servicio_bolsillos.modelo.obtener(db, usuario_id, int(id_bolsillo))
        if bolsillo is None:
            raise MovimientoContableError("El bolsillo seleccionado no existe.")
        tipo_esperado = {
            "ingreso": "COBRO",
            "gasto": "DEUDA",
            "ahorro": "AHORRO",
        }[datos["tipo"]]
        if bolsillo["tipo"] != tipo_esperado:
            if bolsillo["tipo"] == "AHORRO":
                raise MovimientoContableError(
                    "Un bolsillo AHORRO solo se asocia a un movimiento de ahorro."
                )
            raise MovimientoContableError(
                f"Un bolsillo {bolsillo['tipo']} solo se asocia a "
                f"un movimiento {tipo_esperado.lower()}."
            )

    creado = modelo.crear(usuario_id, db, datos)
    if bolsillo is not None and datos["tipo"] in {"ingreso", "gasto"}:
        try:
            servicio_bolsillos.registrar_abono(
                db,
                usuario_id,
                int(id_bolsillo),
                MovimientoBolsilloCrear(
                    fecha=datos["fecha"],
                    monto=datos["valor"],
                    descripcion=datos.get("descripcion"),
                ),
                id_movimiento_contable=int(creado["id"]),
            )
        except BolsilloError as error:
            raise MovimientoContableError(str(error)) from error
    return creado


def actualizar(
    usuario_id: str,
    db: Connection,
    id_movimiento: int,
    datos: dict[str, Any],
) -> dict[str, Any] | None:
    actual = modelo.obtener(usuario_id, db, id_movimiento)
    if actual is None:
        return None
    if actual.get("id_bolsillo") is not None or datos.get("id_bolsillo") is not None:
        raise MovimientoContableError(
            "Un movimiento asociado a un bolsillo no se puede editar; anúlalo y registra uno nuevo."
        )
    tercero_id = datos.get("tercero_id")
    if tercero_id and not modelo.tercero_existe(usuario_id, db, tercero_id):
        raise MovimientoContableError("El tercero seleccionado no existe o está inactivo.")
    return modelo.actualizar(usuario_id, db, id_movimiento, datos)


def anular(
    usuario_id: str,
    db: Connection,
    id_movimiento: int,
    motivo: str | None = None,
) -> bool:
    actual = modelo.obtener(usuario_id, db, id_movimiento)
    if actual is None:
        return False
    anulado = modelo.anular(usuario_id, db, id_movimiento, motivo=motivo)
    if anulado and actual.get("id_bolsillo") is not None and actual.get("tipo") != "ahorro":
        try:
            servicio_bolsillos.revertir_abono(
                db,
                usuario_id,
                int(actual["id_bolsillo"]),
                int(actual["valor"]),
                actual["fecha"],
                actual.get("descripcion"),
                id_movimiento_contable=id_movimiento,
            )
        except BolsilloError as error:
            raise MovimientoContableError(str(error)) from error
    return anulado


def recuperar(usuario_id: str, db: Connection, id_movimiento: int) -> bool:
    actual = modelo.obtener_para_recuperar(usuario_id, db, id_movimiento)
    if actual is None or not modelo.recuperar(usuario_id, db, id_movimiento):
        return False
    if actual.get("id_bolsillo") is not None and actual.get("tipo") != "ahorro":
        try:
            servicio_bolsillos.registrar_abono(
                db,
                usuario_id,
                int(actual["id_bolsillo"]),
                MovimientoBolsilloCrear(
                    fecha=actual["fecha"],
                    monto=int(actual["valor"]),
                    descripcion=actual.get("descripcion"),
                ),
                id_movimiento_contable=id_movimiento,
            )
        except BolsilloError as error:
            raise MovimientoContableError(str(error)) from error
    return True
