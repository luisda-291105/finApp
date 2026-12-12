import re

from pydantic import BaseModel, ConfigDict, EmailStr, Field, TypeAdapter, field_validator, model_validator

from app.shared.telefonos import normalizar_telefonos

_VALIDADOR_CORREO = TypeAdapter(EmailStr)


def _normalizar_correos(valor: str | list[str] | None) -> str | None:
    if valor is None:
        return None
    partes = [str(item) for item in valor] if isinstance(valor, list) else re.split(r"[,;\n]+", str(valor))
    unicos: list[str] = []
    vistos: set[str] = set()
    for parte in partes:
        limpio = parte.strip()
        if not limpio:
            continue
        if len(limpio) > 254:
            raise ValueError("Cada correo electronico puede tener maximo 254 caracteres.")
        normalizado = str(_VALIDADOR_CORREO.validate_python(limpio)).strip().lower()
        if normalizado not in vistos:
            vistos.add(normalizado)
            unicos.append(normalizado)
    if not unicos:
        return None
    resultado = ", ".join(unicos)
    if len(resultado) > 500:
        raise ValueError("La lista de correos supera los 500 caracteres.")
    return resultado


class EsquemaEstricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ContactoCrear(EsquemaEstricto):
    nombre: str = Field(
        min_length=1,
        max_length=100,
        description="Nombre del contacto.",
        examples=["Laura Gomez"],
    )
    telefono: str | list[str] | None = Field(
        default=None,
        max_length=10000,
        description="Numero telefonico del contacto.",
        examples=["+573001234567"],
    )
    correo: str | list[str] | None = Field(
        default=None,
        max_length=500,
        description="Correo o correos electronicos del contacto.",
        examples=["laura@ejemplo.com"],
    )
    notas: str | None = Field(
        default=None,
        max_length=500,
        description="Notas adicionales.",
        examples=["Contacto de facturacion"],
    )
    cargo: str | None = Field(
        default=None,
        max_length=150,
        description="Cargo o rol profesional.",
        examples=["Contadora"],
    )
    empresa: str | None = Field(
        default=None,
        max_length=150,
        description="Empresa u organizacion.",
        examples=["Acme S.A."],
    )
    origen: str | None = Field(default=None, max_length=255)
    foto_url: str | None = Field(default=None, max_length=2048)

    @model_validator(mode="after")
    def no_vacio(self) -> ContactoCrear:
        if not any((self.nombre, self.telefono, self.correo)):
            raise ValueError("Se requiere nombre, telefono o correo.")
        return self

    @field_validator("nombre")
    @classmethod
    def nombre_normalizado(cls, valor: str | None) -> str:
        return " ".join((valor or "").strip().split())

    @field_validator("telefono")
    @classmethod
    def telefono_normalizado(cls, valor: str | list[str] | None) -> str | None:
        if isinstance(valor, list):
            valor = ", ".join(str(numero) for numero in valor)
        return normalizar_telefonos(valor)[0]

    @field_validator("correo")
    @classmethod
    def correo_normalizado(cls, valor: str | list[str] | None) -> str | None:
        return _normalizar_correos(valor)

    @field_validator("foto_url")
    @classmethod
    def foto_url_http(cls, valor: str | None) -> str | None:
        if valor is None or not valor.strip():
            return None
        from urllib.parse import urlparse

        url = valor.strip()
        partes = urlparse(url)
        if partes.scheme not in {"http", "https"} or not partes.netloc:
            raise ValueError("La imagen debe usar una URL HTTP o HTTPS.")
        return url


class ContactoActualizar(ContactoCrear):
    pass


class FusionarContacto(EsquemaEstricto):
    destino_id: str = Field(min_length=1, max_length=36)
    confirmar: bool = False


class RelacionCrear(EsquemaEstricto):
    destino_id: str = Field(min_length=1, max_length=36)
    tipo: str = Field(min_length=1, max_length=40)
