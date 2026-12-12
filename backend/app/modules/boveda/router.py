import io
from typing import Any

from fastapi import APIRouter, File, Request, Security, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.modules.boveda.repository import (
    actualizar,
    buscar,
    crear,
    eliminar,
    listar,
    listar_historial,
    obtener,
)
from app.modules.boveda.schemas import (
    CredencialActualizar,
    CredencialCrear,
)
from app.modules.boveda.service import clasificar, coincidencias
from app.modules.usuarios.repository import conexion
from app.shared.criptografia import descifrar
from app.shared.http import json_safe, usuario_actual
from app.shared.openapi import ErrorRespuesta, ResumenRespuesta, cookie_scheme

router = APIRouter(
    prefix="/credencial",
    tags=["credenciales"],
    dependencies=[Security(cookie_scheme)],
    responses={401: {"model": ErrorRespuesta, "description": "Sesion expirada o ausente."}},
)
ARCHIVO_IMPORTACION = File(...)


def publico(fila: dict[str, Any]) -> Any:
    datos = {
        key: fila.get(key)
        for key in (
            "id_credencial",
            "titulo",
            "nombre",
            "dominio",
            "recurso",
            "usuario_acceso",
            "usuario",
            "descripcion",
            "imagen_url",
            "falta_titulo",
            "falta_contrasena",
            "fecha_creacion",
            "fecha_actualizacion",
        )
    }
    datos["imagen"] = fila.get("imagen_url")
    datos["usuario"] = fila.get("usuario_acceso")
    datos["idCredencial"] = fila.get("id_credencial")
    return json_safe(datos)


@router.get(
    "/faltantes",
    summary="Listar credenciales incompletas",
    description="Devuelve credenciales a las que les falta titulo o contrasena.",
)
def faltantes(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": [publico(row) for row in listar(usuario_id, db, True)]}


@router.get(
    "/resumen",
    summary="Resumen de credenciales",
    description="Cuenta el total de credenciales, las incompletas y las completas.",
    response_model=ResumenRespuesta,
)
def resumen(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        filas = listar(usuario_id, db)
        faltantes_count = sum(row["falta_titulo"] or row["falta_contrasena"] for row in filas)
        total = len(filas)
        return {
            "tipo": "ok",
            "datos": {
                "total": total,
                "faltantes": faltantes_count,
                "completos": total - faltantes_count,
            },
        }


@router.get(
    "/buscar",
    summary="Buscar credenciales",
    description="Busca credenciales por titulo, recurso, usuario de acceso o dominio.",
)
def buscar_credencial(request: Request, termino: str = "", limit: int = 50) -> Any:
    usuario_id = usuario_actual(request)
    if not termino.strip():
        return {"tipo": "ok", "datos": []}
    if len(termino.strip()) > 100:
        return JSONResponse(
            status_code=422,
            content={"tipo": "error", "mensaje": "El término admite hasta 100 caracteres."},
        )
    with conexion() as db:
        return {
            "tipo": "ok",
            "datos": [publico(row) for row in buscar(usuario_id, db, termino, limit)],
        }


@router.get(
    "/id/{id_credencial}",
    summary="Obtener detalle de credencial",
    description="Devuelve los metadatos de una credencial sin exponer su contrasena.",
    responses={404: {"model": ErrorRespuesta, "description": "Credencial no encontrada."}},
)
def detalle(id_credencial: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, id_credencial)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
        return {"tipo": "ok", "datos": publico(fila)}


@router.get(
    "",
    summary="Listar credenciales",
    description="Lista todas las credenciales del usuario autenticado (sin secretos).",
)
def listar_credenciales(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": [publico(row) for row in listar(usuario_id, db)]}


@router.post(
    "",
    status_code=201,
    summary="Crear credencial",
    description="Registra una nueva credencial en la boveda validando duplicados.",
    responses={
        201: {"description": "Credencial creada."},
        409: {"model": ErrorRespuesta, "description": "Credencial duplicada."},
    },
)
def crear_credencial(datos: CredencialCrear, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    fila_datos = datos.model_dump()
    contrasena = fila_datos.pop("contrasena", None)
    contrasena_presente = bool(contrasena)
    secreto = contrasena or ""
    with conexion() as db:
        duplicados = coincidencias(usuario_id, db, fila_datos)
        if len(duplicados) >= 2:
            return JSONResponse(
                status_code=409,
                content={
                    "tipo": "error",
                    "datos": {
                        "codigo": "DUPLICADO_EXACTO",
                        "mensaje": "Ya existe una credencial con este recurso y usuario.",
                        "duplicados": [publico(row) for row in duplicados],
                    },
                },
            )
        try:
            fila = crear(
                usuario_id,
                db,
                fila_datos,
                secreto,
                contrasena_presente,
            )
        except IntegrityError:
            return JSONResponse(
                status_code=409,
                content={
                    "tipo": "error",
                    "datos": {
                        "codigo": "DUPLICADO_EXACTO",
                        "mensaje": "Ya existe una credencial con este recurso y usuario.",
                        "duplicados": [publico(row) for row in duplicados],
                    },
                },
            )
    return JSONResponse(status_code=201, content={"tipo": "ok", "datos": publico(fila)})


@router.put(
    "/id/{id_credencial}",
    summary="Actualizar credencial",
    description="Actualiza campos de una credencial y registra cambios en el historial.",
    responses={404: {"model": ErrorRespuesta, "description": "Credencial no encontrada."}},
)
def actualizar_credencial(id_credencial: str, datos: CredencialActualizar, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    fila_datos = datos.model_dump(exclude_unset=True)
    nueva_contrasena = fila_datos.pop("contrasena", None)
    secreto = nueva_contrasena if nueva_contrasena is not None else None
    with conexion() as db:
        fila = actualizar(usuario_id, db, id_credencial, fila_datos, secreto)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
        return {"tipo": "ok", "datos": publico(fila)}


@router.delete(
    "/id/{id_credencial}",
    summary="Eliminar credencial",
    description="Elimina permanentemente una credencial de la boveda.",
    responses={404: {"model": ErrorRespuesta, "description": "Credencial no encontrada."}},
)
def eliminar_credencial(id_credencial: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        if not eliminar(usuario_id, db, id_credencial):
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
    return {"tipo": "ok", "mensaje": "Credencial eliminada."}


@router.get(
    "/{id_credencial}/contrasena",
    summary="Revelar contrasena de credencial",
    description="Devuelve la contrasena de la credencial con cabeceras `Cache-Control: no-store`.",
    responses={
        404: {"model": ErrorRespuesta, "description": "Credencial no encontrada."},
        500: {"model": ErrorRespuesta, "description": "Secreto no recuperable."},
    },
)
def revelar(id_credencial: str, request: Request) -> Response:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, id_credencial)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
        try:
            almacenada = str(fila["secreto_cifrado"] or "")
            if almacenada.startswith("gcm$"):
                contrasena = descifrar(almacenada)
                db.execute(
                    text(
                        "UPDATE credencial SET secreto_cifrado=:secreto "
                        "WHERE id_credencial=:id AND id_usuario=:usuario_id"
                    ),
                    {
                        "secreto": contrasena,
                        "id": id_credencial,
                        "usuario_id": usuario_id,
                    },
                )
            else:
                contrasena = almacenada
        except Exception:
            return JSONResponse(
                status_code=500, content={"tipo": "error", "mensaje": "Secreto no recuperable."}
            )
    return JSONResponse(
        content={"tipo": "ok", "datos": {"id_credencial": id_credencial, "contrasena": contrasena}},
        headers={"Cache-Control": "no-store", "Pragma": "no-cache", "Expires": "0"},
    )


@router.get(
    "/{id_credencial}/historial",
    summary="Historial de contrasenas",
    description="Lista versiones anteriores de usuario y contrasena de la credencial.",
    responses={404: {"model": ErrorRespuesta, "description": "Credencial no encontrada."}},
)
@router.get(
    "/id/{id_credencial}/historial",
    summary="Historial de contrasenas (ruta alternativa)",
    responses={404: {"model": ErrorRespuesta, "description": "Credencial no encontrada."}},
)
def historial_contrasenas(id_credencial: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, id_credencial)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
        historial = listar_historial(usuario_id, db, id_credencial)
        almacenada = str(fila.get("secreto_cifrado") or "")
        contrasena = (
            descifrar(almacenada) if almacenada.startswith("gcm$") else almacenada
        )
        # Datos creados por la versión anterior guardaban también la contraseña vigente.
        # Se oculta solo la entrada más reciente si coincide con el valor actual.
        usuario_acceso = str(fila.get("usuario_acceso") or "")
        if (
            historial
            and historial[0].get("usuario_acceso") == usuario_acceso
            and historial[0].get("contrasena") == contrasena
        ):
            historial = historial[1:]
    return JSONResponse(
        content={"tipo": "ok", "datos": json_safe(historial)},
        headers={"Cache-Control": "no-store", "Pragma": "no-cache", "Expires": "0"},
    )


@router.post(
    "/importar/previsualizar",
    summary="Previsualizar importacion de credenciales",
    description="Procesa un archivo CSV o XLSX (max. 2 MB) y previsualiza las filas a importar.",
    responses={422: {"model": ErrorRespuesta, "description": "Formato o tamano invalido."}},
)
async def importar_preview(
    request: Request,
    archivo: UploadFile = ARCHIVO_IMPORTACION,
) -> Any:
    usuario_actual(request)
    contenido = await archivo.read(2 * 1024 * 1024 + 1)
    if len(contenido) > 2 * 1024 * 1024:
        return JSONResponse(
            status_code=422, content={"tipo": "error", "mensaje": "Archivo supera 2 MB."}
        )
    nombre = archivo.filename or ""
    extension = nombre.lower().rsplit(".", 1)[-1] if "." in nombre else ""
    if extension not in ("csv", "xlsx"):
        return JSONResponse(
            status_code=422, content={"tipo": "error", "mensaje": "Solo CSV o XLSX."}
        )
    resultado: list[dict[str, Any]] = []
    if extension == "csv":
        import csv

        try:
            texto = contenido.decode("utf-8-sig")
        except UnicodeDecodeError:
            texto = contenido.decode("latin-1")
        separador = ";" if contenido.count(b";") > contenido.count(b",") else ","
        lector = csv.DictReader(io.StringIO(texto), delimiter=separador)
        for row in lector:
            resultado.append({"datos": row, "accion": "crear"})
    else:
        import openpyxl

        libro = openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
        if len(libro.sheetnames) > 10:
            return JSONResponse(
                status_code=422, content={"tipo": "error", "mensaje": "Demasiadas hojas."}
            )
        hoja = libro.active
        if hoja is None:
            return {"tipo": "ok", "datos": []}
        filas = list(hoja.iter_rows(values_only=True, max_row=1001))
        headers = [str(v).strip().lower() if v is not None else "" for v in filas[0]]
        for fila in filas[1:]:
            resultado.append(
                {
                    "datos": {
                        h: fila[i] if i < len(fila) else None for i, h in enumerate(headers) if h
                    },
                    "accion": "crear",
                }
            )
    return {"tipo": "ok", "datos": resultado[:1000]}


class ImportarConfirmarBoveda(BaseModel):
    model_config = ConfigDict(extra="forbid")
    filas: list[CredencialCrear] = Field(min_length=1, max_length=1000)


@router.post(
    "/importar/confirmar",
    summary="Confirmar importacion de credenciales",
    description="Crea en lote las credenciales validadas tras la previsualizacion.",
)
def importar_confirmar(datos: ImportarConfirmarBoveda, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    creados: list[str] = []
    omitidos: list[str] = []
    with conexion() as db:
        db.execute(text("SELECT GET_LOCK(:clave, 10)"), {"clave": f"boveda:{usuario_id}"})
        try:
            for fila in datos.filas:
                fila_datos = fila.model_dump()
                contrasena = fila_datos.pop("contrasena")
                accion = clasificar(usuario_id, db, fila_datos)
                if accion["accion"] == "crear":
                    creada = crear(
                        usuario_id, db, fila_datos, contrasena, bool(contrasena)
                    )
                    creados.append(creada["id_credencial"])
                elif accion["accion"] == "ambiguo":
                    omitidos.extend(accion["ids"])
        finally:
            db.execute(text("SELECT RELEASE_LOCK(:clave)"), {"clave": f"boveda:{usuario_id}"})
    return {"tipo": "ok", "datos": {"creados": creados, "omitidos": omitidos}}


@router.get(
    "/duplicados",
    summary="Detectar credenciales duplicadas",
    description="Agrupa credenciales con el mismo recurso y usuario de acceso.",
)
def duplicados(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        filas = (
            db.execute(
                text(
                    "SELECT recurso, usuario_acceso, COUNT(*) AS cantidad "
                    "FROM credencial WHERE id_usuario = :usuario_id "
                    "GROUP BY recurso, usuario_acceso HAVING COUNT(*) > 1 "
                    "ORDER BY recurso, usuario_acceso"
                ),
                {"usuario_id": usuario_id},
            )
            .mappings()
            .all()
        )
        return {"tipo": "ok", "datos": [dict(row) for row in filas]}


class FusionarCredencial(BaseModel):
    model_config = ConfigDict(extra="forbid")
    destino_id: str = Field(min_length=1, max_length=36)
    confirmar: bool = False


@router.post(
    "/fusionar",
    summary="Fusionar credencial",
    description="Valida la existencia de la credencial destino y confirma la fusion.",
    responses={404: {"model": ErrorRespuesta, "description": "Credencial no encontrada."}},
)
def fusionar_credencial(datos: FusionarCredencial, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, datos.destino_id)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
        return {"tipo": "ok", "datos": {"fusionado": True, "id": datos.destino_id}}
