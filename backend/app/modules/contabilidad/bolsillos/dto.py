"""DTO de entrada y salida para bolsillos y sus abonos/pagos."""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

TipoBolsillo = Literal["AHORRO", "COBRO", "DEUDA"]


class ConfiguracionAvanzada(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    tasa_interes: Decimal | None = Field(default=None, alias="tasaInteres", ge=0, le=1000)
    cuotas_programadas: int | None = Field(default=None, alias="cuotasProgramadas", gt=0)
    moneda: str | None = Field(default=None, min_length=3, max_length=3)

    @field_validator("moneda")
    @classmethod
    def normalizar_moneda(cls, valor: str | None) -> str | None:
        return valor.upper() if valor else None


class BolsilloCrear(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    nombre: str = Field(min_length=1, max_length=100)
    tipo: TipoBolsillo
    meta: int | None = Field(default=None, ge=0)
    fecha_objetivo: date | None = Field(default=None, alias="fechaObjetivo")
    contraparte: str | None = Field(default=None, max_length=150)
    acreedor: str | None = Field(default=None, max_length=150)
    id_contacto: str | None = Field(default=None, alias="idContacto", min_length=1, max_length=36)
    id_tercero: int | None = Field(default=None, alias="idTercero", gt=0)
    monto_original: int | None = Field(default=None, alias="montoOriginal", gt=0)
    saldo_pendiente: int | None = Field(default=None, alias="saldoPendiente", ge=0)
    fecha_vencimiento: date | None = Field(default=None, alias="fechaVencimiento")
    monto_cuota: int | None = Field(default=None, alias="montoCuota", gt=0)
    configuracion_avanzada: ConfiguracionAvanzada = Field(
        default_factory=ConfiguracionAvanzada, alias="configuracionAvanzada"
    )

    @model_validator(mode="after")
    def validar_plantilla(self) -> BolsilloCrear:
        if self.fecha_objetivo and self.fecha_objetivo <= date.today():
            raise ValueError("La fecha objetivo debe ser posterior a hoy.")
        if self.id_contacto and self.id_tercero:
            raise ValueError("Selecciona una sola relación: contacto o tercero.")
        if self.tipo == "AHORRO" and (self.id_contacto or self.id_tercero):
            raise ValueError("solo COBRO o DEUDA admiten una relación con contacto o tercero.")
        if self.contraparte is not None:
            self.contraparte = self.contraparte.strip() or None
        if self.acreedor is not None:
            self.acreedor = self.acreedor.strip() or None
        if self.tipo == "COBRO" and not (self.contraparte or self.id_contacto or self.id_tercero):
            raise ValueError("La contraparte es obligatoria para COBRO.")
        if self.tipo == "DEUDA" and not (self.acreedor or self.id_contacto or self.id_tercero):
            raise ValueError("El acreedor es obligatorio para DEUDA.")
        if self.tipo in {"COBRO", "DEUDA"}:
            if self.monto_original is None:
                raise ValueError("El monto original es obligatorio para COBRO y DEUDA.")
            if self.saldo_pendiente is None:
                self.saldo_pendiente = self.monto_original
            if self.saldo_pendiente > self.monto_original:
                raise ValueError("El saldo pendiente no puede superar el monto original.")
        elif self.monto_original is not None or self.saldo_pendiente is not None:
            raise ValueError("AHORRO no admite monto original ni saldo pendiente.")
        self.nombre = " ".join(self.nombre.split())
        return self


class MovimientoBolsilloCrear(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    fecha: date
    monto: int = Field(gt=0)
    descripcion: str | None = Field(default=None, max_length=255)


class BolsilloRespuesta(BaseModel):
    id_bolsillo: int
    tipo: TipoBolsillo
    monto_original: int | None = None
    saldo_pendiente: int | None = None
    monto_pagado: int = 0
