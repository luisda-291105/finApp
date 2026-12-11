import unicodedata
import uuid
from typing import Any

from sqlalchemy.engine import Connection

from app.modules.usuarios.passwords import codificar_pbkdf2
from app.modules.usuarios.repository import (
    crear_usuario,
    existe_valor,
)
from app.modules.usuarios.schemas import RegistroSchema


class UsuarioDominioError(Exception):
    def __init__(self, codigo: str, campo: str | None = None) -> None:
        super().__init__(codigo)
        self.codigo = codigo
        self.campo = campo


def normalizar_nombre(nombre: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", nombre).strip().split())


def registrar(db: Connection, datos: RegistroSchema) -> dict[str, Any]:
    nombre = normalizar_nombre(datos.nombre)
    correo = datos.correo
    telefono = datos.telefono
    identificacion = datos.identificacion or str(uuid.uuid4())
    identificacion = identificacion.replace(".", "").replace("-", "").replace(" ", "")

    if existe_valor(db, "identificacion", identificacion):
        raise UsuarioDominioError("IDENTIFICATION_TAKEN", "identificacion")

    for columna, valor in (
        ("nombre", nombre),
        ("correo", correo),
        ("telefono", telefono),
    ):
        if valor and existe_valor(db, columna, valor):
            codigo = {
                "nombre": "NAME_TAKEN",
                "correo": "EMAIL_TAKEN",
                "telefono": "PHONE_TAKEN",
            }[columna]
            raise UsuarioDominioError(codigo, columna)

    id_usuario = str(uuid.uuid4())
    creado = crear_usuario(
        db,
        {
            "id_usuario": id_usuario,
            "identificacion": identificacion,
            "nombre": nombre,
            "correo": correo,
            "telefono": telefono,
            "contrasena": codificar_pbkdf2(datos.contrasena),
        },
    )
    if creado is None:
        raise RuntimeError("No fue posible leer el usuario creado")
    return creado
