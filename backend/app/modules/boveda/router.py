import io
from typing import Any

from fastapi import APIRouter, File, Request, UploadFile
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
    obtener,
)
from app.modules.boveda.schemas import (
    CredencialActualizar,
    CredencialCrear,
)
from app.modules.boveda.service import clasificar, coincidencias
from app.modules.usuarios.repository import conexion
from app.shared.criptografia import cifrar, descifrar
from app.shared.http import json_safe, usuario_actual

router = APIRouter(prefix="/credencial", tags=["credenciales"])
ARCHIVO_IMPORTACION = File(...)
ARCHIVO_IMAGEN = File(...)


def publico(fila: dict[str, Any]) -> Any:
    datos = {
        key: fila.get(key)
        for key in (
            "id_credencial",
            "titulo",
            "nombre",
            "dominio",
            "ip",
            "recurso",
            "usuario_acceso",
            "descripcion",
            "imagen_url",
            "falta_titulo",
            "falta_contrasena",
            "fecha_creacion",
            "fecha_actualizacion",
        )
    }
    datos["imagen"] = fila.get("imagen_url")
    datos["idCredencial"] = fila.get("id_credencial")
    return json_safe(datos)


@router.get("/faltantes")
def faltantes(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": [publico(row) for row in listar(usuario_id, db, True)]}


@router.get("/resumen")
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


@router.get("/buscar")
def buscar_credencial(request: Request, termino: str = "", limit: int = 50) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {
            "tipo": "ok",
            "datos": [publico(row) for row in buscar(usuario_id, db, termino, limit)],
        }


@router.get("/id/{id_credencial}")
def detalle(id_credencial: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, id_credencial)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
        return {"tipo": "ok", "datos": publico(fila)}


@router.get("")
def listar_credenciales(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": [publico(row) for row in listar(usuario_id, db)]}


@router.post("")
def crear_credencial(datos: CredencialCrear, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    fila_datos = datos.model_dump()
    contrasena = fila_datos.pop("contrasena", None)
    contrasena_presente = bool(contrasena)
    secreto = cifrar(contrasena) if contrasena_presente else cifrar("")
    with conexion() as db:
        duplicados = coincidencias(usuario_id, db, fila_datos)
        if len(duplicados) >= 2:
            return JSONResponse(
                status_code=409,
                content={
                    "tipo": "error",
                    "datos": {"ids": [row["id_credencial"] for row in duplicados]},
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
                content={"tipo": "error", "datos": {"code": "CREDENCIAL_DUPLICADA"}},
            )
    return JSONResponse(status_code=201, content={"tipo": "ok", "datos": publico(fila)})


@router.put("/id/{id_credencial}")
def actualizar_credencial(id_credencial: str, datos: CredencialActualizar, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    fila_datos = datos.model_dump(exclude_unset=True)
    nueva_contrasena = fila_datos.pop("contrasena", None)
    secreto = cifrar(nueva_contrasena) if nueva_contrasena else None
    with conexion() as db:
        fila = actualizar(usuario_id, db, id_credencial, fila_datos, secreto)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
        return {"tipo": "ok", "datos": publico(fila)}


@router.delete("/id/{id_credencial}")
def eliminar_credencial(id_credencial: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        if not eliminar(usuario_id, db, id_credencial):
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
    return {"tipo": "ok", "mensaje": "Credencial eliminada."}


@router.get("/{id_credencial}/contrasena")
def revelar(id_credencial: str, request: Request) -> Response:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, id_credencial)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
        try:
            contrasena = descifrar(str(fila["secreto_cifrado"]))
        except Exception:
            return JSONResponse(
                status_code=500, content={"tipo": "error", "mensaje": "Secreto no recuperable."}
            )
    return JSONResponse(
        content={"tipo": "ok", "datos": {"id_credencial": id_credencial, "contrasena": contrasena}},
        headers={"Cache-Control": "no-store", "Pragma": "no-cache", "Expires": "0"},
    )


@router.post("/importar/previsualizar")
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


@router.post("/importar/confirmar")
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
                    creada = crear(usuario_id, db, fila_datos, cifrar(contrasena))
                    creados.append(creada["id_credencial"])
                elif accion["accion"] == "ambiguo":
                    omitidos.extend(accion["ids"])
        finally:
            db.execute(text("SELECT RELEASE_LOCK(:clave)"), {"clave": f"boveda:{usuario_id}"})
    return {"tipo": "ok", "datos": {"creados": creados, "omitidos": omitidos}}


@router.get("/duplicados")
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


@router.post("/fusionar")
def fusionar_credencial(datos: FusionarCredencial, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, datos.destino_id)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
        return {"tipo": "ok", "datos": {"fusionado": True, "id": datos.destino_id}}
