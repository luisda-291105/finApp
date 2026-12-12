from functools import lru_cache
from pathlib import Path

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8085


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(BACKEND_DIR / ".env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    host: str = Field(
        default=DEFAULT_HOST,
        min_length=1,
        validation_alias=AliasChoices("HOST", "BACKEND_HOST", "UVICORN_HOST"),
    )
    port: int = Field(
        default=DEFAULT_PORT,
        ge=1,
        le=65535,
        validation_alias=AliasChoices("PORT", "BACKEND_PORT", "UVICORN_PORT"),
    )
    database_url: str = "mysql+pymysql://finapp:finapp@127.0.0.1:3306/finapp"
    finapp_jwt_secret: str = ""
    cookie_samesite: str = "lax"
    cookie_secure: bool = False
    password_hash_write: str = ""
    allowed_origins: str = "http://127.0.0.1:5173,http://localhost:5173"
    boveda_encryption_key: str = ""

    @field_validator("host")
    @classmethod
    def validar_host(cls, valor: str) -> str:
        limpio = valor.strip()
        if not limpio:
            raise ValueError("host no puede estar vacio")
        return limpio


@lru_cache
def get_settings() -> Settings:
    return Settings()


def iniciar_servidor(
    *,
    host: str | None = None,
    port: int | None = None,
    reload: bool = True,
) -> None:
    """Inicia la API finApp en Uvicorn usando host y port preconfigurados."""
    import uvicorn

    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host=host if host is not None else settings.host,
        port=port if port is not None else settings.port,
        reload=reload,
        app_dir=str(BACKEND_DIR),
        reload_dirs=[str(BACKEND_DIR / "app")] if reload else None,
    )
