from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Connection, Engine

from app.shared.config import get_settings


def crear_engine() -> Engine:
    return create_engine(
        get_settings().database_url,
        pool_pre_ping=True,
        pool_recycle=1800,
    )


engine = crear_engine()


@contextmanager
def conexion() -> Iterator[Connection]:
    with engine.begin() as db:
        yield db


def buscar_por_identificador(db: Connection, identificador: str) -> list[dict[str, Any]]:
    sql = text(
        """
        SELECT id_usuario, identificacion, nombre, correo, telefono, contrasena,
               fecha_creacion
        FROM usuario
        WHERE nombre = :identificador
           OR identificacion = :identificador
           OR correo = :identificador
           OR telefono = :telefono_identificador
        LIMIT 2
        """
    )
    filas = (
        db.execute(
            sql,
            {
                "identificador": identificador,
                "telefono_identificador": identificador,
            },
        )
        .mappings()
        .all()
    )
    return [dict(fila) for fila in filas]


def buscar_por_id(db: Connection, id_usuario: str) -> dict[str, Any] | None:
    fila = (
        db.execute(
            text(
                """
            SELECT id_usuario, identificacion, nombre, correo, telefono,
                   contrasena, fecha_creacion
            FROM usuario
            WHERE id_usuario = :id_usuario
            """
            ),
            {"id_usuario": id_usuario},
        )
        .mappings()
        .first()
    )
    return dict(fila) if fila else None


def contar_usuario(db: Connection) -> int:
    return int(db.execute(text("SELECT COUNT(*) FROM usuario")).scalar_one())


def existe_valor(db: Connection, columna: str, valor: str) -> bool:
    consultas = {
        "identificacion": "SELECT 1 FROM usuario WHERE identificacion = :valor LIMIT 1",
        "nombre": "SELECT 1 FROM usuario WHERE nombre = :valor LIMIT 1",
        "correo": "SELECT 1 FROM usuario WHERE correo = :valor LIMIT 1",
        "telefono": "SELECT 1 FROM usuario WHERE telefono = :valor LIMIT 1",
    }
    if columna not in consultas:
        raise ValueError("Columna de usuario no permitida")
    sql = text(consultas[columna])
    return db.execute(sql, {"valor": valor}).first() is not None


def crear_usuario(db: Connection, usuario: dict[str, Any]) -> dict[str, Any] | None:
    db.execute(
        text(
            """
            INSERT INTO usuario
                (id_usuario, identificacion, nombre, correo, telefono,
                 contrasena, fecha_creacion)
            VALUES
                (:id_usuario, :identificacion, :nombre, :correo, :telefono,
                 :contrasena, CURDATE())
            """
        ),
        usuario,
    )
    return buscar_por_id(db, usuario["id_usuario"])
