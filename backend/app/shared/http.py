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
