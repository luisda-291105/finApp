import re

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class EsquemaEstricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ContactoCrear(EsquemaEstricto):
    nombre: str = Field(min_length=1, max_length=100)
    telefono: str | None = Field(default=None, max_length=32)
    correo: EmailStr | None = Field(default=None, max_length=254)
    notas: str | None = Field(default=None, max_length=500)
    cargo: str | None = Field(default=None, max_length=150)
    empresa: str | None = Field(default=None, max_length=150)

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


class EtiquetaCrear(EsquemaEstricto):
    nombre: str = Field(min_length=2, max_length=40)
    categoria: str = Field(min_length=1, max_length=30)


class EtiquetaActualizar(EsquemaEstricto):
    nombre: str | None = Field(default=None, min_length=2, max_length=40)
    categoria: str | None = Field(default=None, min_length=1, max_length=30)


class RelacionCrear(EsquemaEstricto):
    destino_id: str = Field(min_length=1, max_length=36)
    tipo: str = Field(min_length=1, max_length=40)
