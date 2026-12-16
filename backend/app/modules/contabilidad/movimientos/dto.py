from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator

TipoMovimiento = Literal["ingreso", "gasto", "ahorro"]
AmbitoMovimiento = Literal["personal", "negocio"]


def _limpiar_opcional(valor: str | None) -> str | None:
    if valor is None:
        return None
    limpio = valor.strip()
    return limpio or None


class EsquemaEstricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class MovimientoCrear(EsquemaEstricto):
    fecha: date = Field(
        description="Fecha del movimiento en formato AAAA-MM-DD.",
        examples=["2026-12-12"],
    )
    valor: int = Field(
        gt=0,
        description="Cantidad monetaria positiva sin signo (en pesos colombianos).",
        examples=[150000],
    )
    tipo: TipoMovimiento = Field(
        description="Tipo de movimiento: ingreso, gasto o ahorro interno.",
        examples=["gasto"],
    )
    ambito: AmbitoMovimiento = Field(
        description="Ambito del movimiento: personal o negocio.",
        examples=["personal"],
    )
    descripcion: str = Field(
        min_length=1,
        max_length=255,
        description="Concepto corto del movimiento.",
        examples=["Compra de insumos"],
    )
    id_bolsillo: int | None = Field(
        default=None,
        gt=0,
        description="Bolsillo COBRO asociado a un ingreso o DEUDA asociada a un gasto.",
    )
    medio_pago: str | None = Field(
        default=None,
        max_length=100,
        description="Cuenta o medio por el que entra o sale el dinero.",
        examples=["Nequi"],
    )
    categoria: str | None = Field(
        default=None,
        max_length=100,
        description="Categoria opcional para reportes.",
        examples=["Alimentación"],
    )
    referencia: str | None = Field(
        default=None,
        max_length=150,
        description="Numero de factura o CUFE opcional.",
        examples=["FE-1024"],
    )
    tercero_id: str | None = Field(
        default=None,
        max_length=36,
        description="Identificador del tercero propio asociado al movimiento.",
        examples=["12"],
    )
    tarifa_iva: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        le=Decimal("100"),
        description="Porcentaje de IVA opcional (0 a 100).",
        examples=[Decimal("19.00")],
    )
    retencion: int | None = Field(
        default=None,
        ge=0,
        description="Valor de retencion opcional en pesos (sin signo).",
        examples=[15000],
    )
    adjunto: str | None = Field(
        default=None,
        max_length=2048,
        description="URL o referencia opcional del soporte adjunto.",
        examples=["https://drive.google.com/file/d/ejemplo"],
    )
    nota: str | None = Field(
        default=None,
        max_length=5000,
        description="Nota adicional opcional.",
        examples=["Pago contra entrega"],
    )

    @field_validator("valor", mode="before")
    @classmethod
    def validar_valor_sin_signo(cls, valor: object) -> int:
        if isinstance(valor, bool):
            raise ValueError("El valor debe ser un numero entero positivo.")
        if isinstance(valor, str):
            limpio = valor.strip()
            if not limpio or limpio.startswith(("+", "-")):
                raise ValueError("El valor debe escribirse solo como cantidad positiva, sin signo.")
            try:
                numero = int(limpio)
            except ValueError as exc:
                raise ValueError("El valor debe ser un numero entero positivo.") from exc
            return numero
        if isinstance(valor, float):
            if not valor.is_integer():
                raise ValueError("El valor debe ser una cantidad entera en pesos.")
            return int(valor)
        if isinstance(valor, int):
            return valor
        raise ValueError("El valor debe ser un numero entero positivo.")

    @field_validator("tipo", mode="before")
    @classmethod
    def normalizar_tipo(cls, valor: object) -> str:
        if not isinstance(valor, str):
            raise ValueError("El tipo debe ser ingreso, gasto o ahorro.")
        return valor.strip().lower()

    @field_validator("ambito", mode="before")
    @classmethod
    def normalizar_ambito(cls, valor: object) -> str:
        if not isinstance(valor, str):
            raise ValueError("El ambito debe ser personal o negocio.")
        return valor.strip().lower()

    @field_validator("descripcion")
    @classmethod
    def validar_descripcion(cls, valor: str) -> str:
        limpio = " ".join(valor.strip().split())
        if not limpio:
            raise ValueError("La descripcion es obligatoria.")
        return limpio

    @field_validator("medio_pago", "categoria", "referencia", "tercero_id", "nota")
    @classmethod
    def limpiar_campos_texto(cls, valor: str | None) -> str | None:
        return _limpiar_opcional(valor)

    @field_validator("tarifa_iva", mode="before")
    @classmethod
    def normalizar_iva(cls, valor: object) -> Decimal | None:
        if valor is None or valor == "":
            return None
        if isinstance(valor, bool):
            raise ValueError("La tarifa de IVA debe ser numerica.")
        try:
            numero = Decimal(str(valor).strip().replace(",", "."))
        except (InvalidOperation, ValueError) as exc:
            raise ValueError("La tarifa de IVA no es valida.") from exc
        if numero < Decimal("0") or numero > Decimal("100"):
            raise ValueError("La tarifa de IVA debe estar entre 0 y 100.")
        return numero.quantize(Decimal("0.01"))

    @field_validator("retencion", mode="before")
    @classmethod
    def normalizar_retencion(cls, valor: object) -> int | None:
        if valor is None or valor == "":
            return None
        if isinstance(valor, bool):
            raise ValueError("La retencion debe ser un numero entero positivo o cero.")
        if isinstance(valor, str):
            limpio = valor.strip()
            if not limpio:
                return None
            if limpio.startswith(("+", "-")):
                raise ValueError("La retencion debe indicarse sin signo.")
            try:
                return int(limpio)
            except ValueError as exc:
                raise ValueError("La retencion debe ser un numero entero.") from exc
        if isinstance(valor, float):
            if not valor.is_integer():
                raise ValueError("La retencion debe ser una cantidad entera.")
            return int(valor)
        if isinstance(valor, int):
            return valor
        raise ValueError("La retencion debe ser un numero entero.")

    @field_validator("adjunto")
    @classmethod
    def validar_adjunto(cls, valor: str | None) -> str | None:
        limpio = _limpiar_opcional(valor)
        if limpio is None:
            return None
        if "://" in limpio or limpio.lower().startswith(("javascript:", "data:")):
            partes = urlsplit(limpio)
            if partes.scheme not in {"http", "https"} or not partes.netloc:
                raise ValueError("El adjunto debe usar una URL HTTP o HTTPS valida.")
        return limpio


class MovimientoActualizar(MovimientoCrear):
    pass


class MovimientoAnular(EsquemaEstricto):
    motivo_anulacion: str = Field(
        min_length=1,
        max_length=1000,
        description="Motivo obligatorio para anular y conservar trazabilidad.",
    )

    @field_validator("motivo_anulacion")
    @classmethod
    def validar_motivo_anulacion(cls, valor: str) -> str:
        limpio = valor.strip()
        if not limpio:
            raise ValueError("El motivo de anulación es obligatorio.")
        return limpio
