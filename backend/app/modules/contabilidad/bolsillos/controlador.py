"""Rutas HTTP del módulo de bolsillos."""
from typing import Any

from fastapi import APIRouter, Request, Security
from fastapi.responses import JSONResponse

from app.modules.contabilidad.bolsillos.dto import BolsilloCrear
from app.modules.contabilidad.bolsillos.servicio import BolsilloError, crear, listar
from app.modules.usuarios.repository import conexion
from app.shared.http import usuario_actual
from app.shared.openapi import ErrorRespuesta, cookie_scheme

router = APIRouter(
    prefix="/bolsillo",
    tags=["bolsillos"],
    dependencies=[Security(cookie_scheme)],
    responses={401: {"model": ErrorRespuesta, "description": "Sesión no válida."}},
)


@router.get("")
def listar_bolsillos(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": listar(db, usuario_id)}


@router.post("", status_code=201)
def crear_bolsillo(datos: BolsilloCrear, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    try:
        with conexion() as db:
            creado = crear(db, usuario_id, datos)
    except BolsilloError as error:
        return JSONResponse(
            status_code=422,
            content={"tipo": "error", "mensaje": str(error)},
        )
    return {"tipo": "ok", "datos": creado}


