from dataclasses import dataclass


@dataclass
class Credencial:
    id_credencial: str
    id_usuario: str
    titulo: str | None
    nombre: str | None
    dominio: str | None
    ip: str | None
    recurso: str
    usuario_acceso: str | None
    falta_titulo: bool
    falta_contrasena: bool
