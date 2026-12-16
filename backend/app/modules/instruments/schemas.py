"""Contratos de entrada y salida para instrumentos financieros."""

import re
from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator, model_validator

InstrumentType = Literal["ACCOUNT", "CARD", "CREDIT"]
InstitutionKind = Literal["BANK", "OTHER_ENTITY"]
InstrumentStatus = Literal["ACTIVE", "BLOCKED", "INACTIVE"]
CardType = Literal["DEBITO", "CREDITO"]
CardNetwork = Literal["VISA", "MASTERCARD", "OTHER"]
BrebKeyType = Literal["PHONE", "ID", "EMAIL", "ALIAS"]
MovementType = Literal["INCOME", "EXPENSE", "PAYMENT"]
MovementStatus = Literal["POSTED", "PENDING"]


class BrebKeyInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    key_type: BrebKeyType
    key_value: str = Field(min_length=1, max_length=180)
    is_active: bool = True

    @field_validator("key_value")
    @classmethod
    def limpiar_valor(cls, valor: str) -> str:
        limpio = " ".join(valor.split())
        if not limpio:
            raise ValueError("El valor de la llave Bre-B es obligatorio.")
        return limpio


class InstrumentPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    instrument_type: InstrumentType
    institution_kind: InstitutionKind = "BANK"
    holder_name: str = Field(min_length=1, max_length=180)
    label_name: str = Field(min_length=1, max_length=180)
    financial_entity: str = Field(min_length=1, max_length=180)
    instrument_number: str | None = Field(default=None, max_length=64)
    credit_number: str | None = Field(default=None, max_length=64)
    expiration_date: str | None = None
    status: InstrumentStatus = "ACTIVE"
    has_pending_movements: bool = False
    account_type: Literal["AHORRO", "CORRIENTE", "CREDITO"] | None = None
    total_balance: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    available_balance: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    pending_charge: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    clearing_balance: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    pockets_total_balance: Decimal = Field(
        default=Decimal("0"), ge=0, max_digits=18, decimal_places=2
    )
    plan_type: str | None = Field(default=None, max_length=100)
    is_4x1000_exempt: bool = False
    card_type: CardType | None = None
    card_network: CardNetwork | None = None
    linked_account_id: int | None = Field(default=None, gt=0)
    limit_balance: Decimal | None = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    credit_limit_total: Decimal | None = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    credit_limit_available: Decimal | None = Field(
        default=None, ge=0, max_digits=18, decimal_places=2
    )
    current_debt: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    minimum_payment: Decimal | None = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    exchange_rate: Decimal | None = Field(default=None, gt=0, max_digits=18, decimal_places=6)
    next_payment_date: date | None = None
    fund_balance: Decimal | None = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    total_payoff_amount: Decimal = Field(
        default=Decimal("0"), ge=0, max_digits=18, decimal_places=2
    )
    next_installment_amount: Decimal | None = Field(
        default=None, ge=0, max_digits=18, decimal_places=2
    )
    payment_due_date: date | None = None
    past_due_amount: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    days_past_due: int = Field(default=0, ge=0)
    interest_rate_type: str | None = Field(default=None, max_length=32)
    interest_rate: Decimal | None = Field(default=None, ge=0, max_digits=9, decimal_places=4)
    unapplied_payment: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    breb_keys: list[BrebKeyInput] = Field(default_factory=list)
    security_code: SecretStr | None = None

    @field_validator("holder_name", "label_name", "financial_entity")
    @classmethod
    def limpiar_requeridos(cls, valor: str) -> str:
        limpio = " ".join(valor.split())
        if not limpio:
            raise ValueError("El campo es obligatorio.")
        return limpio

    @field_validator("expiration_date")
    @classmethod
    def validar_vencimiento(cls, valor: str | None) -> str | None:
        if valor is not None and not re.fullmatch(r"(0[1-9]|1[0-2])/\d{2}", valor):
            raise ValueError("Usa el formato MM/YY.")
        return valor

    @field_validator("security_code")
    @classmethod
    def validar_codigo_seguridad(cls, valor: SecretStr | None) -> SecretStr | None:
        if valor is not None and not re.fullmatch(r"\d{3,4}", valor.get_secret_value()):
            raise ValueError("El código de seguridad debe tener 3 o 4 dígitos.")
        return valor

    @model_validator(mode="after")
    def validar_tipo(self) -> InstrumentPayload:
        if self.instrument_type == "ACCOUNT" and not self.account_type:
            raise ValueError("account_type es obligatorio para una cuenta.")
        if self.instrument_type == "CARD":
            if not self.card_type or not self.card_network:
                raise ValueError("card_type y card_network son obligatorios para una tarjeta.")
        if self.instrument_type == "CREDIT" and not self.credit_number:
            raise ValueError("credit_number es obligatorio para un crédito.")
        if self.instrument_type != "CARD" and self.linked_account_id is not None:
            raise ValueError("linked_account_id solo aplica para tarjetas.")
        if len({(key.key_type, key.key_value.casefold()) for key in self.breb_keys}) != len(
            self.breb_keys
        ):
            raise ValueError("No repitas llaves Bre-B en el mismo instrumento.")
        return self


class MovementPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    movement_type: MovementType
    movement_status: MovementStatus = "POSTED"
    amount: Decimal = Field(gt=0, max_digits=18, decimal_places=2)
    movement_date: date
    description: str = Field(min_length=1, max_length=255)

    @field_validator("description")
    @classmethod
    def limpiar_descripcion(cls, valor: str) -> str:
        limpio = " ".join(valor.split())
        if not limpio:
            raise ValueError("La descripción es obligatoria.")
        return limpio


class MovementStatusPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    movement_status: MovementStatus
