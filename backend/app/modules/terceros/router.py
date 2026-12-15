from typing import Any

from fastapi import APIRouter, Request, Security
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from app.modules.terceros.repository import (
    actualizar,
    crear,
    desactivar,
    existe_documento,
    listar_activos,
)
from app.modules.terceros.schemas import TerceroCrear
from app.modules.usuarios.repository import conexion
from app.shared.http import json_safe, usuario_actual
from app.shared.openapi import cookie_scheme

router = APIRouter(
    prefix="/tercero",
    tags=["terceros"],
    dependencies=[Security(cookie_scheme)],
)


@router.get("", summary="Listar terceros activos")
def listar_terceros(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        filas = listar_activos(usuario_id, db)
    datos = []
    for fila in filas:
        tercero = json_safe(fila)
        tercero["idTercero"] = tercero["id"]
        tercero["numeroDocumento"] = tercero["numero_documento"]
        tercero["tipoDocumento"] = tercero["tipo_documento"]
        tercero["digitoVerificacion"] = tercero["digito_verificacion"]
        datos.append(tercero)
    return {"tipo": "ok", "datos": datos}


@router.post("", status_code=201, summary="Registrar tercero")
def registrar_tercero(datos: TerceroCrear, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    valores = datos.model_dump()
    try:
        with conexion() as db:
            if existe_documento(
                usuario_id,
                db,
                valores["tipo_documento"],
                valores["numero_documento"],
            ):
                return JSONResponse(
                    status_code=409,
                    content={
                        "tipo": "error",
                        "mensaje": "Ya existe un tercero con ese documento.",
                        "datos": {"code": "TERCERO_DUPLICADO"},
                    },
                )
            tercero = json_safe(crear(usuario_id, db, valores))
    except IntegrityError:
        return JSONResponse(
            status_code=409,
            content={
                "tipo": "error",
                "mensaje": "Ya existe un tercero con ese documento.",
                "datos": {"code": "TERCERO_DUPLICADO"},
            },
        )
    tercero["idTercero"] = tercero["id"]
    tercero["numeroDocumento"] = tercero["numero_documento"]
    tercero["tipoDocumento"] = tercero["tipo_documento"]
    tercero["digitoVerificacion"] = tercero["digito_verificacion"]
    return {"tipo": "ok", "datos": tercero}


@router.put("/{tercero_id}", summary="Actualizar tercero propio")
def actualizar_tercero(tercero_id: int, datos: TerceroCrear, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    valores = datos.model_dump()
    try:
        with conexion() as db:
            if existe_documento(
                usuario_id,
                db,
                valores["tipo_documento"],
                valores["numero_documento"],
                excepto_id=tercero_id,
            ):
                return JSONResponse(
                    status_code=409,
                    content={
                        "tipo": "error",
                        "mensaje": "Ya existe otro tercero con ese documento.",
                        "datos": {"code": "TERCERO_DUPLICADO"},
                    },
                )
            tercero = actualizar(usuario_id, db, tercero_id, valores)
    except IntegrityError:
        return JSONResponse(
            status_code=409,
            content={"tipo": "error", "mensaje": "Ya existe otro tercero con ese documento."},
        )
    if tercero is None:
        return JSONResponse(
            status_code=404,
            content={"tipo": "error", "mensaje": "No se encontró un tercero activo con ese identificador."},
        )
    tercero = json_safe(tercero)
    tercero["idTercero"] = tercero["id"]
    tercero["numeroDocumento"] = tercero["numero_documento"]
    tercero["tipoDocumento"] = tercero["tipo_documento"]
    tercero["digitoVerificacion"] = tercero["digito_verificacion"]
    return {"tipo": "ok", "datos": tercero}


@router.delete("/{tercero_id}", summary="Desactivar tercero propio")
def eliminar_tercero(tercero_id: int, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        eliminado = desactivar(usuario_id, db, tercero_id)
    if not eliminado:
        return JSONResponse(
            status_code=404,
            content={"tipo": "error", "mensaje": "No se encontró un tercero activo con ese identificador."},
        )
    return {"tipo": "ok", "mensaje": "Tercero desactivado correctamente."}
