from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "mysql+pymysql://finapp:finapp@127.0.0.1:3307/finapp"
    finapp_jwt_secret: str = ""
    cookie_samesite: str = "lax"
    cookie_secure: bool = False
    password_hash_write: str = ""
    allowed_origins: str = ""
    boveda_encryption_key: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
