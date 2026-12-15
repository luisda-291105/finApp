import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


TipoDocumento = Literal["nit", "cedula", "pasaporte", "otro"]
TipoTercero = Literal["cliente", "proveedor", "ambos"]


class TerceroCrear(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nombre: str = Field(min_length=1, max_length=255)
    tipo_documento: TipoDocumento
    numero_documento: str = Field(min_length=1, max_length=30)
    digito_verificacion: int | None = Field(default=None, ge=0, le=9)
    tipo: TipoTercero
    correo: str | None = Field(default=None, max_length=254)
    telefono: str | None = Field(default=None, max_length=30)
    direccion: str | None = Field(default=None, max_length=255)
    regimen: str | None = Field(default=None, max_length=100)

    @field_validator("nombre")
    @classmethod
    def limpiar_nombre(cls, valor: str) -> str:
        limpio = " ".join(valor.split())
        if not limpio:
            raise ValueError("El nombre del tercero es obligatorio.")
        return limpio

    @field_validator("numero_documento")
    @classmethod
    def normalizar_documento(cls, valor: str) -> str:
        limpio = re.sub(r"[.\-\s]", "", valor).upper()
        if not limpio:
            raise ValueError("El número de documento es obligatorio.")
        return limpio

    @field_validator("correo", "telefono", "direccion", "regimen")
    @classmethod
    def limpiar_opcionales(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        limpio = " ".join(valor.split())
        return limpio or None

    @field_validator("correo")
    @classmethod
    def validar_correo(cls, valor: str | None) -> str | None:
        if valor is not None and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", valor):
            raise ValueError("Ingresa un correo válido.")
        return valor

    @model_validator(mode="after")
    def validar_digito_verificacion(self) -> "TerceroCrear":
        if self.tipo_documento != "nit" and self.digito_verificacion is not None:
            raise ValueError("El dígito de verificación solo aplica para NIT.")
        return self
