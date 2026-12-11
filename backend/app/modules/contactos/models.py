from dataclasses import dataclass


@dataclass
class Contacto:
    id_contacto: str
    id_usuario: str
    nombre: str
    telefono: str | None
    telefono_norm: str | None
    correo: str | None
    nota: str | None
    cargo: str | None
    empresa: str | None
    origen: str | None
    correo_origen: str | None
    falta_nombre: bool
    falta_telefono: bool
