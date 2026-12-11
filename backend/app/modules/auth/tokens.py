import base64
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt

from app.shared.config import get_settings


def clave_jwt() -> bytes:
    secreto = get_settings().finapp_jwt_secret.strip()
    if not secreto:
        raise RuntimeError("FINAPP_JWT_SECRET no esta configurado")
    return base64.b64decode(secreto, validate=True)


def emitir(id_usuario: str) -> str:
    ahora = datetime.now(UTC)
    expira_en = ahora + timedelta(hours=8)
    payload = {
        "sub": id_usuario,
        "jti": str(uuid.uuid4()),
        "iat": int(ahora.timestamp()),
        "exp": int(expira_en.timestamp()),
        "expiraEn": int(expira_en.timestamp() * 1000),
        "actividad": int(ahora.timestamp() * 1000),
    }
    return jwt.encode(payload, clave_jwt(), algorithm="HS256")


def validar(token: str) -> dict[str, Any]:
    return jwt.decode(
        token,
        clave_jwt(),
        algorithms=["HS256"],
        options={"require": ["sub", "iat", "exp"]},
    )


def renovar(token: str) -> str:
    claims = validar(token)
    ahora = datetime.now(UTC)
    expira_milisegundos = int(claims["expiraEn"])
    expira_en = datetime.fromtimestamp(expira_milisegundos / 1000, UTC)
    if expira_en <= ahora:
        raise jwt.InvalidTokenError("Sesion absoluta vencida")
    payload = {
        "sub": claims["sub"],
        "jti": str(uuid.uuid4()),
        "iat": int(ahora.timestamp()),
        "exp": int(expira_en.timestamp()),
        "expiraEn": expira_milisegundos,
        "actividad": int(ahora.timestamp() * 1000),
    }
    return jwt.encode(payload, clave_jwt(), algorithm="HS256")
