from dataclasses import dataclass


@dataclass
class Usuario:
    id_usuario: str
    nombre: str
    correo: str | None
    telefono: str | None
    contrasena: str
    fecha_creacion: str
