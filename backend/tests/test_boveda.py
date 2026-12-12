from typing import Any

import pytest
from pydantic import ValidationError

from app.modules.boveda.repository import crear as crear_en_repositorio
from app.modules.boveda.schemas import CredencialActualizar, CredencialCrear
from app.modules.boveda.service import clasificar, coincidencias


class _ResultadoFake:
    def __init__(self, filas: list[dict[str, Any]]) -> None:
        self._filas = filas

    def mappings(self) -> "_ResultadoFake":
        return self

    def all(self) -> list[dict[str, Any]]:
        return self._filas


class _ConexionFake:
    def __init__(self, filas: list[dict[str, Any]]) -> None:
        self._filas = filas
        self.consultas: list[tuple[str, dict[str, Any]]] = []

    def execute(self, sql: Any, params: dict[str, Any] | None = None) -> _ResultadoFake:
        self.consultas.append((str(sql), params or {}))
        return _ResultadoFake(self._filas)


def test_boveda_sin_datos_es_valida() -> None:
    credencial = CredencialCrear(
        nombre=None,
        dominio=None,
        usuario=None,
        contrasena=None,
        descripcion=None,
    )

    assert credencial.nombre is None


def test_boveda_acepta_nombre_sin_titulo_usuario_o_contrasena() -> None:
    credencial = CredencialCrear(
        nombre="Banco",
        dominio=None,
        usuario=None,
        contrasena=None,
    )

    assert credencial.nombre == "Banco"


def test_boveda_permita_contrasena_vacia() -> None:
    credencial = CredencialCrear(titulo="Banco", usuario="ana", contrasena=" ")

    assert credencial.contrasena == " "


def test_boveda_acepta_titulo_usuario_y_contrasena() -> None:
    credencial = CredencialCrear(
        titulo="Banco",
        nombre="Banco",
        usuario="ana",
        contrasena="secreto-seguro",
    )

    assert credencial.titulo == "Banco"


def test_boveda_acepta_url_de_imagen() -> None:
    credencial = CredencialCrear(
        titulo="Google",
        usuario="ana",
        imagen="https://icon.horse/icon/accounts.google.com",
    )

    assert credencial.imagen == "https://icon.horse/icon/accounts.google.com"


def test_boveda_rechaza_imagen_que_no_es_url_publica() -> None:
    with pytest.raises(ValidationError):
        CredencialCrear(
            titulo="Google",
            usuario="ana",
            imagen="accounts.google.com",
        )


def test_boveda_rechaza_esquema_no_http_y_campos_extra() -> None:
    with pytest.raises(ValidationError):
        CredencialCrear(
            titulo="FTP",
            imagen="ftp://ejemplo.com/icono.png",
        )

    with pytest.raises(ValidationError):
        CredencialCrear.model_validate({"titulo": "Banco", "campo_desconocido": "x"})

    actualizacion = CredencialActualizar(usuario="nuevo@ejemplo.com")
    assert actualizacion.model_dump(exclude_unset=True) == {"usuario": "nuevo@ejemplo.com"}


def test_coincidencias_sin_criterios_no_consulta_bd() -> None:
    db = _ConexionFake([{"id_credencial": "c-1"}])

    assert coincidencias("u-1", db, {"titulo": "Solo titulo"}) == []  # type: ignore[arg-type]
    assert db.consultas == []


def test_clasificar_casos_crear_ambiguo_fusionar_y_sugerir() -> None:
    db_vacio = _ConexionFake([])
    assert clasificar("u-1", db_vacio, {"recurso": "github.com"}) == {  # type: ignore[arg-type]
        "accion": "crear"
    }

    db_multiple = _ConexionFake(
        [{"id_credencial": "c-1"}, {"id_credencial": "c-2"}]
    )
    assert clasificar(
        "u-1",
        db_multiple,  # type: ignore[arg-type]
        {"recurso": "github.com", "usuario": "ana"},
    ) == {"accion": "ambiguo", "ids": ["c-1", "c-2"]}

    db_exacto = _ConexionFake(
        [{"id_credencial": "c-1", "recurso": "github.com", "usuario_acceso": "ana"}]
    )
    assert clasificar(
        "u-1",
        db_exacto,  # type: ignore[arg-type]
        {"recurso": "github.com", "usuario": "ana"},
    ) == {"accion": "fusionar", "confianza": "alta", "id": "c-1"}

    assert clasificar(
        "u-1",
        db_exacto,  # type: ignore[arg-type]
        {"recurso": "github.com", "usuario": "otra"},
    ) == {"accion": "fusionar", "confianza": "revisar", "id": "c-1"}

    assert clasificar(
        "u-1",
        db_exacto,  # type: ignore[arg-type]
        {"recurso": "gitlab.com", "usuario": "otra"},
    ) == {"accion": "sugerir", "confianza": "baja", "id": "c-1"}


def test_repositorio_crear_exige_al_menos_titulo_usuario_o_secreto() -> None:
    db = _ConexionFake([])
    with pytest.raises(ValueError, match="Se requiere titulo"):
        crear_en_repositorio(
            "u-1",
            db,  # type: ignore[arg-type]
            {"dominio": "ejemplo.com"},
            "",
            False,
        )
