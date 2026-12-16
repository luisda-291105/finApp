from datetime import date, timedelta
from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.modules.contabilidad.bolsillos import servicio
from app.modules.contabilidad.bolsillos.dto import BolsilloCrear, MovimientoBolsilloCrear
from app.modules.contabilidad.bolsillos.modelo import monto_pagado


def test_ahorro_admite_meta_y_fecha_objetivo_opcionales() -> None:
    datos = BolsilloCrear.model_validate(
        {"nombre": "Viaje", "tipo": "AHORRO", "meta": 500_000, "fechaObjetivo": "2027-06-01"}
    )
    assert datos.meta == 500_000
    assert datos.fecha_objetivo == date(2027, 6, 1)


@pytest.mark.parametrize("fecha", [date.today(), date.today() - timedelta(days=1)])
def test_fecha_objetivo_debe_ser_estrictamente_futura(fecha: date) -> None:
    with pytest.raises(ValidationError, match="posterior a hoy"):
        BolsilloCrear.model_validate(
            {
                "nombre": "Viaje",
                "tipo": "AHORRO",
                "fechaObjetivo": fecha.isoformat(),
            }
        )


def test_deuda_requiere_acreedor_y_monto_original() -> None:
    datos = BolsilloCrear.model_validate(
        {
            "nombre": "Deuda banco",
            "tipo": "DEUDA",
            "acreedor": "Banco",
            "montoOriginal": 900_000,
        }
    )
    assert datos.saldo_pendiente == 900_000
    assert datos.acreedor == "Banco"


def test_cobro_valido_con_datos_de_plantilla_y_configuracion_avanzada() -> None:
    datos = BolsilloCrear.model_validate(
        {
            "nombre": "Cobro amigo",
            "tipo": "COBRO",
            "contraparte": "amigo",
            "montoOriginal": 200_000,
            "saldoPendiente": 200_000,
            "fechaVencimiento": "2027-01-10",
            "montoCuota": 50_000,
            "configuracionAvanzada": {
                "tasaInteres": "1.50",
                "cuotasProgramadas": 4,
                "moneda": "USD",
            },
        }
    )
    assert datos.tipo == "COBRO"
    assert datos.monto_original == 200_000
    assert datos.configuracion_avanzada.tasa_interes == Decimal("1.50")
    assert datos.configuracion_avanzada.cuotas_programadas == 4


def test_cobro_acepta_relacion_con_contacto_o_cliente() -> None:
    contacto = BolsilloCrear.model_validate(
        {
            "nombre": "Cobro amigo",
            "tipo": "COBRO",
            "idContacto": "contacto-1",
            "montoOriginal": 100_000,
        }
    )
    tercero = BolsilloCrear.model_validate(
        {
            "nombre": "Cobro cliente",
            "tipo": "COBRO",
            "idTercero": 12,
            "montoOriginal": 100_000,
        }
    )
    assert contacto.id_contacto == "contacto-1"
    assert tercero.id_tercero == 12


def test_bolsillo_no_acepta_relacion_ambigua_ni_en_ahorro() -> None:
    with pytest.raises(ValidationError, match="una sola relación"):
        BolsilloCrear.model_validate(
            {
                "nombre": "Cobro",
                "tipo": "COBRO",
                "contraparte": "Amigo",
                "idContacto": "contacto-1",
                "idTercero": 12,
                "montoOriginal": 100_000,
            }
        )
    with pytest.raises(ValidationError, match="solo COBRO o DEUDA"):
        BolsilloCrear.model_validate(
            {"nombre": "Ahorro", "tipo": "AHORRO", "idContacto": "contacto-1"}
        )


def test_crear_valida_que_el_tercero_sea_del_usuario_y_del_tipo(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(servicio.modelo, "obtener_contacto", lambda *_: None)
    monkeypatch.setattr(
        servicio.modelo,
        "obtener_tercero",
        lambda *_: {"id": 12, "nombre": "Proveedor", "tipo": "proveedor"},
    )
    with pytest.raises(servicio.BolsilloError, match="cliente o ambos"):
        servicio.crear(
            object(),
            "u-1",
            BolsilloCrear.model_validate(
                {
                    "nombre": "Cobro proveedor",
                    "tipo": "COBRO",
                    "contraparte": "Proveedor",
                    "idTercero": 12,
                    "montoOriginal": 100_000,
                }
            ),
        )


def test_crear_guarda_la_relacion_con_contacto_y_nombre_actual(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    guardado: list[dict[str, object]] = []
    monkeypatch.setattr(
        servicio.modelo,
        "obtener_contacto",
        lambda *_: {"id_contacto": "contacto-1", "nombre": "Amigo actualizado"},
    )
    monkeypatch.setattr(
        servicio.modelo,
        "crear",
        lambda _db, _usuario, datos: guardado.append(datos) or datos,
    )
    bolsillo = BolsilloCrear.model_validate(
        {
            "nombre": "Cobro amigo",
            "tipo": "COBRO",
            "idContacto": "contacto-1",
            "montoOriginal": 100_000,
        }
    )
    servicio.crear(object(), "u-1", bolsillo)
    assert guardado[0]["id_contacto"] == "contacto-1"
    assert guardado[0]["contraparte"] == "Amigo actualizado"


def test_rechaza_saldo_inicial_mayor_al_monto_original() -> None:
    with pytest.raises(ValidationError):
        BolsilloCrear.model_validate(
            {
                "nombre": "Cobro",
                "tipo": "COBRO",
                "contraparte": "amigo",
                "montoOriginal": 100_000,
                "saldoPendiente": 120_000,
            }
        )


def test_saldo_pagado_es_derivado_y_no_se_persiste() -> None:
    assert monto_pagado(200_000, 150_000) == 50_000


def test_aceptacion_abono_actualiza_saldo_y_registra_movimiento(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    bolsillo = {
        "id_bolsillo": 7,
        "usuario_id": "u-1",
        "tipo": "COBRO",
        "monto_original": 200_000,
        "saldo_pendiente": 200_000,
    }
    cambios: list[tuple[str, object]] = []
    movimientos: list[dict[str, object]] = []
    monkeypatch.setattr(servicio.modelo, "obtener", lambda *_: bolsillo.copy())
    monkeypatch.setattr(
        servicio.modelo,
        "actualizar_saldo",
        lambda _db, _id, _usuario, saldo: cambios.append(("saldo", saldo)),
    )
    monkeypatch.setattr(
        servicio.modelo,
        "crear_movimiento",
        lambda _db, movimiento: movimientos.append(movimiento.copy()) or {"id": 12},
    )

    resultado = servicio.registrar_abono(
        object(),
        "u-1",
        7,
        MovimientoBolsilloCrear(fecha=date(2026, 12, 15), monto=50_000),
    )

    assert cambios == [("saldo", 150_000)]
    assert movimientos[0]["tipo"] == "INGRESO"
    assert movimientos[0]["monto"] == 50_000
    assert resultado["saldo_pendiente"] == 150_000
    assert resultado["monto_pagado"] == 50_000


def test_abono_no_puede_superar_saldo_pendiente(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        servicio.modelo,
        "obtener",
        lambda *_: {
            "id_bolsillo": 7,
            "usuario_id": "u-1",
            "tipo": "COBRO",
            "monto_original": 200_000,
            "saldo_pendiente": 20_000,
        },
    )
    with pytest.raises(servicio.BolsilloError, match="saldo pendiente"):
        servicio.registrar_abono(
            object(),
            "u-1",
            7,
            MovimientoBolsilloCrear(fecha=date(2026, 12, 15), monto=25_000),
        )


def test_reversion_de_pago_de_deuda_restaura_saldo_y_registra_ingreso(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    bolsillo = {
        "id_bolsillo": 8,
        "usuario_id": "u-1",
        "tipo": "DEUDA",
        "monto_original": 200_000,
        "saldo_pendiente": 150_000,
    }
    cambios: list[int] = []
    movimientos: list[dict[str, object]] = []
    monkeypatch.setattr(servicio.modelo, "obtener", lambda *_: bolsillo.copy())
    monkeypatch.setattr(
        servicio.modelo,
        "actualizar_saldo",
        lambda _db, _id, _usuario, saldo: cambios.append(saldo),
    )
    monkeypatch.setattr(
        servicio.modelo,
        "crear_movimiento",
        lambda _db, datos: movimientos.append(datos.copy()) or {"id": 13},
    )

    resultado = servicio.revertir_abono(
        object(), "u-1", 8, 50_000, date(2026, 12, 15), "Pago", id_movimiento_contable=99
    )

    assert resultado["saldo_pendiente"] == 200_000
    assert resultado["monto_pagado"] == 0
    assert cambios == [200_000]
    assert movimientos[0]["tipo"] == "INGRESO"
    assert movimientos[0]["id_movimiento_contable"] == 99
