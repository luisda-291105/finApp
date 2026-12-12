from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator


class EsquemaEstricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CredencialCrear(EsquemaEstricto):
    titulo: str | None = Field(
        default=None,
        max_length=255,
        description="Titulo visible de la credencial.",
        examples=["Banco Principal"],
    )
    nombre: str | None = Field(
        default=None,
        max_length=255,
        description="Nombre del servicio o plataforma.",
        examples=["Banco Principal"],
    )
    descripcion: str | None = Field(
        default=None,
        max_length=500,
        description="Notas o descripcion opcional.",
        examples=["Cuenta personal"],
    )
    usuario: str | None = Field(
        default=None,
        max_length=255,
        description="Usuario o correo de acceso.",
        examples=["ana@ejemplo.com"],
    )
    contrasena: str | None = Field(
        default=None,
        max_length=2048,
        description="Contrasena o secreto a almacenar.",
        examples=["SecretoFuerte!2026"],
    )
    recurso: str | None = Field(
        default=None,
        max_length=255,
        description="Identificador del recurso o URL asociada.",
        examples=["banco.ejemplo.com"],
    )
    dominio: str | None = Field(
        default=None,
        max_length=255,
        description="Dominio web del servicio.",
        examples=["banco.ejemplo.com"],
    )
    imagen: str | None = Field(
        default=None,
        max_length=2048,
        description="URL publica HTTP o HTTPS del icono.",
        examples=["https://icon.horse/icon/banco.ejemplo.com"],
    )

    @field_validator("imagen")
    @classmethod
    def validar_imagen_url(cls, valor: str | None) -> str | None:
        if valor:
            url = urlsplit(valor)
            if url.scheme not in ("http", "https") or not url.netloc:
                raise ValueError("La imagen debe ser una URL pública HTTP o HTTPS.")
        return valor



class CredencialActualizar(CredencialCrear):
    pass
