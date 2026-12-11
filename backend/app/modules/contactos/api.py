from typing import Any

from sqlalchemy.engine import Connection

from app.modules.contactos.repository import obtener


def obtener_contacto(usuario_id: str, db: Connection, id_contacto: str) -> dict[str, Any] | None:
    return obtener(usuario_id, db, id_contacto)
