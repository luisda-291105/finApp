import pytest
from pydantic import ValidationError

from app.modules.boveda.schemas import CredencialCrear


def test_boveda_sin_minimos_es_invalida() -> None:
    with pytest.raises(ValidationError):
        CredencialCrear(titulo=None, usuario=None, contrasena=None)


def test_boveda_no_permite_contrasena_vacia() -> None:
    with pytest.raises(ValidationError):
        CredencialCrear(titulo="Banco", usuario="ana", contrasena=" ")


def test_boveda_acepta_titulo_usuario_y_contrasena() -> None:
    credencial = CredencialCrear(
        titulo="Banco",
        usuario="ana",
        contrasena="secreto-seguro",
    )

    assert credencial.titulo == "Banco"
