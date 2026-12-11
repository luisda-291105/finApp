import pytest
from pydantic import ValidationError

from app.modules.usuarios.schemas import RegistroSchema


def test_identificacion_es_opcional() -> None:
    datos = RegistroSchema(
        nombre="Ana Perez",
        correo=None,
        telefono=None,
        contrasena="ClaveSegura123",
    )

    assert datos.identificacion is None


def test_identificacion_se_normaliza() -> None:
    datos = RegistroSchema(
        identificacion="1.234.567",
        nombre="Ana Perez",
        correo=None,
        telefono=None,
        contrasena="ClaveSegura123",
    )

    assert datos.identificacion == "1234567"


@pytest.mark.parametrize("identificacion", ["123", "1234567890123", "abc1234"])
def test_identificacion_invalida(identificacion: str) -> None:
    with pytest.raises(ValidationError):
        RegistroSchema(
            identificacion=identificacion,
            nombre="Ana Perez",
            correo=None,
            telefono=None,
            contrasena="ClaveSegura123",
        )
