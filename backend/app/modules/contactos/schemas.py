import re

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class EsquemaEstricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ContactoCrear(EsquemaEstricto):
    nombre: str = Field(
        min_length=1,
        max_length=100,
        description="Nombre del contacto.",
        examples=["Laura Gomez"],
    )
    telefono: str | None = Field(
        default=None,
        max_length=32,
        description="Numero telefonico del contacto.",
        examples=["+573001234567"],
    )
    correo: EmailStr | None = Field(
        default=None,
        max_length=254,
        description="Correo electronico del contacto.",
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
    def telefono_normalizado(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        limpio = re.sub(r"[^\d+]", "", valor)
        return limpio or None

    @field_validator("correo")
    @classmethod
    def correo_normalizado(cls, valor: EmailStr | None) -> str | None:
        if valor is None:
            return None
        return str(valor).strip().lower()


class ContactoActualizar(ContactoCrear):
    pass


class FusionarContacto(EsquemaEstricto):
    destino_id: str = Field(min_length=1, max_length=36)
    confirmar: bool = False


class RelacionCrear(EsquemaEstricto):
    destino_id: str = Field(min_length=1, max_length=36)
    tipo: str = Field(min_length=1, max_length=40)
