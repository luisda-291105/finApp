import pytest
from pydantic import ValidationError

from app.modules.boveda.schemas import CredencialCrear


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
