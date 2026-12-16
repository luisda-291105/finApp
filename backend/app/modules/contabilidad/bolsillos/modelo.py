"""Persistencia SQL y cálculos derivados de bolsillos."""
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection


def monto_pagado(monto_original: int | None, saldo_pendiente: int | None) -> int:
    if monto_original is None or saldo_pendiente is None:
        return 0
    return monto_original - saldo_pendiente


def obtener_contacto(db: Connection, usuario_id: str, id_contacto: str) -> dict[str, Any] | None:
    fila = db.execute(
        text(
            "SELECT id_contacto, nombre FROM contacto "
            "WHERE id_contacto = :id_contacto AND id_usuario = :usuario_id"
        ),
        {"id_contacto": id_contacto, "usuario_id": usuario_id},
    ).mappings().first()
    return dict(fila) if fila else None


def obtener_tercero(db: Connection, usuario_id: str, id_tercero: int) -> dict[str, Any] | None:
    fila = db.execute(
        text(
            "SELECT id, nombre, tipo FROM tercero "
            "WHERE id = :id AND usuario_id = :usuario_id AND activo = TRUE"
        ),
        {"id": id_tercero, "usuario_id": usuario_id},
    ).mappings().first()
    return dict(fila) if fila else None


def crear(db: Connection, usuario_id: str, datos: dict[str, Any]) -> dict[str, Any]:
    resultado = db.execute(
        text(
            """INSERT INTO bolsillo
            (usuario_id, nombre, tipo, meta, fecha_objetivo, contraparte, acreedor,
             id_contacto, id_tercero, monto_original, saldo_pendiente,
             fecha_vencimiento, monto_cuota,
             tasa_interes, cuotas_programadas, moneda)
            VALUES (:usuario_id, :nombre, :tipo, :meta, :fecha_objetivo, :contraparte,
             :acreedor, :id_contacto, :id_tercero, :monto_original, :saldo_pendiente,
             :fecha_vencimiento,
             :monto_cuota, :tasa_interes, :cuotas_programadas, :moneda)"""
        ),
        {**datos, "usuario_id": usuario_id},
    )
    return obtener(db, usuario_id, int(resultado.lastrowid)) or {}


def listar(db: Connection, usuario_id: str) -> list[dict[str, Any]]:
    filas = db.execute(
        text(
            "SELECT * FROM bolsillo WHERE usuario_id = :usuario_id "
            "ORDER BY creado_en DESC, id DESC"
        ),
        {"usuario_id": usuario_id},
    ).mappings().all()
    return [_publico(dict(fila)) for fila in filas]


def obtener(db: Connection, usuario_id: str, id_bolsillo: int) -> dict[str, Any] | None:
    fila = db.execute(
        text("SELECT * FROM bolsillo WHERE usuario_id = :usuario_id AND id = :id FOR UPDATE"),
        {"usuario_id": usuario_id, "id": id_bolsillo},
    ).mappings().first()
    return _publico(dict(fila)) if fila else None


def actualizar_saldo(db: Connection, id_bolsillo: int, usuario_id: str, saldo: int) -> None:
    db.execute(
        text(
            "UPDATE bolsillo SET saldo_pendiente = :saldo "
            "WHERE id = :id AND usuario_id = :usuario_id"
        ),
        {"saldo": saldo, "id": id_bolsillo, "usuario_id": usuario_id},
    )


def crear_movimiento(db: Connection, datos: dict[str, Any]) -> dict[str, Any]:
    resultado = db.execute(
        text("""INSERT INTO movimiento_bolsillo
        (id_bolsillo, usuario_id, id_movimiento_contable, fecha, tipo, monto, descripcion)
        VALUES (:id_bolsillo, :usuario_id, :id_movimiento_contable, :fecha, :tipo, :monto,
                :descripcion)"""),
        datos,
    )
    return {**datos, "id": int(resultado.lastrowid)}


def listar_movimientos_sin_movimiento_contable(
    db: Connection, usuario_id: str
) -> list[dict[str, Any]]:
    """Devuelve abonos antiguos del bolsillo sin movimiento contable vinculado."""
    filas = db.execute(
        text(
            """SELECT mb.id, mb.id_bolsillo, mb.fecha, mb.tipo, mb.monto, mb.descripcion,
                      b.nombre AS bolsillo_nombre
               FROM movimiento_bolsillo mb
               JOIN bolsillo b ON b.id = mb.id_bolsillo AND b.usuario_id = mb.usuario_id
               WHERE mb.usuario_id = :usuario_id
                 AND mb.tipo IN ('INGRESO', 'EGRESO')
                 AND mb.id_movimiento_contable IS NULL
               ORDER BY mb.fecha DESC, mb.id DESC"""
        ),
        {"usuario_id": usuario_id},
    ).mappings().all()
    return [
        dict({
            "id": f"bolsillo-{fila['id']}",
            "idMovimiento": f"bolsillo-{fila['id']}",
            "idBolsillo": int(fila["id_bolsillo"]),
            "id_bolsillo": int(fila["id_bolsillo"]),
            "fecha": fila["fecha"],
            "valor": int(fila["monto"]),
            "monto": int(fila["monto"]),
            "tipo": "INGRESO" if fila["tipo"] == "INGRESO" else "GASTO",
            "descripcion": fila["descripcion"] or (
                f"Cobro · {fila['bolsillo_nombre']}"
                if fila["tipo"] == "INGRESO"
                else f"Abono · {fila['bolsillo_nombre']}"
            ),
            "concepto": fila["descripcion"] or (
                f"Cobro · {fila['bolsillo_nombre']}"
                if fila["tipo"] == "INGRESO"
                else f"Abono · {fila['bolsillo_nombre']}"
            ),
            "origenNombre": fila["bolsillo_nombre"],
            "anulado": False,
        })
        for fila in filas
    ]


def _publico(datos: dict[str, Any]) -> dict[str, Any]:
    datos["monto_pagado"] = monto_pagado(datos.get("monto_original"), datos.get("saldo_pendiente"))
    datos["id_bolsillo"] = datos.pop("id", datos.get("id_bolsillo"))
    return datos
