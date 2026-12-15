from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.modules.auth.tokens import emitir
from app.modules.catalogos import router as catalogos_router
from app.modules.catalogos.repository import generar_codigo
from app.shared.config import get_settings

CLAVE_PRUEBA_B64 = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY="


class _DbFake:
    def execute(self, sql: Any, params: dict[str, Any] | None = None) -> Any:
        self.ultima_consulta = (str(sql), params or {})
        return self


@pytest.fixture
def cookie_auth(monkeypatch: pytest.MonkeyPatch) -> Iterator[dict[str, str]]:
    monkeypatch.setenv("FINAPP_JWT_SECRET", CLAVE_PRUEBA_B64)
    get_settings.cache_clear()
    valor_cookie = emitir("usr-1")
    yield {"FINAPP_AUTH": valor_cookie}
    get_settings.cache_clear()


@pytest.fixture
def db_fake(monkeypatch: pytest.MonkeyPatch) -> Iterator[_DbFake]:
    db = _DbFake()

    @contextmanager
    def _conexion_falsa() -> Iterator[_DbFake]:
        yield db

    monkeypatch.setattr(catalogos_router, "conexion", _conexion_falsa)
    yield db


def test_generar_codigo_normaliza_acentos_y_espacios() -> None:
    assert generar_codigo("  Tarjeta Débito  ") == "tarjeta_debito"
    assert generar_codigo("PSE") == "pse"
    assert generar_codigo("@@@") == "medio_pago"


@pytest.mark.asyncio
async def test_catalogo_requiere_sesion_valida() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        respuesta = await client.get("/catalogo/medio-pago")

    assert respuesta.status_code == 401


@pytest.mark.asyncio
async def test_lista_medios_de_pago_del_catalogo(
    monkeypatch: pytest.MonkeyPatch,
    cookie_auth: dict[str, str],
    db_fake: _DbFake,
) -> None:
    medios = [
        {"id": 1, "codigo": "efectivo", "nombre": "Efectivo", "orden": 1},
        {"id": 3, "codigo": "nequi", "nombre": "Nequi", "orden": 3},
    ]
    monkeypatch.setattr(catalogos_router, "listar_medios_pago", lambda db: medios)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        respuesta = await client.get(
            "/catalogo/medio-pago", cookies=cookie_auth
        )

    assert respuesta.status_code == 200
    assert respuesta.json() == {"tipo": "ok", "datos": medios}


@pytest.mark.asyncio
async def test_registra_medio_nuevo_con_tipo_medio_pago(
    monkeypatch: pytest.MonkeyPatch,
    cookie_auth: dict[str, str],
    db_fake: _DbFake,
) -> None:
    creado = {"id": 9, "codigo": "daviplata", "nombre": "Daviplata", "orden": 8}
    monkeypatch.setattr(catalogos_router, "existe_nombre", lambda db, nombre: False)
    monkeypatch.setattr(catalogos_router, "existe_codigo", lambda db, codigo: False)
    registrar = lambda db, nombre, codigo: creado
    monkeypatch.setattr(catalogos_router, "crear_medio_pago", registrar)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        respuesta = await client.post(
            "/catalogo/medio-pago",
            json={"nombre": "  Daviplata  "},
            cookies=cookie_auth,
        )

    assert respuesta.status_code == 201
    assert respuesta.json() == {"tipo": "ok", "datos": creado}


@pytest.mark.asyncio
async def test_rechaza_medio_duplicado(
    monkeypatch: pytest.MonkeyPatch,
    cookie_auth: dict[str, str],
    db_fake: _DbFake,
) -> None:
    monkeypatch.setattr(catalogos_router, "existe_nombre", lambda db, nombre: True)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        respuesta = await client.post(
            "/catalogo/medio-pago", json={"nombre": "Nequi"}, cookies=cookie_auth
        )

    assert respuesta.status_code == 409
    assert respuesta.json()["datos"]["code"] == "MEDIO_PAGO_DUPLICADO"
