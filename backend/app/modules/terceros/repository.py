from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection


def listar_activos(usuario_id: str, db: Connection) -> list[dict[str, Any]]:
    filas = db.execute(
        text(
            """
            SELECT id, nombre, tipo_documento, numero_documento,
                   digito_verificacion, tipo, correo, telefono, direccion, regimen
            FROM tercero
            WHERE usuario_id = :usuario_id AND activo = TRUE
            ORDER BY nombre, numero_documento, id
            """
        ),
        {"usuario_id": usuario_id},
    ).mappings().all()
    return [dict(fila) for fila in filas]


def existe_documento(
    usuario_id: str,
    db: Connection,
    tipo_documento: str,
    numero_documento: str,
    excepto_id: int | None = None,
) -> bool:
    return db.execute(
        text(
            """
            SELECT 1 FROM tercero
            WHERE usuario_id = :usuario_id
              AND tipo_documento = :tipo_documento
              AND numero_documento = :numero_documento
              AND (:excepto_id IS NULL OR id <> :excepto_id)
            LIMIT 1
            """
        ),
        {
            "usuario_id": usuario_id,
            "tipo_documento": tipo_documento,
            "numero_documento": numero_documento,
            "excepto_id": excepto_id,
        },
    ).first() is not None


def crear(usuario_id: str, db: Connection, datos: dict[str, Any]) -> dict[str, Any]:
    resultado = db.execute(
        text(
            """
            INSERT INTO tercero (
                usuario_id, nombre, tipo_documento, numero_documento,
                digito_verificacion, tipo, correo, telefono, direccion, regimen
            ) VALUES (
                :usuario_id, :nombre, :tipo_documento, :numero_documento,
                :digito_verificacion, :tipo, :correo, :telefono, :direccion, :regimen
            )
            """
        ),
        {"usuario_id": usuario_id, **datos},
    )
    fila = db.execute(
        text(
            """
            SELECT id, nombre, tipo_documento, numero_documento,
                   digito_verificacion, tipo, correo, telefono, direccion, regimen
            FROM tercero
            WHERE id = :id AND usuario_id = :usuario_id
            """
        ),
        {"id": resultado.lastrowid, "usuario_id": usuario_id},
    ).mappings().one()
    return dict(fila)


def actualizar(
    usuario_id: str,
    db: Connection,
    tercero_id: int,
    datos: dict[str, Any],
) -> dict[str, Any] | None:
    db.execute(
        text(
            """
            UPDATE tercero
            SET nombre = :nombre,
                tipo_documento = :tipo_documento,
                numero_documento = :numero_documento,
                digito_verificacion = :digito_verificacion,
                tipo = :tipo,
                correo = :correo,
                telefono = :telefono,
                direccion = :direccion,
                regimen = :regimen
            WHERE id = :id AND usuario_id = :usuario_id AND activo = TRUE
            """
        ),
        {"id": tercero_id, "usuario_id": usuario_id, **datos},
    )
    fila = db.execute(
        text(
            """
            SELECT id, nombre, tipo_documento, numero_documento,
                   digito_verificacion, tipo, correo, telefono, direccion, regimen
            FROM tercero
            WHERE id = :id AND usuario_id = :usuario_id AND activo = TRUE
            """
        ),
        {"id": tercero_id, "usuario_id": usuario_id},
    ).mappings().first()
    return dict(fila) if fila else None


def desactivar(usuario_id: str, db: Connection, tercero_id: int) -> bool:
    resultado = db.execute(
        text(
            """
            UPDATE tercero
            SET activo = FALSE
            WHERE id = :id AND usuario_id = :usuario_id AND activo = TRUE
            """
        ),
        {"id": tercero_id, "usuario_id": usuario_id},
    )
    return resultado.rowcount > 0
