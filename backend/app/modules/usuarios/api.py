from typing import Any

from sqlalchemy.engine import Connection

from app.modules.usuarios.repository import (
    buscar_por_id,
    contar_usuario,
)
from app.modules.usuarios.repository import buscar_por_identificador as buscar


def buscar_por_identificador(db: Connection, identificador: str) -> list[dict[str, Any]]:
    return buscar(db, identificador)


def obtener_usuario(db: Connection, id_usuario: str) -> dict[str, Any] | None:
    return buscar_por_id(db, id_usuario)


def hay_usuarios(db: Connection) -> bool:
    return contar_usuario(db) > 0
