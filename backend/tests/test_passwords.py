from app.modules.usuarios.passwords import codificar_pbkdf2, verificar


def test_pbkdf2_round_trip() -> None:
    almacenado = codificar_pbkdf2("ClaveSegura123")

    assert almacenado.startswith("pbkdf2$")
    assert verificar("ClaveSegura123", almacenado)
    assert not verificar("ClaveIncorrecta", almacenado)
