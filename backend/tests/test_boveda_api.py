from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.exc import IntegrityError

from app.main import app
from app.modules.auth.tokens import emitir
from app.modules.boveda import router as boveda_router
from app.shared.config import get_settings
from app.shared.criptografia import cifrar

CLAVE_PRUEBA_B64 = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY="


class _DbFake:
    def __init__(self) -> None:
        self.ejecuciones: list[tuple[str, dict[str, Any]]] = []

    def execute(self, sql: Any, params: dict[str, Any] | None = None) -> "_DbFake":
        self.ejecuciones.append((str(sql), params or {}))
        return self


def _fila_credencial(**cambios: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "id_credencial": "cred-1",
        "id_usuario": "usr-1",
        "titulo": "Banco",
        "nombre": "Banco",
        "dominio": "banco.ejemplo.com",
        "recurso": "banco.ejemplo.com",
        "usuario_acceso": "ana@ejemplo.com",
        "descripcion": "Cuenta principal",
        "secreto_cifrado": "clave-oculta",
        "imagen_url": "https://icon.horse/icon/banco.ejemplo.com",
        "falta_titulo": False,
        "falta_contrasena": False,
        "fecha_creacion": datetime(2026, 1, 10, 12, 0, tzinfo=UTC),
        "fecha_actualizacion": datetime(2026, 1, 11, 12, 0, tzinfo=UTC),
    }
    base.update(cambios)
    return base


@pytest.fixture
def cookie_auth(monkeypatch: pytest.MonkeyPatch) -> Iterator[dict[str, str]]:
    monkeypatch.setenv("FINAPP_JWT_SECRET", CLAVE_PRUEBA_B64)
    monkeypatch.delenv("BOVEDA_ENCRYPTION_KEY", raising=False)
    get_settings.cache_clear()
    valor_cookie = emitir("usr-1")
    yield {"FINAPP_AUTH": valor_cookie}
    get_settings.cache_clear()


@pytest.fixture
def db_fake(monkeypatch: pytest.MonkeyPatch) -> _DbFake:
    db = _DbFake()

    @contextmanager
    def _conexion_falsa() -> Iterator[_DbFake]:
        yield db

    monkeypatch.setattr(boveda_router, "conexion", _conexion_falsa)
    return db


@pytest.mark.asyncio
async def test_credenciales_requiere_sesion_valida() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_sin_cookie = await client.get("/credencial")
        resp_cookie_invalida = await client.get(
            "/credencial", cookies={"FINAPP_AUTH": "invalido"}
        )

    assert resp_sin_cookie.status_code == 401
    assert resp_cookie_invalida.status_code == 401


@pytest.mark.asyncio
async def test_listar_faltantes_y_resumen_ocultan_secreto(
    monkeypatch: pytest.MonkeyPatch,
    cookie_auth: dict[str, str],
    db_fake: _DbFake,
) -> None:
    filas = [
        _fila_credencial(id_credencial="cred-1", falta_titulo=False, falta_contrasena=False),
        _fila_credencial(id_credencial="cred-2", falta_titulo=True, falta_contrasena=False),
    ]

    def _listar(usuario_id: str, db: Any, faltantes: bool = False) -> list[dict[str, Any]]:
        assert usuario_id == "usr-1"
        if faltantes:
            return [filas[1]]
        return filas

    monkeypatch.setattr(boveda_router, "listar", _listar)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_lista = await client.get("/credencial", cookies=cookie_auth)
        resp_faltantes = await client.get("/credencial/faltantes", cookies=cookie_auth)
        resp_resumen = await client.get("/credencial/resumen", cookies=cookie_auth)

    assert resp_lista.status_code == 200
    datos = resp_lista.json()["datos"]
    assert len(datos) == 2
    assert datos[0]["idCredencial"] == "cred-1"
    assert datos[0]["usuario"] == "ana@ejemplo.com"
    assert "secreto_cifrado" not in datos[0]

    assert resp_faltantes.status_code == 200
    assert [item["idCredencial"] for item in resp_faltantes.json()["datos"]] == ["cred-2"]

    assert resp_resumen.status_code == 200
    assert resp_resumen.json()["datos"] == {"total": 2, "faltantes": 1, "completos": 1}


@pytest.mark.asyncio
async def test_buscar_credenciales_maneja_vacio_largo_y_resultados(
    monkeypatch: pytest.MonkeyPatch,
    cookie_auth: dict[str, str],
    db_fake: _DbFake,
) -> None:
    monkeypatch.setattr(
        boveda_router,
        "buscar",
        lambda uid, db, termino, limit: [_fila_credencial(nombre=f"Match {termino}")],
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_vacio = await client.get("/credencial/buscar?termino=   ", cookies=cookie_auth)
        resp_largo = await client.get(
            f"/credencial/buscar?termino={'a' * 101}", cookies=cookie_auth
        )
        resp_ok = await client.get("/credencial/buscar?termino=banco", cookies=cookie_auth)

    assert resp_vacio.status_code == 200
    assert resp_vacio.json() == {"tipo": "ok", "datos": []}
    assert resp_largo.status_code == 422
    assert resp_ok.status_code == 200
    assert resp_ok.json()["datos"][0]["nombre"] == "Match banco"


@pytest.mark.asyncio
async def test_crear_actualizar_detalle_y_eliminar_credencial(
    monkeypatch: pytest.MonkeyPatch,
    cookie_auth: dict[str, str],
    db_fake: _DbFake,
) -> None:
    monkeypatch.setattr(boveda_router, "coincidencias", lambda uid, db, datos: [])
    monkeypatch.setattr(
        boveda_router,
        "crear",
        lambda uid, db, datos, secreto, presente: _fila_credencial(
            id_credencial="cred-nueva",
            nombre=datos.get("nombre"),
            usuario_acceso=datos.get("usuario"),
        ),
    )
    monkeypatch.setattr(
        boveda_router,
        "obtener",
        lambda uid, db, cid: _fila_credencial(id_credencial=cid) if cid == "cred-nueva" else None,
    )
    monkeypatch.setattr(
        boveda_router,
        "actualizar",
        lambda uid, db, cid, datos, secreto: (
            _fila_credencial(id_credencial=cid, nombre=datos.get("nombre", "Banco"))
            if cid == "cred-nueva"
            else None
        ),
    )
    monkeypatch.setattr(
        boveda_router,
        "eliminar",
        lambda uid, db, cid: cid == "cred-nueva",
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_crear = await client.post(
            "/credencial",
            cookies=cookie_auth,
            json={"nombre": "GitHub", "usuario": "dev", "contrasena": "clave"},
        )
        resp_detalle_ok = await client.get("/credencial/id/cred-nueva", cookies=cookie_auth)
        resp_detalle_404 = await client.get("/credencial/id/no-existe", cookies=cookie_auth)
        resp_put_ok = await client.put(
            "/credencial/id/cred-nueva",
            cookies=cookie_auth,
            json={"nombre": "GitHub Pro"},
        )
        resp_put_404 = await client.put(
            "/credencial/id/no-existe",
            cookies=cookie_auth,
            json={"nombre": "Otro"},
        )
        resp_del_ok = await client.delete("/credencial/id/cred-nueva", cookies=cookie_auth)
        resp_del_404 = await client.delete("/credencial/id/no-existe", cookies=cookie_auth)

    assert resp_crear.status_code == 201
    assert resp_crear.json()["datos"]["idCredencial"] == "cred-nueva"
    assert resp_detalle_ok.status_code == 200
    assert resp_detalle_404.status_code == 404
    assert resp_put_ok.status_code == 200
    assert resp_put_ok.json()["datos"]["nombre"] == "GitHub Pro"
    assert resp_put_404.status_code == 404
    assert resp_del_ok.status_code == 200
    assert resp_del_404.status_code == 404


@pytest.mark.asyncio
async def test_crear_credencial_devuelve_409_si_hay_duplicados_o_integrity_error(
    monkeypatch: pytest.MonkeyPatch,
    cookie_auth: dict[str, str],
    db_fake: _DbFake,
) -> None:
    monkeypatch.setattr(
        boveda_router,
        "coincidencias",
        lambda uid, db, datos: [
            _fila_credencial(id_credencial="c-1"),
            _fila_credencial(id_credencial="c-2"),
        ],
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_dup = await client.post(
            "/credencial",
            cookies=cookie_auth,
            json={"nombre": "Banco", "usuario": "ana@ejemplo.com"},
        )

    assert resp_dup.status_code == 409
    assert resp_dup.json()["datos"]["codigo"] == "DUPLICADO_EXACTO"
    assert len(resp_dup.json()["datos"]["duplicados"]) == 2

    monkeypatch.setattr(boveda_router, "coincidencias", lambda uid, db, datos: [])

    def _crear_con_error(*_args: Any) -> dict[str, Any]:
        raise IntegrityError("INSERT", {}, Exception("dup"))

    monkeypatch.setattr(boveda_router, "crear", _crear_con_error)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_integrity = await client.post(
            "/credencial",
            cookies=cookie_auth,
            json={"nombre": "Banco", "usuario": "ana@ejemplo.com"},
        )

    assert resp_integrity.status_code == 409
    assert resp_integrity.json()["datos"]["codigo"] == "DUPLICADO_EXACTO"


@pytest.mark.asyncio
async def test_revelar_contrasena_descifra_gcm_y_agrega_cabeceras_no_store(
    monkeypatch: pytest.MonkeyPatch,
    cookie_auth: dict[str, str],
    db_fake: _DbFake,
) -> None:
    valor_cifrado = cifrar("MiSecreto!2026")
    filas_por_id = {
        "cred-gcm": _fila_credencial(id_credencial="cred-gcm", secreto_cifrado=valor_cifrado),
        "cred-plana": _fila_credencial(id_credencial="cred-plana", secreto_cifrado="TextoPlano"),
        "cred-rota": _fila_credencial(id_credencial="cred-rota", secreto_cifrado="gcm$corrupto"),
    }
    monkeypatch.setattr(
        boveda_router,
        "obtener",
        lambda uid, db, cid: filas_por_id.get(cid),
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_gcm = await client.get("/credencial/cred-gcm/contrasena", cookies=cookie_auth)
        resp_plana = await client.get("/credencial/cred-plana/contrasena", cookies=cookie_auth)
        resp_rota = await client.get("/credencial/cred-rota/contrasena", cookies=cookie_auth)
        resp_404 = await client.get("/credencial/no-existe/contrasena", cookies=cookie_auth)

    assert resp_gcm.status_code == 200
    assert resp_gcm.json()["datos"]["contrasena"] == "MiSecreto!2026"
    assert resp_gcm.headers["cache-control"] == "no-store"
    assert resp_gcm.headers["pragma"] == "no-cache"
    assert len(db_fake.ejecuciones) == 1

    assert resp_plana.status_code == 200
    assert resp_plana.json()["datos"]["contrasena"] == "TextoPlano"
    assert resp_rota.status_code == 500
    assert resp_404.status_code == 404


@pytest.mark.asyncio
async def test_historial_credencial_oculta_valor_vigente_duplicado(
    monkeypatch: pytest.MonkeyPatch,
    cookie_auth: dict[str, str],
    db_fake: _DbFake,
) -> None:
    valor_cifrado = cifrar("ClaveActual")
    monkeypatch.setattr(
        boveda_router,
        "obtener",
        lambda uid, db, cid: _fila_credencial(
            id_credencial=cid,
            usuario_acceso="ana@ejemplo.com",
            secreto_cifrado=valor_cifrado,
        ),
    )
    monkeypatch.setattr(
        boveda_router,
        "listar_historial",
        lambda uid, db, cid: [
            {
                "id_historial": "h-2",
                "usuario_acceso": "ana@ejemplo.com",
                "contrasena": "ClaveActual",
                "fecha_guardado": datetime(2026, 1, 11, 12, 0, tzinfo=UTC),
            },
            {
                "id_historial": "h-1",
                "usuario_acceso": "ana@ejemplo.com",
                "contrasena": "ClaveAnterior",
                "fecha_guardado": datetime(2026, 1, 1, 12, 0, tzinfo=UTC),
            },
        ],
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_uno = await client.get("/credencial/cred-1/historial", cookies=cookie_auth)
        resp_dos = await client.get("/credencial/id/cred-1/historial", cookies=cookie_auth)

    for resp in (resp_uno, resp_dos):
        assert resp.status_code == 200
        assert resp.headers["cache-control"] == "no-store"
        assert [item["id_historial"] for item in resp.json()["datos"]] == ["h-1"]


@pytest.mark.asyncio
async def test_importar_previsualizar_y_fusionar(
    monkeypatch: pytest.MonkeyPatch,
    cookie_auth: dict[str, str],
    db_fake: _DbFake,
) -> None:
    monkeypatch.setattr(
        boveda_router,
        "obtener",
        lambda uid, db, cid: _fila_credencial(id_credencial=cid) if cid == "cred-1" else None,
    )

    csv_contenido = b"nombre;usuario;contrasena\nBanco;ana;1234\n"
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_csv = await client.post(
            "/credencial/importar/previsualizar",
            cookies=cookie_auth,
            files={"archivo": ("credenciales.csv", csv_contenido, "text/csv")},
        )
        resp_ext_invalida = await client.post(
            "/credencial/importar/previsualizar",
            cookies=cookie_auth,
            files={"archivo": ("notas.txt", b"hola", "text/plain")},
        )
        resp_grande = await client.post(
            "/credencial/importar/previsualizar",
            cookies=cookie_auth,
            files={"archivo": ("grande.csv", b"a" * (2 * 1024 * 1024 + 1), "text/csv")},
        )
        resp_fusionar_ok = await client.post(
            "/credencial/fusionar",
            cookies=cookie_auth,
            json={"destino_id": "cred-1", "confirmar": True},
        )
        resp_fusionar_404 = await client.post(
            "/credencial/fusionar",
            cookies=cookie_auth,
            json={"destino_id": "no-existe", "confirmar": True},
        )

    assert resp_csv.status_code == 200
    assert resp_csv.json()["datos"] == [
        {
            "datos": {"nombre": "Banco", "usuario": "ana", "contrasena": "1234"},
            "accion": "crear",
        }
    ]
    assert resp_ext_invalida.status_code == 422
    assert resp_grande.status_code == 422
    assert resp_fusionar_ok.status_code == 200
    assert resp_fusionar_ok.json()["datos"] == {"fusionado": True, "id": "cred-1"}
    assert resp_fusionar_404.status_code == 404
