from typing import Any

import pytest
import uvicorn
from pydantic import ValidationError

from app.shared.config import (
    BACKEND_DIR,
    DEFAULT_HOST,
    DEFAULT_PORT,
    Settings,
    get_settings,
    iniciar_servidor,
)


def test_settings_preconfigura_host_y_port_por_defecto() -> None:
    settings = Settings(_env_file=None)

    assert settings.host == DEFAULT_HOST == "127.0.0.1"
    assert settings.port == DEFAULT_PORT == 8085


def test_settings_permite_sobrescribir_host_y_port(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("HOST", "localhost")
    monkeypatch.setenv("PORT", "9090")

    settings = Settings(_env_file=None)

    assert settings.host == "localhost"
    assert settings.port == 9090


def test_settings_rechaza_host_y_port_invalidos() -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, host="   ")

    with pytest.raises(ValidationError):
        Settings(_env_file=None, port=0)

    with pytest.raises(ValidationError):
        Settings(_env_file=None, port=70000)


def test_iniciar_servidor_usa_host_y_port_configurados(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    llamadas: list[tuple[tuple[Any, ...], dict[str, Any]]] = []

    def fake_run(*args: Any, **kwargs: Any) -> None:
        llamadas.append((args, kwargs))

    get_settings.cache_clear()
    monkeypatch.setenv("HOST", "127.0.0.1")
    monkeypatch.setenv("PORT", "8085")
    monkeypatch.setattr(uvicorn, "run", fake_run)
    try:
        iniciar_servidor()
    finally:
        get_settings.cache_clear()

    assert len(llamadas) == 1
    args, kwargs = llamadas[0]
    assert args == ("app.main:app",)
    assert kwargs["host"] == "127.0.0.1"
    assert kwargs["port"] == 8085
    assert kwargs["reload"] is True
    assert kwargs["app_dir"] == str(BACKEND_DIR)
    assert kwargs["reload_dirs"] == [str(BACKEND_DIR / "app")]
