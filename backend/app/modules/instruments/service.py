"""Reglas de negocio y coordinación transaccional de instrumentos."""

from decimal import Decimal
from typing import Any

from sqlalchemy.engine import Connection

from app.modules.instruments import repository
from app.modules.instruments.schemas import InstrumentPayload, MovementPayload


class InstrumentError(ValueError):
    """Error de dominio de instrumentos financieros."""


def _decimal(valor: Any) -> Decimal:
    return Decimal(str(valor or 0))


def _preparar(
    datos: InstrumentPayload, actual: dict[str, Any] | None = None
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    valores = datos.model_dump(exclude={"security_code", "breb_keys"})
    llaves = [llave.model_dump() for llave in datos.breb_keys]
    # El CVV se valida en Pydantic y se descarta antes de llegar al repositorio.
    for campo in ("instrument_number", "credit_number"):
        numero = valores.get(campo)
        if actual and (not numero or (len(numero) >= 9 and numero.startswith("••••"))):
            valores[campo] = actual.get(campo)
        else:
            valores[campo] = numero or None
    valores["has_pending_movements"] = bool(actual and actual.get("has_pending_movements"))
    return valores, llaves


def _validar_cuenta_conectada(
    db: Connection, user_id: str, datos: dict[str, Any], actual_id: int | None = None
) -> None:
    linked_id = datos.get("linked_account_id")
    if linked_id is None:
        return
    cuenta = repository.obtener(db, user_id, int(linked_id))
    if not cuenta or cuenta["instrument_type"] != "ACCOUNT" or cuenta["status"] != "ACTIVE":
        raise InstrumentError("Selecciona una cuenta propia activa para conectar la tarjeta.")
    if actual_id is not None and int(linked_id) == actual_id:
        raise InstrumentError("Una tarjeta no puede conectarse consigo misma.")


def listar(
    db: Connection,
    user_id: str,
    instrument_type: str | None = None,
    financial_entity: str | None = None,
    status: str | None = None,
) -> dict[str, Any]:
    filas = repository.listar(db, user_id, instrument_type, financial_entity, status)
    articulos = []
    for fila in filas:
        datos = dict(fila)
        datos["breb_keys"] = repository.listar_llaves(db, user_id, int(fila["id"]))
        articulos.append(_publicar(datos))
    todos = repository.listar(db, user_id)
    return {"items": articulos, "summary": repository.resumen(todos)}


def obtener(db: Connection, user_id: str, instrument_id: int) -> dict[str, Any] | None:
    fila = repository.obtener(db, user_id, instrument_id)
    if not fila:
        return None
    fila["breb_keys"] = repository.listar_llaves(db, user_id, instrument_id)
    fila["recent_movements"] = repository.movimientos(db, user_id, instrument_id)[:20]
    return _publicar(fila)


def crear(db: Connection, user_id: str, payload: InstrumentPayload) -> dict[str, Any]:
    valores, llaves = _preparar(payload)
    valores["has_pending_movements"] = False
    _validar_cuenta_conectada(db, user_id, valores)
    instrument_id = repository.crear(db, user_id, valores)
    if llaves:
        repository.reemplazar_llaves(db, user_id, instrument_id, llaves)
    return obtener(db, user_id, instrument_id) or {}


def actualizar(
    db: Connection, user_id: str, instrument_id: int, payload: InstrumentPayload
) -> dict[str, Any] | None:
    actual = repository.obtener(db, user_id, instrument_id, bloquear=True)
    if not actual:
        return None
    valores, llaves = _preparar(payload, actual)
    _validar_cuenta_conectada(db, user_id, valores, instrument_id)
    repository.actualizar(db, user_id, instrument_id, valores)
    repository.reemplazar_llaves(db, user_id, instrument_id, llaves)
    return obtener(db, user_id, instrument_id)


def eliminar(db: Connection, user_id: str, instrument_id: int) -> bool:
    return repository.eliminar(db, user_id, instrument_id)


def listar_movimientos(
    db: Connection, user_id: str, instrument_id: int, movement_status: str | None = None
) -> list[dict[str, Any]] | None:
    if not repository.obtener(db, user_id, instrument_id):
        return None
    return repository.movimientos(db, user_id, instrument_id, movement_status)


def _aplicar_movimiento(
    instrumento: dict[str, Any], tipo: str, monto: Decimal
) -> dict[str, Decimal]:
    tipo_instrumento = instrumento["instrument_type"]
    cambios: dict[str, Decimal] = {}
    if tipo_instrumento == "ACCOUNT":
        if tipo == "INCOME":
            cambios["total_balance"] = _decimal(instrumento.get("total_balance")) + monto
            cambios["available_balance"] = _decimal(instrumento.get("available_balance")) + monto
        else:
            cambios["total_balance"] = _decimal(instrumento.get("total_balance")) - monto
            cambios["available_balance"] = _decimal(instrumento.get("available_balance")) - monto
    elif tipo_instrumento == "CARD" and instrumento.get("card_type") == "CREDITO":
        if tipo == "EXPENSE":
            cambios["current_debt"] = _decimal(instrumento.get("current_debt")) + monto
            cambios["credit_limit_available"] = max(
                Decimal(0), _decimal(instrumento.get("credit_limit_available")) - monto
            )
        else:
            cambios["current_debt"] = max(
                Decimal(0), _decimal(instrumento.get("current_debt")) - monto
            )
            total = _decimal(instrumento.get("credit_limit_total"))
            cambios["credit_limit_available"] = min(
                total, _decimal(instrumento.get("credit_limit_available")) + monto
            )
    elif tipo_instrumento == "CARD":
        if tipo == "INCOME":
            cambios["total_balance"] = _decimal(instrumento.get("total_balance")) + monto
            cambios["available_balance"] = _decimal(instrumento.get("available_balance")) + monto
        else:
            cambios["total_balance"] = _decimal(instrumento.get("total_balance")) - monto
            cambios["available_balance"] = _decimal(instrumento.get("available_balance")) - monto
    elif tipo_instrumento == "CREDIT":
        if tipo == "EXPENSE":
            cambios["total_payoff_amount"] = (
                _decimal(instrumento.get("total_payoff_amount")) + monto
            )
        else:
            saldo = _decimal(instrumento.get("total_payoff_amount"))
            aplicado = min(saldo, monto)
            cambios["total_payoff_amount"] = saldo - aplicado
            cambios["unapplied_payment"] = (
                _decimal(instrumento.get("unapplied_payment")) + monto - aplicado
            )
    return cambios


def _registrar_pendiente(
    instrumento: dict[str, Any], tipo: str, monto: Decimal, factor: int
) -> dict[str, Decimal]:
    cambios: dict[str, Decimal] = {}
    if tipo in {"EXPENSE", "PAYMENT"}:
        cambios["pending_charge"] = max(
            Decimal(0), _decimal(instrumento.get("pending_charge")) + monto * factor
        )
    return cambios


def crear_movimiento(
    db: Connection, user_id: str, instrument_id: int, payload: MovementPayload
) -> dict[str, Any]:
    instrumento = repository.obtener(db, user_id, instrument_id, bloquear=True)
    if not instrumento:
        raise InstrumentError("Instrumento no encontrado.")
    if instrumento["status"] != "ACTIVE":
        raise InstrumentError("Solo se pueden registrar movimientos en instrumentos activos.")
    datos = payload.model_dump()
    movement_id = repository.crear_movimiento(db, user_id, instrument_id, datos)
    monto = _decimal(datos["amount"])
    cambios = (
        _registrar_pendiente(instrumento, datos["movement_type"], monto, 1)
        if datos["movement_status"] == "PENDING"
        else _aplicar_movimiento(instrumento, datos["movement_type"], monto)
    )
    cambios["has_pending_movements"] = datos[
        "movement_status"
    ] == "PENDING" or repository.tiene_movimientos_pendientes(db, user_id, instrument_id)
    repository.actualizar_saldos(db, user_id, instrument_id, cambios)
    return repository.movimiento(db, user_id, movement_id) or {}


def cambiar_estado_movimiento(
    db: Connection, user_id: str, instrument_id: int, movement_id: int, nuevo_estado: str
) -> dict[str, Any] | None:
    movimiento = repository.movimiento(db, user_id, movement_id, bloquear=True)
    if not movimiento:
        return None
    if int(movimiento["instrument_id"]) != instrument_id:
        return None
    if movimiento["movement_status"] == nuevo_estado:
        return movimiento
    if movimiento["movement_status"] != "PENDING" or nuevo_estado != "POSTED":
        raise InstrumentError("Solo se puede aplicar un movimiento pendiente.")
    instrumento = repository.obtener(db, user_id, instrument_id, bloquear=True)
    if not instrumento:
        return None
    tipo = movimiento["movement_type"]
    monto = _decimal(movimiento["amount"])
    cambios = _registrar_pendiente(instrumento, tipo, monto, -1)
    actualizada = {**instrumento, **cambios}
    cambios.update(_aplicar_movimiento(actualizada, tipo, monto))
    repository.actualizar_estado_movimiento(db, user_id, movement_id, nuevo_estado)
    cambios["has_pending_movements"] = repository.tiene_movimientos_pendientes(
        db, user_id, instrument_id
    )
    repository.actualizar_saldos(db, user_id, instrument_id, cambios)
    return repository.movimiento(db, user_id, movement_id)


def _publicar(fila: dict[str, Any]) -> dict[str, Any]:
    datos = dict(fila)
    numero = datos.get("instrument_number")
    credito = datos.get("credit_number")
    datos["instrument_number"] = f"•••• {str(numero)[-4:]}" if numero else None
    datos["credit_number"] = f"•••• {str(credito)[-4:]}" if credito else None
    return datos
