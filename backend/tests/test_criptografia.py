from app.shared.criptografia import cifrar, descifrar


def test_cifrado_round_trip(monkeypatch) -> None:
    monkeypatch.setenv(
        "FINAPP_JWT_SECRET",
        "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=",
    )
    from app.shared.config import get_settings

    get_settings.cache_clear()
    cifrado = cifrar("secreto-prueba")

    assert cifrado.startswith("gcm$")
    assert descifrar(cifrado) == "secreto-prueba"
