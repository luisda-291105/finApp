from typing import Any

from fastapi import APIRouter, Request, Security
from fastapi.responses import JSONResponse

from app.modules.catalogos.repository import (
    crear_medio_pago,
    crear_tipo_bolsillo,
    existe_codigo,
    existe_codigo_tipo_bolsillo,
    existe_nombre,
    existe_nombre_tipo_bolsillo,
    generar_codigo,
    listar_medios_pago,
    listar_tipos_bolsillo,
)
from app.modules.catalogos.schemas import MedioPagoCrear, TipoBolsilloCrear
from app.modules.usuarios.repository import conexion
from app.shared.http import usuario_actual
from app.shared.openapi import cookie_scheme

router = APIRouter(
    prefix="/catalogo",
    tags=["catalogos"],
    dependencies=[Security(cookie_scheme)],
)


@router.get("/medio-pago", summary="Listar medios de pago del catálogo")
def listar_medios(request: Request) -> Any:
    usuario_actual(request)
    with conexion() as db:
        datos = listar_medios_pago(db)
    return {"tipo": "ok", "datos": datos}


@router.post(
    "/medio-pago",
    status_code=201,
    summary="Registrar un medio de pago en el catálogo",
)
def registrar_medio(datos: MedioPagoCrear, request: Request) -> Any:
    usuario_actual(request)
    nombre = datos.nombre
    with conexion() as db:
        if existe_nombre(db, nombre):
            return JSONResponse(
                status_code=409,
                content={
                    "tipo": "error",
                    "mensaje": "Ese medio de pago ya está en el catálogo.",
                    "datos": {"code": "MEDIO_PAGO_DUPLICADO"},
                },
            )
        codigo = generar_codigo(nombre)
        sufijo = 2
        while existe_codigo(db, codigo):
            codigo = f"{generar_codigo(nombre)}_{sufijo}"
            sufijo += 1
        medio = crear_medio_pago(db, nombre, codigo)
    return {"tipo": "ok", "datos": medio}


@router.get("/tipo-bolsillo", summary="Listar tipos de bolsillo del catálogo")
def listar_tipos(request: Request) -> Any:
    usuario_actual(request)
    with conexion() as db:
        datos = listar_tipos_bolsillo(db)
    return {"tipo": "ok", "datos": datos}


@router.post("/tipo-bolsillo", status_code=201, summary="Registrar un tipo de bolsillo")
def registrar_tipo(datos: TipoBolsilloCrear, request: Request) -> Any:
    usuario_actual(request)
    nombre = datos.nombre
    with conexion() as db:
        if existe_nombre_tipo_bolsillo(db, nombre):
            return JSONResponse(
                status_code=409,
                content={
                    "tipo": "error",
                    "mensaje": "Ese tipo de bolsillo ya está en el catálogo.",
                    "datos": {"code": "TIPO_BOLSILLO_DUPLICADO"},
                },
            )
        codigo_base = generar_codigo(nombre)
        codigo = codigo_base
        sufijo = 2
        while existe_codigo_tipo_bolsillo(db, codigo):
            codigo = f"{codigo_base}_{sufijo}"
            sufijo += 1
        tipo = crear_tipo_bolsillo(db, nombre, codigo)
    return {"tipo": "ok", "datos": tipo}
