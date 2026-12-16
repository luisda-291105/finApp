"""Consultas SQL del módulo de instrumentos financieros."""

# Las consultas dinámicas de este módulo concatenan únicamente identificadores internos
# definidos en CAMPOS_INSTRUMENTO; los valores de usuario siempre usan parámetros enlazados.
# ruff: noqa: S608

from decimal import Decimal
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection

CAMPOS_INSTRUMENTO = (
    "instrument_type",
    "institution_kind",
    "holder_name",
    "label_name",
    "financial_entity",
    "instrument_number",
    "credit_number",
    "expiration_date",
    "status",
    "has_pending_movements",
    "account_type",
    "total_balance",
    "available_balance",
    "pending_charge",
    "clearing_balance",
    "pockets_total_balance",
    "plan_type",
    "is_4x1000_exempt",
    "card_type",
    "card_network",
    "linked_account_id",
    "limit_balance",
    "credit_limit_total",
    "credit_limit_available",
    "current_debt",
    "minimum_payment",
    "exchange_rate",
    "next_payment_date",
    "fund_balance",
    "total_payoff_amount",
    "next_installment_amount",
    "payment_due_date",
    "past_due_amount",
    "days_past_due",
    "interest_rate_type",
    "interest_rate",
    "unapplied_payment",
)


def listar(
    db: Connection,
    user_id: str,
    instrument_type: str | None = None,
    financial_entity: str | None = None,
    status: str | None = None,
) -> list[dict[str, Any]]:
    condiciones = ["user_id = :user_id", "deleted_at IS NULL"]
    parametros: dict[str, Any] = {"user_id": user_id}
    for campo, valor in (
        ("instrument_type", instrument_type),
        ("financial_entity", financial_entity),
        ("status", status),
    ):
        if valor:
            condiciones.append(f"{campo} = :{campo}")
            parametros[campo] = valor
    filas = (
        db.execute(
            text(
                "SELECT * FROM financial_instruments WHERE "
                + " AND ".join(condiciones)
                + " ORDER BY financial_entity, label_name, id"
            ),
            parametros,
        )
        .mappings()
        .all()
    )
    return [dict(fila) for fila in filas]


def obtener(
    db: Connection, user_id: str, instrument_id: int, bloquear: bool = False
) -> dict[str, Any] | None:
    fila = (
        db.execute(
            text(
                "SELECT * FROM financial_instruments "
                "WHERE id = :instrument_id AND user_id = :user_id AND deleted_at IS NULL"
                + (" FOR UPDATE" if bloquear else "")
            ),
            {"instrument_id": instrument_id, "user_id": user_id},
        )
        .mappings()
        .first()
    )
    return dict(fila) if fila else None


def crear(db: Connection, user_id: str, datos: dict[str, Any]) -> int:
    valores = {campo: datos.get(campo) for campo in CAMPOS_INSTRUMENTO}
    columnas = ", ".join(("user_id", *valores.keys()))
    parametros = {"user_id": user_id, **valores}
    valores_sql = ", ".join(f":{campo}" for campo in parametros)
    resultado = db.execute(
        text(f"INSERT INTO financial_instruments ({columnas}) VALUES ({valores_sql})"),
        parametros,
    )
    return int(resultado.lastrowid)


def actualizar(db: Connection, user_id: str, instrument_id: int, datos: dict[str, Any]) -> None:
    valores = {campo: datos.get(campo) for campo in CAMPOS_INSTRUMENTO}
    asignaciones = ", ".join(f"{campo} = :{campo}" for campo in valores)
    db.execute(
        text(
            f"UPDATE financial_instruments SET {asignaciones} "
            "WHERE id = :instrument_id AND user_id = :user_id AND deleted_at IS NULL"
        ),
        {**valores, "instrument_id": instrument_id, "user_id": user_id},
    )


def eliminar(db: Connection, user_id: str, instrument_id: int) -> bool:
    resultado = db.execute(
        text(
            "UPDATE financial_instruments SET status = 'INACTIVE', deleted_at = NOW() "
            "WHERE id = :instrument_id AND user_id = :user_id AND deleted_at IS NULL"
        ),
        {"instrument_id": instrument_id, "user_id": user_id},
    )
    return bool(resultado.rowcount)


def listar_llaves(db: Connection, user_id: str, instrument_id: int) -> list[dict[str, Any]]:
    filas = (
        db.execute(
            text(
                "SELECT id, key_type, key_value, is_active FROM instrument_breb_keys "
                "WHERE user_id = :user_id AND instrument_id = :instrument_id ORDER BY id"
            ),
            {"user_id": user_id, "instrument_id": instrument_id},
        )
        .mappings()
        .all()
    )
    return [dict(fila) for fila in filas]


def reemplazar_llaves(
    db: Connection, user_id: str, instrument_id: int, llaves: list[dict[str, Any]]
) -> None:
    db.execute(
        text(
            "DELETE FROM instrument_breb_keys "
            "WHERE user_id = :user_id AND instrument_id = :instrument_id"
        ),
        {"user_id": user_id, "instrument_id": instrument_id},
    )
    for llave in llaves:
        db.execute(
            text(
                "INSERT INTO instrument_breb_keys "
                "(user_id, instrument_id, key_type, key_value, is_active) "
                "VALUES (:user_id, :instrument_id, :key_type, :key_value, :is_active)"
            ),
            {"user_id": user_id, "instrument_id": instrument_id, **llave},
        )


def movimientos(
    db: Connection, user_id: str, instrument_id: int, movement_status: str | None = None
) -> list[dict[str, Any]]:
    filtro = " AND movement_status = :movement_status" if movement_status else ""
    parametros: dict[str, Any] = {"user_id": user_id, "instrument_id": instrument_id}
    if movement_status:
        parametros["movement_status"] = movement_status
    filas = (
        db.execute(
            text(
                "SELECT id, movement_status, movement_type, amount, movement_date, description "
                "FROM instrument_movements "
                "WHERE user_id = :user_id AND instrument_id = :instrument_id"
                + filtro
                + " ORDER BY movement_date DESC, id DESC"
            ),
            parametros,
        )
        .mappings()
        .all()
    )
    return [dict(fila) for fila in filas]


def movimiento(
    db: Connection, user_id: str, movement_id: int, bloquear: bool = False
) -> dict[str, Any] | None:
    fila = (
        db.execute(
            text(
                "SELECT * FROM instrument_movements WHERE user_id = :user_id AND id = :movement_id"
                + (" FOR UPDATE" if bloquear else "")
            ),
            {"user_id": user_id, "movement_id": movement_id},
        )
        .mappings()
        .first()
    )
    return dict(fila) if fila else None


def crear_movimiento(
    db: Connection, user_id: str, instrument_id: int, datos: dict[str, Any]
) -> int:
    resultado = db.execute(
        text(
            "INSERT INTO instrument_movements "
            "(user_id, instrument_id, movement_status, movement_type, amount, movement_date, "
            "description) "
            "VALUES (:user_id, :instrument_id, :movement_status, :movement_type, :amount, "
            ":movement_date, :description)"
        ),
        {"user_id": user_id, "instrument_id": instrument_id, **datos},
    )
    return int(resultado.lastrowid)


def actualizar_estado_movimiento(
    db: Connection, user_id: str, movement_id: int, estado: str
) -> None:
    db.execute(
        text(
            "UPDATE instrument_movements SET movement_status = :estado "
            "WHERE id = :id AND user_id = :user_id"
        ),
        {"estado": estado, "id": movement_id, "user_id": user_id},
    )


def actualizar_saldos(
    db: Connection, user_id: str, instrument_id: int, cambios: dict[str, Any]
) -> None:
    if not cambios:
        return
    asignaciones = ", ".join(f"{campo} = :{campo}" for campo in cambios)
    db.execute(
        text(
            f"UPDATE financial_instruments SET {asignaciones} WHERE id = :id AND user_id = :user_id"
        ),
        {**cambios, "id": instrument_id, "user_id": user_id},
    )


def tiene_movimientos_pendientes(db: Connection, user_id: str, instrument_id: int) -> bool:
    return bool(
        db.execute(
            text(
                "SELECT 1 FROM instrument_movements WHERE user_id = :user_id "
                "AND instrument_id = :instrument_id AND movement_status = 'PENDING' LIMIT 1"
            ),
            {"user_id": user_id, "instrument_id": instrument_id},
        ).first()
    )


def resumen(instrumentos: list[dict[str, Any]]) -> dict[str, Decimal]:
    return {
        "available_balance": sum(
            (
                Decimal(fila.get("available_balance") or 0)
                for fila in instrumentos
                if fila["instrument_type"] == "ACCOUNT"
                or (fila["instrument_type"] == "CARD" and fila.get("card_type") == "DEBITO")
            ),
            Decimal(0),
        ),
        "total_debt": sum(
            (
                Decimal(fila.get("current_debt") or 0)
                if fila["instrument_type"] == "CARD"
                else Decimal(fila.get("total_payoff_amount") or 0)
                for fila in instrumentos
                if fila["instrument_type"] in {"CARD", "CREDIT"}
            ),
            Decimal(0),
        ),
        "available_credit": sum(
            (
                Decimal(fila.get("credit_limit_available") or 0)
                for fila in instrumentos
                if fila["instrument_type"] == "CARD"
            ),
            Decimal(0),
        ),
    }


def exportar(db: Connection, user_id: str) -> list[dict[str, Any]]:
    instrumentos = listar(db, user_id)
    llaves_por_id = {
        fila["id"]: listar_llaves(db, user_id, int(fila["id"])) for fila in instrumentos
    }
    salida = []
    for fila in instrumentos:
        datos = dict(fila)
        datos["breb_keys"] = llaves_por_id[int(fila["id"])]
        datos.pop("instrument_number", None)
        datos.pop("credit_number", None)
        datos.pop("created_at", None)
        datos.pop("updated_at", None)
        datos.pop("deleted_at", None)
        salida.append(datos)
    return salida
