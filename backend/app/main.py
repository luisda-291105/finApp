import time
from typing import Any, Literal, cast

import jwt
from fastapi import FastAPI, HTTPException, Request, Security
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.modules.auth.errors import CodigoError
from app.modules.auth.service import (
    esta_bloqueado,
    limpiar_intentos,
    revocados,
    sumar_intento,
)
from app.modules.auth.tokens import emitir, renovar, validar
from app.modules.boveda.router import router as boveda_router
from app.modules.catalogos.router import router as catalogos_router
from app.modules.contabilidad.controlador import router as contabilidad_router
from app.modules.contactos.router import router as contactos_router
from app.modules.instruments.router import router as instruments_router
from app.modules.terceros.router import router as terceros_router
from app.modules.usuarios.api import buscar_por_identificador, hay_usuarios
from app.modules.usuarios.passwords import verificar
from app.modules.usuarios.repository import (
    buscar_por_id,
    conexion,
)
from app.modules.usuarios.schemas import LoginSchema, RegistroSchema
from app.modules.usuarios.service import UsuarioDominioError, registrar
from app.shared.cabeceras import SecurityHeadersMiddleware
from app.shared.config import get_settings, iniciar_servidor
from app.shared.esquema import inicializar_esquema
from app.shared.openapi import (
    DESCRIPCION_API,
    SWAGGER_UI_PARAMETERS,
    TAGS_OPENAPI,
    ErrorRespuesta,
    HayRegistradosRespuesta,
    HealthRespuesta,
    MensajeRespuesta,
    UsuarioRespuesta,
    cookie_scheme,
)

app = FastAPI(
    title="finApp API",
    version="0.1.0",
    summary="Backend FastAPI para autenticacion, contactos y boveda de credenciales de finApp.",
    description=DESCRIPCION_API,
    openapi_tags=TAGS_OPENAPI,
    swagger_ui_parameters=SWAGGER_UI_PARAMETERS,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)
app.add_middleware(SecurityHeadersMiddleware)
settings = get_settings()
origenes = [x.strip() for x in settings.allowed_origins.split(",") if x.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origenes,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(catalogos_router)
app.include_router(contactos_router)
app.include_router(boveda_router)
app.include_router(contabilidad_router)
app.include_router(instruments_router)
app.include_router(terceros_router)


@app.on_event("startup")
def crear_tablas_faltantes() -> None:
    inicializar_esquema()


def respuesta(
    codigo: CodigoError,
    mensaje: str,
    status: int,
    **datos: Any,
) -> JSONResponse:
    payload = {
        "tipo": "error",
        "mensaje": mensaje,
        "datos": {"code": codigo.value, **datos},
    }
    return JSONResponse(status_code=status, content=payload)


@app.exception_handler(RequestValidationError)
async def validation_handler(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    campos = []
    for error in exc.errors():
        ubicacion = error["loc"]
        campo = str(ubicacion[-1]) if ubicacion else "body"
        campos.append({"campo": campo, "mensaje": error["msg"]})
    return respuesta(
        CodigoError.VALIDATION_ERROR,
        "Datos invalidos.",
        422,
        campos=campos,
    )


def set_cookie(response: JSONResponse, token: str) -> JSONResponse:
    same_site = cast(
        Literal["lax", "strict", "none"],
        settings.cookie_samesite.lower(),
    )
    response.set_cookie(
        "FINAPP_AUTH",
        token,
        max_age=28800,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=same_site,
        path="/",
    )
    return response


def limpiar_cookie(response: JSONResponse) -> JSONResponse:
    same_site = cast(
        Literal["lax", "strict", "none"],
        settings.cookie_samesite.lower(),
    )
    response.delete_cookie(
        "FINAPP_AUTH",
        httponly=True,
        secure=settings.cookie_secure,
        samesite=same_site,
        path="/",
    )
    return response


def claims_sesion(request: Request) -> dict[str, Any]:
    token = request.cookies.get("FINAPP_AUTH")
    if not token:
        raise HTTPException(status_code=401)
    try:
        claims = validar(token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401) from None
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401) from None
    jti = claims.get("jti")
    if isinstance(jti, str) and jti in revocados:
        raise HTTPException(status_code=401)
    actividad = int(claims.get("actividad", 0))
    if actividad and time.time() * 1000 - actividad > 30 * 60 * 1000:
        raise HTTPException(status_code=401)
    expira_en = int(claims.get("expiraEn", 0))
    if expira_en and expira_en <= time.time() * 1000:
        raise HTTPException(status_code=401)
    return claims


@app.get(
    "/health",
    tags=["salud"],
    summary="Verificar estado de la API",
    description="Comprueba que el servicio FastAPI esta en ejecucion.",
    response_model=HealthRespuesta,
)
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get(
    "/usuario/hay-registrados",
    tags=["autenticacion"],
    summary="Consultar si existen usuarios registrados",
    description="Indica si ya existe al menos un usuario registrado en la base de datos.",
    response_model=HayRegistradosRespuesta,
)
def hay_registrados() -> dict[str, Any]:
    with conexion() as db:
        return {
            "tipo": "ok",
            "mensaje": "Estado de registros",
            "datos": {"hayUsuarios": hay_usuarios(db)},
        }


@app.post(
    "/usuario",
    tags=["autenticacion"],
    status_code=201,
    summary="Registrar un nuevo usuario",
    description="Crea una cuenta de usuario y establece la cookie HttpOnly `FINAPP_AUTH`.",
    responses={
        201: {
            "model": UsuarioRespuesta,
            "description": "Usuario creado y sesion iniciada en cookie FINAPP_AUTH.",
        },
        409: {
            "model": ErrorRespuesta,
            "description": "Identificacion, nombre, correo o telefono duplicado.",
        },
        422: {
            "model": ErrorRespuesta,
            "description": "Error de validacion en los datos enviados.",
        },
    },
)
def registrar_usuario(datos: RegistroSchema) -> JSONResponse:
    try:
        with conexion() as db:
            creado = registrar(db, datos)
    except UsuarioDominioError as error:
        return JSONResponse(
            status_code=409,
            content={
                "tipo": "error",
                "mensaje": "El valor ya esta registrado.",
                "datos": {"code": error.codigo, "campo": error.campo},
            },
        )
    usuario = {
        "idUsuario": creado["id_usuario"],
        "identificacion": creado["identificacion"],
        "nombre": creado["nombre"],
        "correo": creado["correo"],
        "telefono": creado["telefono"],
    }
    token = emitir(usuario["idUsuario"])
    response = JSONResponse(
        status_code=201,
        content={"tipo": "ok", "mensaje": "Usuario creado.", "datos": usuario},
    )
    return set_cookie(response, token)


@app.post(
    "/usuario/login",
    tags=["autenticacion"],
    summary="Iniciar sesion",
    description=(
        "Autentica por nombre, identificacion, correo o telefono y emite la cookie `FINAPP_AUTH`."
    ),
    responses={
        200: {
            "model": UsuarioRespuesta,
            "description": "Inicio de sesion exitoso; emite cookie FINAPP_AUTH.",
        },
        401: {"model": ErrorRespuesta, "description": "Credenciales invalidas."},
        422: {"model": ErrorRespuesta, "description": "Error de validacion."},
        429: {"model": ErrorRespuesta, "description": "Demasiados intentos fallidos."},
    },
)
def login(datos: LoginSchema, request: Request) -> JSONResponse:
    cliente_ip = request.client.host if request.client else "unknown"
    clave = f"{datos.identificador.strip().lower()}:{cliente_ip}"
    bloqueado, restante = esta_bloqueado(clave)
    if bloqueado:
        response = respuesta(
            CodigoError.AUTH_RATE_LIMITED,
            "Demasiados intentos.",
            429,
        )
        response.headers["Retry-After"] = str(restante)
        return response

    dummy = "$2b$12$" + "x" * 53
    with conexion() as db:
        filas = buscar_por_identificador(db, datos.identificador.strip())

    valido = False
    usuario = None
    if len(filas) == 1:
        almacenado = filas[0]["contrasena"]
        valido = verificar(datos.contrasena, almacenado)
        usuario = filas[0]
    elif not filas:
        verificar(datos.contrasena, dummy)

    if not valido or usuario is None:
        sumar_intento(clave)
        return respuesta(
            CodigoError.AUTH_INVALID_CREDENTIALS,
            "Credenciales invalidas.",
            401,
        )

    limpiar_intentos(clave)
    token = emitir(usuario["id_usuario"])
    publico = {
        "idUsuario": usuario["id_usuario"],
        "identificacion": usuario["identificacion"],
        "nombre": usuario["nombre"],
        "correo": usuario["correo"],
        "telefono": usuario["telefono"],
    }
    response = JSONResponse(
        content={"tipo": "ok", "mensaje": "Inicio de sesion exitoso.", "datos": publico}
    )
    return set_cookie(response, token)


@app.get(
    "/usuario/activo",
    tags=["autenticacion"],
    dependencies=[Security(cookie_scheme)],
    summary="Obtener usuario de la sesion activa",
    description="Valida la cookie `FINAPP_AUTH`, devuelve los datos publicos y renueva el token.",
    responses={
        200: {"model": UsuarioRespuesta, "description": "Sesion activa y renovada."},
        401: {"model": ErrorRespuesta, "description": "Sesion expirada o ausente."},
    },
)
def usuario_activo(request: Request) -> JSONResponse:
    try:
        claims = claims_sesion(request)
    except HTTPException:
        return limpiar_cookie(
            respuesta(
                CodigoError.AUTH_SESSION_EXPIRED,
                "Sesion expirada.",
                401,
            )
        )
    with conexion() as db:
        usuario = buscar_por_id(db, claims["sub"])
    if usuario is None:
        return limpiar_cookie(
            respuesta(
                CodigoError.AUTH_SESSION_EXPIRED,
                "Sesion expirada.",
                401,
            )
        )
    publico = {
        "idUsuario": usuario["id_usuario"],
        "identificacion": usuario["identificacion"],
        "nombre": usuario["nombre"],
        "correo": usuario["correo"],
        "telefono": usuario["telefono"],
    }
    response = JSONResponse(content={"tipo": "ok", "mensaje": "Sesion activa.", "datos": publico})
    token = renovar(request.cookies["FINAPP_AUTH"])
    return set_cookie(response, token)


@app.post(
    "/usuario/refresh",
    tags=["autenticacion"],
    dependencies=[Security(cookie_scheme)],
    summary="Renovar cookie de sesion",
    description="Emite un nuevo JWT en la cookie `FINAPP_AUTH` si la sesion actual es valida.",
    responses={
        200: {"model": MensajeRespuesta, "description": "Sesion renovada."},
        401: {"model": ErrorRespuesta, "description": "Sesion expirada o ausente."},
    },
)
def refresh(request: Request) -> JSONResponse:
    try:
        claims = claims_sesion(request)
        token = renovar(request.cookies["FINAPP_AUTH"])
        with conexion() as db:
            usuario = buscar_por_id(db, claims["sub"])
        if usuario is None:
            raise jwt.InvalidTokenError()
    except HTTPException, jwt.InvalidTokenError:
        return limpiar_cookie(
            respuesta(
                CodigoError.AUTH_SESSION_EXPIRED,
                "Sesion expirada.",
                401,
            )
        )
    response = JSONResponse(content={"tipo": "ok", "mensaje": "Sesion renovada.", "datos": {}})
    return set_cookie(response, token)


@app.post(
    "/usuario/logout",
    tags=["autenticacion"],
    summary="Cerrar sesion",
    description="Revoca el token JWT actual (si existe) y elimina la cookie `FINAPP_AUTH`.",
    responses={200: {"model": MensajeRespuesta, "description": "Sesion cerrada."}},
)
def logout(request: Request) -> JSONResponse:
    token = request.cookies.get("FINAPP_AUTH")
    if token:
        try:
            claims = validar(token)
            jti = claims.get("jti")
            if isinstance(jti, str):
                revocados.add(jti)
        except jwt.InvalidTokenError:
            pass
    return limpiar_cookie(
        JSONResponse(content={"tipo": "ok", "mensaje": "Sesion cerrada.", "datos": {}})
    )


if __name__ == "__main__":
    iniciar_servidor()
