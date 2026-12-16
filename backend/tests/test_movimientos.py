from datetime import date
from decimal import Decimal
from typing import Any

import pytest
from pydantic import ValidationError

from app.modules.contabilidad.movimientos.controlador import publico
from app.modules.contabilidad.movimientos.dto import MovimientoCrear
from app.modules.contabilidad.movimientos.modelo import (
    anular,
    resumen_bolsillos,
    resumen_global,
)
from app.modules.contabilidad.movimientos import servicio as servicio_movimientos
from app.modules.contabilidad.movimientos.modelo import (
    crear as crear_en_repositorio,
)
from app.modules.contabilidad.movimientos.modelo import (
    listar as listar_en_repositorio,
)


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

    def mappings(self) -> _ResultadoFake:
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


def test_servicio_rechaza_un_tercero_que_no_pertenece_al_usuario(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(servicio_movimientos.modelo, "tercero_existe", lambda *_: False)
    monkeypatch.setattr(
        servicio_movimientos.modelo,
        "crear",
        lambda *_: pytest.fail("No debe persistir si el tercero no pertenece al usuario."),
    )

    with pytest.raises(servicio_movimientos.MovimientoContableError):
        servicio_movimientos.crear(
            "u-1",
            _ConexionFake([]),
            {"tercero_id": "tercero-2"},
        )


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


@pytest.mark.parametrize("tipo", ["ingreso", "gasto", "INGRESO"])
def test_movimiento_acepta_tipos_validos(tipo: str) -> None:
    mov = MovimientoCrear(
        fecha="2026-12-12",
        valor=50000,
        tipo=tipo,  # type: ignore[arg-type]
        ambito="negocio",
        descripcion="Concepto",
    )
    assert mov.tipo == tipo.lower()


def test_movimiento_acepta_tipo_ahorro() -> None:
    mov = MovimientoCrear(
        fecha="2026-12-12",
        valor=50000,
        tipo="ahorro",
        ambito="personal",
        descripcion="Aporte a viaje",
    )
    assert mov.tipo == "ahorro"


def test_movimiento_no_acepta_bolsillo_como_tipo() -> None:
    with pytest.raises(ValidationError):
        MovimientoCrear(
            fecha="2026-12-12",
            valor=50000,
            tipo="bolsillo",  # type: ignore[arg-type]
            ambito="personal",
            descripcion="Abono",
        )


def test_servicio_registra_abono_de_cobro_como_ingreso_y_lo_asocia_al_bolsillo(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    movimiento = {
        "fecha": date(2026, 12, 15),
        "valor": 50000,
        "tipo": "ingreso",
        "ambito": "personal",
        "descripcion": "Abono de amigo",
        "id_bolsillo": 7,
    }
    guardado: dict[str, Any] = {}
    abono: dict[str, Any] = {}
    monkeypatch.setattr(
        servicio_movimientos.modelo,
        "crear",
        lambda _usuario, _db, datos: guardado.update(datos) or {**datos, "id": 88},
    )
    monkeypatch.setattr(
        servicio_movimientos.servicio_bolsillos.modelo,
        "obtener",
        lambda *_: {"id_bolsillo": 7, "tipo": "COBRO", "saldo_pendiente": 200000},
    )
    monkeypatch.setattr(
        servicio_movimientos.servicio_bolsillos,
        "registrar_abono",
        lambda _db, _usuario, _id, datos, **opciones: abono.update(
            {"monto": datos.monto, **opciones}
        ) or {},
    )

    creado = servicio_movimientos.crear("u-1", object(), movimiento)  # type: ignore[arg-type]

    assert creado["tipo"] == "ingreso"
    assert creado["id_bolsillo"] == 7
    assert guardado["tipo"] == "ingreso"
    assert abono["monto"] == 50000


def test_servicio_registra_pago_de_deuda_como_gasto(monkeypatch: pytest.MonkeyPatch) -> None:
    movimiento = {
        "fecha": date(2026, 12, 15),
        "valor": 25000,
        "tipo": "gasto",
        "ambito": "personal",
        "descripcion": "Pago de deuda",
        "id_bolsillo": 8,
    }
    guardado: dict[str, Any] = {}
    abono: dict[str, Any] = {}
    monkeypatch.setattr(
        servicio_movimientos.modelo,
        "crear",
        lambda _usuario, _db, datos: guardado.update(datos) or {**datos, "id": 99},
    )
    monkeypatch.setattr(
        servicio_movimientos.servicio_bolsillos.modelo,
        "obtener",
        lambda *_: {"id_bolsillo": 8, "tipo": "DEUDA", "saldo_pendiente": 100000},
    )
    monkeypatch.setattr(
        servicio_movimientos.servicio_bolsillos,
        "registrar_abono",
        lambda _db, _usuario, _id, datos, **opciones: abono.update(
            {"monto": datos.monto, **opciones}
        ) or {},
    )

    creado = servicio_movimientos.crear("u-1", object(), movimiento)  # type: ignore[arg-type]

    assert creado["tipo"] == "gasto"
    assert creado["id_bolsillo"] == 8
    assert guardado["tipo"] == "gasto"
    assert abono["monto"] == 25000


def test_servicio_no_clasifica_ahorro_como_ingreso_ni_gasto(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        servicio_movimientos.servicio_bolsillos.modelo,
        "obtener",
        lambda *_: {"id_bolsillo": 9, "tipo": "AHORRO", "saldo_pendiente": None},
    )
    monkeypatch.setattr(
        servicio_movimientos.modelo,
        "crear",
        lambda *_args: pytest.fail("AHORRO no debe entrar al mayor de ingresos/gastos."),
    )

    with pytest.raises(servicio_movimientos.MovimientoContableError, match="AHORRO"):
        servicio_movimientos.crear(
            "u-1",
            object(),  # type: ignore[arg-type]
            {
                "fecha": date(2026, 12, 15),
                "valor": 25000,
                "tipo": "ingreso",
                "ambito": "personal",
                "descripcion": "Aporte",
                "id_bolsillo": 9,
            },
        )


def test_servicio_guarda_ahorro_en_bolsillo_sin_tratarlo_como_ingreso_gasto_o_abono(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    movimiento = {
        "fecha": date(2026, 12, 15),
        "valor": 50000,
        "tipo": "ahorro",
        "ambito": "personal",
        "descripcion": "Aporte al viaje",
        "id_bolsillo": 9,
    }
    guardado: dict[str, Any] = {}
    monkeypatch.setattr(
        servicio_movimientos.modelo,
        "crear",
        lambda _usuario, _db, datos: guardado.update(datos) or {**datos, "id": 101},
    )
    monkeypatch.setattr(
        servicio_movimientos.servicio_bolsillos.modelo,
        "obtener",
        lambda *_: {"id_bolsillo": 9, "tipo": "AHORRO"},
    )
    monkeypatch.setattr(
        servicio_movimientos.servicio_bolsillos,
        "registrar_abono",
        lambda *_args, **_kwargs: pytest.fail("AHORRO no registra abonos de COBRO/DEUDA."),
    )

    creado = servicio_movimientos.crear("u-1", object(), movimiento)  # type: ignore[arg-type]

    assert creado["tipo"] == "ahorro"
    assert guardado["id_bolsillo"] == 9


def test_servicio_requiere_bolsillo_para_movimiento_ahorro() -> None:
    with pytest.raises(servicio_movimientos.MovimientoContableError, match="bolsillo AHORRO"):
        servicio_movimientos.crear(
            "u-1",
            object(),  # type: ignore[arg-type]
            {
                "fecha": date(2026, 12, 15),
                "valor": 25000,
                "tipo": "ahorro",
                "ambito": "personal",
                "descripcion": "Aporte",
            },
        )


def test_resumen_bolsillos_devuelve_total_y_cantidad_de_ahorros() -> None:
    db = _ConexionFake(
        [
            _ResultadoFake(
                [
                    {
                        "id_bolsillo": 9,
                        "cantidad": 2,
                        "ingresos": 0,
                        "gastos": 0,
                        "ahorros": 75000,
                    }
                ]
            )
        ]
    )
    assert resumen_bolsillos("u-1", db) == [
        {"idBolsillo": 9, "cantidad": 2, "ingresos": 0, "gastos": 0, "ahorros": 75000}
    ]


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
