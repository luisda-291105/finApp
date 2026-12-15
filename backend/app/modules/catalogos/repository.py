"""Consultas sobre los valores de catálogo usados como medios de pago."""
import re
import unicodedata
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection

TIPO_MEDIO_PAGO = "medio_pago"
TIPO_BOLSILLO = "tipo_bolsillo"


def generar_codigo(nombre: str) -> str:
    """Convierte un nombre legible en un código válido y estable."""
    sin_acentos = unicodedata.normalize("NFKD", nombre).encode("ascii", "ignore").decode()
    codigo = re.sub(r"[^a-z0-9]+", "_", sin_acentos.lower()).strip("_")
    return codigo or "medio_pago"


def listar_medios_pago(db: Connection) -> list[dict[str, Any]]:
    filas = db.execute(
        text(
            """
            SELECT id, codigo, nombre, orden
            FROM catalogo_valores
            WHERE tipo = :tipo AND activo = TRUE
            ORDER BY orden, nombre, id
            """
        ),
        {"tipo": TIPO_MEDIO_PAGO},
    ).mappings().all()
    return [dict(fila) for fila in filas]


def listar_tipos_bolsillo(db: Connection) -> list[dict[str, Any]]:
    filas = db.execute(
        text(
            """
            SELECT id, codigo, nombre, orden
            FROM catalogo_valores
            WHERE tipo = :tipo AND activo = TRUE
            ORDER BY orden, nombre, id
            """
        ),
        {"tipo": TIPO_BOLSILLO},
    ).mappings().all()
    return [dict(fila) for fila in filas]


def existe_nombre(db: Connection, nombre: str) -> bool:
    return (
        db.execute(
            text(
                """
                SELECT 1 FROM catalogo_valores
                WHERE tipo = :tipo AND LOWER(nombre) = LOWER(:nombre)
                LIMIT 1
                """
            ),
            {"tipo": TIPO_MEDIO_PAGO, "nombre": nombre},
        ).first()
        is not None
    )


def existe_codigo(db: Connection, codigo: str) -> bool:
    return (
        db.execute(
            text(
                """
                SELECT 1 FROM catalogo_valores
                WHERE tipo = :tipo AND codigo = :codigo
                LIMIT 1
                """
            ),
            {"tipo": TIPO_MEDIO_PAGO, "codigo": codigo},
        ).first()
        is not None
    )


def existe_nombre_tipo_bolsillo(db: Connection, nombre: str) -> bool:
    return db.execute(
        text(
            """
            SELECT 1 FROM catalogo_valores
            WHERE tipo = :tipo AND LOWER(nombre) = LOWER(:nombre)
            LIMIT 1
            """
        ),
        {"tipo": TIPO_BOLSILLO, "nombre": nombre},
    ).first() is not None


def existe_codigo_tipo_bolsillo(db: Connection, codigo: str) -> bool:
    return db.execute(
        text(
            """
            SELECT 1 FROM catalogo_valores
            WHERE tipo = :tipo AND codigo = :codigo
            LIMIT 1
            """
        ),
        {"tipo": TIPO_BOLSILLO, "codigo": codigo},
    ).first() is not None


def crear_medio_pago(
    db: Connection, nombre: str, codigo: str
) -> dict[str, Any]:
    orden = db.execute(
        text(
            """
            SELECT COALESCE(MAX(orden), 0) + 1 AS siguiente
            FROM catalogo_valores WHERE tipo = :tipo
            """
        ),
        {"tipo": TIPO_MEDIO_PAGO},
    ).scalar_one()
    resultado = db.execute(
        text(
            """
            INSERT INTO catalogo_valores (tipo, codigo, nombre, orden, activo)
            VALUES (:tipo, :codigo, :nombre, :orden, TRUE)
            """
        ),
        {
            "tipo": TIPO_MEDIO_PAGO,
            "codigo": codigo,
            "nombre": nombre,
            "orden": orden,
        },
    )
    fila = db.execute(
        text(
            """
            SELECT id, codigo, nombre, orden
            FROM catalogo_valores WHERE id = :id
            """
        ),
        {"id": resultado.lastrowid},
    ).mappings().one()
    return dict(fila)


def crear_tipo_bolsillo(db: Connection, nombre: str, codigo: str) -> dict[str, Any]:
    orden = db.execute(
        text("SELECT COALESCE(MAX(orden), 0) + 1 FROM catalogo_valores WHERE tipo = :tipo"),
        {"tipo": TIPO_BOLSILLO},
    ).scalar_one()
    resultado = db.execute(
        text(
            """
            INSERT INTO catalogo_valores (tipo, codigo, nombre, orden, activo)
            VALUES (:tipo, :codigo, :nombre, :orden, TRUE)
            """
        ),
        {"tipo": TIPO_BOLSILLO, "codigo": codigo, "nombre": nombre, "orden": orden},
    )
    fila = db.execute(
        text("SELECT id, codigo, nombre, orden FROM catalogo_valores WHERE id = :id"),
        {"id": resultado.lastrowid},
    ).mappings().one()
    return dict(fila)
