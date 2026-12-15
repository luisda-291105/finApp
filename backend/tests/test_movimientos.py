from datetime import date
from decimal import Decimal
from typing import Any

import pytest
from pydantic import ValidationError

from app.modules.movimientos.repository import (
    anular,
    crear as crear_en_repositorio,
    listar as listar_en_repositorio,
    resumen_global,
)
from app.modules.movimientos.router import publico
from app.modules.movimientos.schemas import MovimientoCrear


class _ResultadoFake:
    def __init__(
        self,
        filas: list[dict[str, Any]] | None = None,
        *,
        lastrowid: int = 1,
        rowcount: int = 1,
    ) -> None:
        self._filas = filas or []
        self.lastrowid = lastrowid
        self.rowcount = rowcount

    def mappings(self) -> "_ResultadoFake":
        return self

    def all(self) -> list[dict[str, Any]]:
        return self._filas

    def first(self) -> dict[str, Any] | None:
        return self._filas[0] if self._filas else None

    def one(self) -> dict[str, Any]:
        return self._filas[0]


class _ConexionFake:
    def __init__(self, respuestas: list[_ResultadoFake]) -> None:
        self._respuestas = list(respuestas)
        self.consultas: list[tuple[str, dict[str, Any]]] = []

    def execute(self, sql: Any, params: dict[str, Any] | None = None) -> _ResultadoFake:
        self.consultas.append((str(sql), params or {}))
        return self._respuestas.pop(0)


def test_movimiento_valido_con_campos_requeridos_y_opcionales_vacios() -> None:
    mov = MovimientoCrear(
        fecha=date(2026, 12, 12),
        valor=125000,
        tipo="gasto",
        ambito="personal",
        descripcion="  Mercado   semanal  ",
        medio_pago="  ",
        categoria="",
        referencia=None,
        tercero_id="  ",
        tarifa_iva=None,
        retencion=None,
        adjunto="  ",
        nota="",
    )

    assert mov.fecha == date(2026, 12, 12)
    assert mov.valor == 125000
    assert mov.tipo == "gasto"
    assert mov.ambito == "personal"
    assert mov.descripcion == "Mercado semanal"
    assert mov.medio_pago is None
    assert mov.categoria is None
    assert mov.referencia is None
    assert mov.tercero_id is None
    assert mov.tarifa_iva is None
    assert mov.retencion is None
    assert mov.adjunto is None
    assert mov.nota is None


@pytest.mark.parametrize("tipo", ["ingreso", "gasto", "bolsillo", "INGRESO"])
def test_movimiento_acepta_tipos_validos(tipo: str) -> None:
    mov = MovimientoCrear(
        fecha="2026-12-12",
        valor=50000,
        tipo=tipo,  # type: ignore[arg-type]
        ambito="negocio",
        descripcion="Concepto",
    )
    assert mov.tipo == tipo.lower()


@pytest.mark.parametrize("ambito", ["personal", "negocio", "NEGOCIO"])
def test_movimiento_acepta_ambitos_validos(ambito: str) -> None:
    mov = MovimientoCrear(
        fecha="2026-12-12",
        valor=50000,
        tipo="ingreso",
        ambito=ambito,  # type: ignore[arg-type]
        descripcion="Venta",
    )
    assert mov.ambito == ambito.lower()


@pytest.mark.parametrize("valor", [0, -100, "+500", "-500", "12.5", True])
def test_movimiento_rechaza_valor_con_signo_o_no_positivo(valor: object) -> None:
    with pytest.raises(ValidationError):
        MovimientoCrear(
            fecha="2026-12-12",
            valor=valor,  # type: ignore[arg-type]
            tipo="gasto",
            ambito="personal",
            descripcion="Prueba",
        )


def test_movimiento_acepta_campos_tributarios_y_opcionales_completos() -> None:
    mov = MovimientoCrear(
        fecha="2026-12-12",
        valor=1000000,
        tipo="ingreso",
        ambito="negocio",
        descripcion="Factura servicios",
        medio_pago="Bancolombia",
        categoria="Servicios",
        referencia="FE-9081",
        tercero_id="contacto-1",
        tarifa_iva="19",  # type: ignore[arg-type]
        retencion=35000,
        adjunto="https://ejemplo.com/factura.pdf",
        nota="Pago a 30 dias",
    )

    assert mov.tarifa_iva == Decimal("19.00")
    assert mov.retencion == 35000
    assert mov.adjunto == "https://ejemplo.com/factura.pdf"


def test_movimiento_rechaza_adjunto_inseguro_y_campos_extra() -> None:
    with pytest.raises(ValidationError):
        MovimientoCrear(
            fecha="2026-12-12",
            valor=1000,
            tipo="gasto",
            ambito="personal",
            descripcion="Algo",
            adjunto="javascript:alert(1)",
        )

    with pytest.raises(ValidationError):
        MovimientoCrear.model_validate(
            {
                "fecha": "2026-12-12",
                "valor": 1000,
                "tipo": "gasto",
                "ambito": "personal",
                "descripcion": "Algo",
                "extra": "no-permitido",
            }
        )


def test_repositorio_crea_y_lista_movimientos_por_usuario() -> None:
    fila = {
        "id": 42,
        "usuario_id": "u-1",
        "fecha": date(2026, 12, 12),
        "valor": 85000,
        "descripcion": "Internet oficina",
        "nota": None,
        "referencia": "FE-10",
        "tipo": "gasto",
        "ambito": "negocio",
        "categoria": "Servicios",
        "medio_pago": "Nequi",
        "tercero_id": None,
        "tercero_nombre": None,
        "tarifa_iva": Decimal("19.00"),
        "retencion": None,
        "adjunto": None,
        "creado_en": None,
        "anulado_en": None,
        "motivo_anulacion": None,
    }
    db = _ConexionFake(
        [
            _ResultadoFake(lastrowid=42),
            _ResultadoFake([fila]),
            _ResultadoFake([fila]),
        ]
    )

    creado = crear_en_repositorio(
        "u-1",
        db,  # type: ignore[arg-type]
        {
            "fecha": date(2026, 12, 12),
            "valor": 85000,
            "descripcion": "Internet oficina",
            "tipo": "gasto",
            "ambito": "negocio",
            "categoria": "Servicios",
            "medio_pago": "Nequi",
            "referencia": "FE-10",
            "tarifa_iva": Decimal("19.00"),
        },
    )
    listado = listar_en_repositorio("u-1", db, tipo="gasto")  # type: ignore[arg-type]

    assert creado["id"] == 42
    assert len(listado) == 1
    assert publico(creado)["tarifa_iva"] == 19.0
    assert publico(creado)["idMovimiento"] == 42
    assert "anulado_en IS NULL" in db.consultas[2][0]


def test_repositorio_anular_y_resumen_global() -> None:
    db = _ConexionFake(
        [
            _ResultadoFake(rowcount=1),
            _ResultadoFake([{"ingresos": 500000, "gastos": 120000, "bolsillos": 50000}]),
        ]
    )

    assert anular("u-1", db, 99) is True  # type: ignore[arg-type]
    resumen = resumen_global("u-1", db, "2026-12")  # type: ignore[arg-type]

    assert resumen == {
        "ingresos": 500000,
        "gastos": 120000,
        "bolsillos": 50000,
        "porRevisar": 0,
    }
