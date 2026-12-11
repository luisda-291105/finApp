import hashlib
import io
import uuid
from typing import Any

from fastapi import APIRouter, File, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.modules.contactos.repository import (
    actualizar,
    buscar,
    crear,
    eliminar,
    listar,
    obtener,
    resumen,
)
from app.modules.contactos.schemas import (
    ContactoActualizar,
    ContactoCrear,
    EtiquetaActualizar,
    EtiquetaCrear,
    FusionarContacto,
    RelacionCrear,
)
from app.modules.contactos.service import (
    clasificar,
    fusionar,
    importar_previsualizar,
)
from app.modules.usuarios.repository import conexion
from app.shared.http import json_safe, usuario_actual

router = APIRouter(prefix="/contacto", tags=["contactos"])


@router.get("/faltantes")
def faltantes(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": listar(usuario_id, db, faltantes=True)}


@router.get("/resumen")
def resumen_contactos(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": resumen(usuario_id, db)}


@router.get("/nombre/{nombre}")
def por_nombre(nombre: str, request: Request, limit: int = 50) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": buscar(usuario_id, db, nombre, limit)}


@router.get("/nota/{nota}")
def por_nota(nota: str, request: Request, limit: int = 50) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        filas = buscar(usuario_id, db, nota, limit)
        return {
            "tipo": "ok",
            "datos": [row for row in filas if nota.lower() in str(row.get("nota") or "").lower()],
        }


@router.get("/telefono/{telefono}")
def por_telefono(telefono: str, request: Request, limit: int = 50) -> Any:
    usuario_id = usuario_actual(request)
    norm = "".join(ch for ch in telefono if ch.isdigit())
    with conexion() as db:
        filas = (
            db.execute(
                text(
                    "SELECT * FROM contacto WHERE id_usuario = :usuario_id "
                    "AND telefono_norm LIKE :telefono ORDER BY nombre, id_contacto LIMIT :limit"
                ),
                {
                    "usuario_id": usuario_id,
                    "telefono": f"%{norm}%",
                    "limit": min(max(limit, 1), 200),
                },
            )
            .mappings()
            .all()
        )
        return {"tipo": "ok", "datos": [dict(row) for row in filas]}


@router.get("/usuario/{id_usuario}")
def por_usuario(id_usuario: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    if id_usuario != usuario_id:
        return JSONResponse(status_code=404, content={"tipo": "error", "mensaje": "No encontrado."})
    with conexion() as db:
        filas = listar(usuario_id, db)
        datos = []
        for fila in filas:
            dato = json_safe(dict(fila))
            dato["idContacto"] = dato.pop("id_contacto", "")
            dato["notas"] = dato.pop("nota", "")
            datos.append(dato)
        return {"tipo": "ok", "datos": datos}


@router.post("/importar/previsualizar")
async def importar_preview(
    request: Request,
    archivo: UploadFile = File(...),  # noqa: B008
) -> Any:
    usuario_actual(request)
    contenido = await archivo.read(2 * 1024 * 1024 + 1)
    return {"tipo": "ok", "datos": importar_previsualizar(contenido, archivo.filename or "")}


class ImportarConfirmar(BaseModel):
    model_config = ConfigDict(extra="forbid")
    filas: list[ContactoCrear] = Field(min_length=1, max_length=1000)


@router.post("/importar/confirmar")
def importar_confirmar(datos: ImportarConfirmar, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    creados: list[str] = []
    fusionados: list[str] = []
    omitidos: list[str] = []
    errores: list[dict[str, str]] = []
    with conexion() as db:
        db.execute(text("SELECT GET_LOCK(:clave, 10)"), {"clave": f"contactos:{usuario_id}"})
        try:
            for datos_fila in datos.filas:
                fila = datos_fila.model_dump()
                accion = clasificar(usuario_id, db, fila)
                if accion["accion"] == "fusionar":
                    fusionar(usuario_id, db, accion["id"], fila)
                    fusionados.append(accion["id"])
                elif accion["accion"] == "crear":
                    creado = crear(usuario_id, db, fila)
                    if creado:
                        creados.append(creado["id_contacto"])
                elif accion["accion"] == "ambiguo":
                    omitidos.extend(accion["ids"])
                else:
                    omitidos.extend([accion["id"]])
        finally:
            db.execute(text("SELECT RELEASE_LOCK(:clave)"), {"clave": f"contactos:{usuario_id}"})
    return {
        "tipo": "ok",
        "datos": {
            "creados": creados,
            "fusionados": fusionados,
            "omitidos": omitidos,
            "errores": errores,
        },
    }


@router.get("/duplicados")
def duplicados(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        filas = (
            db.execute(
                text(
                    """
                SELECT telefono_norm, COUNT(*) AS cantidad
                FROM contacto
                WHERE id_usuario = :usuario_id AND telefono_norm IS NOT NULL
                GROUP BY telefono_norm HAVING COUNT(*) > 1
                ORDER BY telefono_norm
                """
                ),
                {"usuario_id": usuario_id},
            )
            .mappings()
            .all()
        )
        return {"tipo": "ok", "datos": [dict(row) for row in filas]}


@router.post("/fusionar")
def fusionar_contacto(datos: FusionarContacto, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    existente = None
    with conexion() as db:
        existente = obtener(usuario_id, db, datos.destino_id)
        if existente is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
        resultado = fusionar(usuario_id, db, datos.destino_id, existente)
    return {"tipo": "ok", "datos": resultado}


@router.get("/id/{id_contacto}")
def detalle(id_contacto: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, id_contacto)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
        return {"tipo": "ok", "datos": fila}


@router.get("/")
def listar_contactos(request: Request, faltantes: bool = False) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        filas = listar(usuario_id, db, faltantes)
        datos = []
        for fila in filas:
            dato = json_safe(dict(fila))
            dato["idContacto"] = dato.pop("id_contacto", "")
            dato["notas"] = dato.pop("nota", "")
            datos.append(dato)
        return {"tipo": "ok", "datos": datos}


@router.get("")
def listar_sin_slash(request: Request, faltantes: bool = False) -> Any:
    return listar_contactos(request, faltantes)


@router.post("")
def crear_contacto(datos: ContactoCrear, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    coincidencias = []
    with conexion() as db:
        coincidencias = __import__(
            "app.modules.contactos.service", fromlist=["coincidencias"]
        ).coincidencias(usuario_id, db, datos.model_dump())
        if coincidencias:
            return JSONResponse(
                status_code=409,
                content={
                    "tipo": "error",
                    "datos": {
                        "code": "CONTACTO_DUPLICADO",
                        "coincidencias": [r["id_contacto"] for r in coincidencias],
                    },
                },
            )
        try:
            fila = crear(usuario_id, db, datos.model_dump())
        except IntegrityError:
            return JSONResponse(
                status_code=409,
                content={"tipo": "error", "datos": {"code": "TELEFONO_DUPLICADO"}},
            )
    return JSONResponse(status_code=201, content=json_safe({"tipo": "ok", "datos": fila}))


@router.put("/id/{id_contacto}")
@router.put("/{id_contacto}")
def actualizar_contacto(
    id_contacto: str, datos: ContactoActualizar, request: Request, confirmarFusion: bool = False
) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        if datos.telefono:
            dup = db.execute(
                text(
                    "SELECT id_contacto FROM contacto "
                    "WHERE id_usuario = :usuario_id AND telefono_norm = :telefono "
                    "AND id_contacto <> :id_contacto LIMIT 1"
                ),
                {
                    "usuario_id": usuario_id,
                    "telefono": "".join(ch for ch in datos.telefono if ch.isdigit()),
                    "id_contacto": id_contacto,
                },
            ).first()
            if dup is not None and not confirmarFusion:
                return JSONResponse(
                    status_code=409,
                    content={"tipo": "error", "datos": {"code": "TELEFONO_DUPLICADO"}},
                )
        fila = actualizar(usuario_id, db, id_contacto, datos.model_dump(exclude_unset=True))
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
        if confirmarFusion:
            fusionar(usuario_id, db, fila["id_contacto"], fila)
        return {"tipo": "ok", "datos": fila}


@router.delete("/id/{id_contacto}")
@router.delete("/{id_contacto}")
def eliminar_contacto(id_contacto: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        if not eliminar(usuario_id, db, id_contacto):
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
    return {"tipo": "ok", "mensaje": "Contacto eliminado."}


@router.get("/etiquetas")
def listar_etiquetas(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        filas = (
            db.execute(
                text(
                    "SELECT * FROM etiqueta WHERE id_usuario = :usuario_id "
                    "AND modulo = 'contacto' ORDER BY nombre, id_etiqueta"
                ),
                {"usuario_id": usuario_id},
            )
            .mappings()
            .all()
        )
        return {"tipo": "ok", "datos": [dict(row) for row in filas]}


@router.post("/etiquetas")
def crear_etiqueta(datos: EtiquetaCrear, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    id_etiqueta = str(uuid.uuid4())
    with conexion() as db:
        if (
            db.execute(
                text(
                    "SELECT COUNT(*) FROM etiqueta "
                    "WHERE id_usuario = :usuario_id AND modulo = 'contacto'"
                ),
                {"usuario_id": usuario_id},
            ).scalar_one()
            >= 100
        ):
            return JSONResponse(
                status_code=409, content={"tipo": "error", "mensaje": "Limite de etiquetas."}
            )
        try:
            db.execute(
                text(
                    "INSERT INTO etiqueta "
                    "(id_etiqueta,id_usuario,nombre,categoria,modulo) "
                    "VALUES (:id,:usuario,:nombre,:categoria,'contacto')"
                ),
                {
                    "id": id_etiqueta,
                    "usuario": usuario_id,
                    "nombre": datos.nombre,
                    "categoria": datos.categoria,
                },
            )
        except Exception:
            return JSONResponse(
                status_code=409, content={"tipo": "error", "mensaje": "Etiqueta duplicada."}
            )
    return JSONResponse(
        status_code=201, content={"tipo": "ok", "datos": {"id_etiqueta": id_etiqueta}}
    )


@router.patch("/etiquetas/{id_etiqueta}")
def actualizar_etiqueta(id_etiqueta: str, datos: EtiquetaActualizar, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    cambios = datos.model_dump(exclude_unset=True)
    if not cambios:
        return {"tipo": "ok", "datos": {}}
    with conexion() as db:
        result = db.execute(
            text(
                "UPDATE etiqueta SET "
                "nombre = COALESCE(:nombre, nombre), "
                "categoria = COALESCE(:categoria, categoria) "
                "WHERE id_etiqueta = :id_etiqueta AND id_usuario = :usuario_id"
            ),
            {
                "nombre": cambios.get("nombre"),
                "categoria": cambios.get("categoria"),
                "id_etiqueta": id_etiqueta,
                "usuario": usuario_id,
                "usuario_id": usuario_id,
            },
        )
        if result.rowcount != 1:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
    return {"tipo": "ok", "datos": {"id_etiqueta": id_etiqueta}}


@router.delete("/etiquetas/{id_etiqueta}")
def eliminar_etiqueta(id_etiqueta: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        result = db.execute(
            text(
                "DELETE FROM etiqueta WHERE id_etiqueta = :id_etiqueta AND id_usuario = :usuario_id"
            ),
            {"id_etiqueta": id_etiqueta, "usuario_id": usuario_id},
        )
        if result.rowcount != 1:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
    return {"tipo": "ok", "mensaje": "Etiqueta eliminada."}


@router.post("/{id_contacto}/etiquetas")
def asignar_etiqueta(id_contacto: str, datos: EtiquetaCrear, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        if obtener(usuario_id, db, id_contacto) is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
        fila = db.execute(
            text(
                "SELECT id_etiqueta FROM etiqueta "
                "WHERE id_usuario = :usuario_id AND modulo = 'contacto' AND nombre = :nombre"
            ),
            {"usuario_id": usuario_id, "nombre": datos.nombre},
        ).first()
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "Etiqueta no encontrada."}
            )
        db.execute(
            text(
                "INSERT IGNORE INTO contacto_etiqueta (id_contacto, id_etiqueta) "
                "VALUES (:id_contacto, :id_etiqueta)"
            ),
            {"id_contacto": id_contacto, "id_etiqueta": fila[0]},
        )
    return {"tipo": "ok", "datos": {"id_contacto": id_contacto, "id_etiqueta": fila[0]}}


@router.delete("/{id_contacto}/etiquetas")
def quitar_etiqueta(id_contacto: str, id_etiqueta: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        if obtener(usuario_id, db, id_contacto) is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
        db.execute(
            text(
                "DELETE FROM contacto_etiqueta "
                "WHERE id_contacto = :id_contacto AND id_etiqueta = :id_etiqueta"
            ),
            {"id_contacto": id_contacto, "id_etiqueta": id_etiqueta},
        )
    return {"tipo": "ok", "mensaje": "Etiqueta quitada."}


@router.get("/{id_contacto}/relaciones")
def listar_relaciones(id_contacto: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        if obtener(usuario_id, db, id_contacto) is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
        filas = (
            db.execute(
                text(
                    "SELECT * FROM contacto_relacion "
                    "WHERE id_usuario = :usuario_id "
                    "AND (id_origen = :id_contacto OR id_destino = :id_contacto) "
                    "ORDER BY tipo, id_relacion"
                ),
                {"usuario_id": usuario_id, "id_contacto": id_contacto},
            )
            .mappings()
            .all()
        )
        return {"tipo": "ok", "datos": [dict(row) for row in filas]}


@router.post("/{id_contacto}/relaciones")
def crear_relacion(id_contacto: str, datos: RelacionCrear, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    if id_contacto == datos.destino_id:
        return JSONResponse(
            status_code=422, content={"tipo": "error", "mensaje": "Autorelacion no permitida."}
        )
    with conexion() as db:
        if (
            obtener(usuario_id, db, id_contacto) is None
            or obtener(usuario_id, db, datos.destino_id) is None
        ):
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
        count = db.execute(
            text(
                "SELECT COUNT(*) FROM contacto_relacion "
                "WHERE id_usuario = :usuario_id "
                "AND ((id_origen = :origen AND id_destino = :destino) "
                "OR (id_origen = :destino AND id_destino = :origen))"
            ),
            {
                "usuario_id": usuario_id,
                "origen": id_contacto,
                "destino": datos.destino_id,
            },
        ).scalar_one()
        if count:
            return JSONResponse(
                status_code=409, content={"tipo": "error", "mensaje": "Relacion existente."}
            )
        id_relacion = str(uuid.uuid4())
        db.execute(
            text(
                "INSERT INTO contacto_relacion "
                "(id_relacion,id_usuario,id_origen,id_destino,tipo) "
                "VALUES (:id,:usuario,:origen,:destino,:tipo)"
            ),
            {
                "id": id_relacion,
                "usuario": usuario_id,
                "origen": id_contacto,
                "destino": datos.destino_id,
                "tipo": datos.tipo,
            },
        )
    return JSONResponse(
        status_code=201, content={"tipo": "ok", "datos": {"id_relacion": id_relacion}}
    )


@router.delete("/{id_contacto}/relaciones")
def eliminar_relacion(
    id_contacto: str,
    request: Request,
    id_relacion: str,
) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        result = db.execute(
            text(
                "DELETE FROM contacto_relacion "
                "WHERE id_relacion = :id_relacion AND id_usuario = :usuario_id "
                "AND (id_origen = :id_contacto OR id_destino = :id_contacto)"
            ),
            {"id_relacion": id_relacion, "usuario_id": usuario_id, "id_contacto": id_contacto},
        )
        if result.rowcount != 1:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrada."}
            )
    return {"tipo": "ok", "mensaje": "Relacion eliminada."}


@router.put("/{id_contacto}/foto")
async def subir_foto(
    id_contacto: str,
    request: Request,
    archivo: UploadFile = File(...),  # noqa: B008
) -> Any:
    usuario_id = usuario_actual(request)
    contenido = await archivo.read(2 * 1024 * 1024 + 1)
    if len(contenido) > 2 * 1024 * 1024:
        return JSONResponse(
            status_code=422, content={"tipo": "error", "mensaje": "Imagen supera 2 MB."}
        )
    try:
        from PIL import Image

        imagen = Image.open(io.BytesIO(contenido))
        imagen.verify()
        imagen = Image.open(io.BytesIO(contenido))
        if imagen.width * imagen.height > 40_000_000:
            raise ValueError
        imagen.thumbnail((512, 512))
        salida = io.BytesIO()
        formato = "JPEG" if imagen.format == "JPEG" else "PNG"
        if imagen.format == "WEBP":
            formato = "WEBP"
        imagen.convert("RGBA").save(salida, format=formato)
        recodificada = salida.getvalue()
        tipo = f"image/{formato.lower()}"
    except Exception:
        return JSONResponse(
            status_code=422, content={"tipo": "error", "mensaje": "Imagen invalida."}
        )
    with conexion() as db:
        if obtener(usuario_id, db, id_contacto) is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
        db.execute(
            text(
                "UPDATE contacto SET foto_tipo = :tipo, foto_data = :data "
                "WHERE id_contacto = :id_contacto AND id_usuario = :usuario_id"
            ),
            {
                "tipo": tipo,
                "data": recodificada,
                "id_contacto": id_contacto,
                "usuario_id": usuario_id,
            },
        )
    digest = hashlib.sha256(recodificada).hexdigest()
    return {"tipo": "ok", "datos": {"etag": digest}}


@router.get("/{id_contacto}/foto")
def obtener_foto(id_contacto: str, request: Request) -> Response:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = (
            db.execute(
                text(
                    "SELECT foto_tipo, foto_data FROM contacto "
                    "WHERE id_contacto = :id_contacto AND id_usuario = :usuario_id"
                ),
                {"id_contacto": id_contacto, "usuario_id": usuario_id},
            )
            .mappings()
            .first()
        )
    if fila is None or not fila["foto_data"]:
        return JSONResponse(
            status_code=404, content={"tipo": "error", "mensaje": "Foto no encontrada."}
        )
    tipo = str(fila["foto_tipo"] or "application/octet-stream")
    digest = hashlib.sha256(bytes(fila["foto_data"])).hexdigest()
    return Response(
        content=bytes(fila["foto_data"]),
        media_type=tipo,
        headers={
            "ETag": f'"{digest}"',
            "Cache-Control": "private",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/{id_contacto}/foto")
def eliminar_foto(id_contacto: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        result = db.execute(
            text(
                "UPDATE contacto SET foto_tipo = NULL, foto_data = NULL "
                "WHERE id_contacto = :id_contacto AND id_usuario = :usuario_id"
            ),
            {"id_contacto": id_contacto, "usuario_id": usuario_id},
        )
        if result.rowcount != 1:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
    return {"tipo": "ok", "mensaje": "Foto eliminada."}
