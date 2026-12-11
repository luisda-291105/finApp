from datetime import date, datetime
from typing import Any

from fastapi import HTTPException, Request

from app.modules.auth.tokens import validar


def usuario_actual(request: Request) -> str:
    token = request.cookies.get("FINAPP_AUTH")
    if not token:
        raise HTTPException(status_code=401, detail="Sesion expirada.")
    try:
        claims = validar(token)
    except Exception as error:
        raise HTTPException(status_code=401, detail="Sesion expirada.") from error
    sub = claims.get("sub")
    if not isinstance(sub, str) or not sub:
        raise HTTPException(status_code=401, detail="Sesion expirada.")
    return sub


def json_safe(valor: Any) -> Any:
    if isinstance(valor, (datetime, date)):
        return valor.isoformat()
    if isinstance(valor, dict):
        return {clave: json_safe(contenido) for clave, contenido in valor.items()}
    if isinstance(valor, (list, tuple)):
        return [json_safe(contenido) for contenido in valor]
    if isinstance(valor, bytes):
        return None
    return valor
