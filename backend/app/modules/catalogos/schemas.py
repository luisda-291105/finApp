"""Esquemas del catálogo de medios de pago."""
from pydantic import BaseModel, Field, field_validator


class MedioPagoCrear(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)

    @field_validator("nombre")
    @classmethod
    def limpiar_nombre(cls, valor: str) -> str:
        nombre = valor.strip()
        if not nombre:
            raise ValueError("El nombre del medio de pago no puede estar vacío.")
        return nombre


class TipoBolsilloCrear(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)

    @field_validator("nombre")
    @classmethod
    def limpiar_nombre(cls, valor: str) -> str:
        nombre = valor.strip()
        if not nombre:
            raise ValueError("El nombre del tipo de bolsillo no puede estar vacío.")
        return nombre
