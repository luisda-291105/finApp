import pytest
from pydantic import ValidationError

from app.modules.contactos.schemas import ContactoCrear
from app.shared.busqueda import escapar_contains


def test_contacto_sin_datos_reales_es_invalido() -> None:
    with pytest.raises(ValidationError):
        ContactoCrear(nombre="", telefono=None, correo=None)


def test_contacto_acepta_faltantes() -> None:
    contacto = ContactoCrear(nombre="Ana", telefono=None, correo=None)

    assert contacto.nombre == "Ana"
    assert contacto.telefono is None


def test_contacto_campos_profesionales_son_opcionales() -> None:
    contacto = ContactoCrear(
        nombre="Laura Gomez",
        telefono="+573001234567",
        correo=None,
        notas=None,
        cargo=None,
        empresa=None,
    )

    assert contacto.correo is None
    assert contacto.notas is None
    assert contacto.cargo is None
    assert contacto.empresa is None


def test_busqueda_escapa_contains() -> None:
    assert escapar_contains("100%_x") == r"100\%\_x"


@pytest.mark.parametrize("termino", ["", "a", "x" * 101])
def test_busqueda_rechaza_longitud_invalida(termino: str) -> None:
    with pytest.raises(ValueError):
        escapar_contains(termino)


def test_contacto_acepta_multiples_correos_normalizados() -> None:
    contacto = ContactoCrear(
        nombre="Laura Gomez",
        correo="Laura@Ejemplo.com, trabajo@ejemplo.com, laura@ejemplo.com",
    )

    assert contacto.correo == "laura@ejemplo.com, trabajo@ejemplo.com"


def test_contacto_rechaza_correo_invalido_en_lista() -> None:
    with pytest.raises(ValidationError):
        ContactoCrear(nombre="Laura Gomez", correo="laura@ejemplo.com, invalido")
