import hashlib
import io
import uuid
from typing import Any

from fastapi import APIRouter, File, Request, Security, UploadFile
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
    listar_historial,
    obtener,
    resumen,
)
from app.modules.contactos.schemas import (
    ContactoActualizar,
    ContactoCrear,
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
from app.shared.openapi import ErrorRespuesta, ResumenRespuesta, cookie_scheme
from app.shared.telefonos import lista_telefonos

router = APIRouter(
    prefix="/contacto",
    tags=["contactos"],
    dependencies=[Security(cookie_scheme)],
    responses={401: {"model": ErrorRespuesta, "description": "Sesion expirada o ausente."}},
)


@router.get(
    "/faltantes",
    summary="Listar contactos incompletos",
    description="Devuelve los contactos a los que les falta nombre o telefono.",
)
def faltantes(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": listar(usuario_id, db, faltantes=True)}


@router.get(
    "/resumen",
    summary="Resumen de contactos",
    description="Cuenta el total de contactos, los incompletos y los completos.",
    response_model=ResumenRespuesta,
)
def resumen_contactos(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": resumen(usuario_id, db)}


@router.get(
    "/nombre/{nombre}",
    summary="Buscar contactos por nombre",
    description="Busca contactos cuyo nombre, telefono, correo, cargo o empresa coincida.",
)
def por_nombre(nombre: str, request: Request, limit: int = 50) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": buscar(usuario_id, db, nombre, limit)}


@router.get(
    "/nota/{nota}",
    summary="Buscar contactos por nota",
    description="Filtra contactos cuya nota contenga el texto indicado.",
)
def por_nota(nota: str, request: Request, limit: int = 50) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        filas = buscar(usuario_id, db, nota, limit)
        return {
            "tipo": "ok",
            "datos": [row for row in filas if nota.lower() in str(row.get("nota") or "").lower()],
        }


@router.get(
    "/telefono/{telefono}",
    summary="Buscar contactos por telefono",
    description="Busca contactos normalizando los digitos del numero telefonico.",
)
def por_telefono(telefono: str, request: Request, limit: int = 50) -> Any:
    usuario_id = usuario_actual(request)
    claves = {"".join(ch for ch in numero if ch.isdigit()) for numero in lista_telefonos(telefono)}
    with conexion() as db:
        filas = listar(usuario_id, db)
        encontrados = [
            fila for fila in filas
            if claves & {"".join(ch for ch in numero if ch.isdigit()) for numero in lista_telefonos(fila.get("telefono"))}
        ]
        encontrados.sort(key=lambda fila: (fila.get("nombre") or "", fila.get("id_contacto") or ""))
        return {"tipo": "ok", "datos": encontrados[: min(max(limit, 1), 200)]}


@router.get(
    "/usuario/{id_usuario}",
    summary="Listar contactos del usuario",
    description="Devuelve todos los contactos pertenecientes al usuario autenticado.",
    responses={404: {"model": ErrorRespuesta, "description": "Usuario no encontrado."}},
)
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


@router.post(
    "/importar/previsualizar",
    summary="Previsualizar importacion de contactos",
    description="Analiza un archivo CSV o XLSX (max. 2 MB) antes de confirmar la importacion.",
    responses={422: {"model": ErrorRespuesta, "description": "Archivo invalido o excede 2 MB."}},
)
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


@router.post(
    "/importar/confirmar",
    summary="Confirmar importacion de contactos",
    description="Crea o fusiona los contactos validados a partir de la previsualizacion.",
)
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


@router.get(
    "/duplicados",
    summary="Detectar contactos duplicados",
    description="Lista numeros telefonicos normalizados repetidos en la agenda del usuario.",
)
def duplicados(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        conteo: dict[str, int] = {}
        formato: dict[str, str] = {}
        for fila in listar(usuario_id, db):
            for numero in lista_telefonos(fila.get("telefono")):
                clave = "".join(ch for ch in numero if ch.isdigit())
                conteo[clave] = conteo.get(clave, 0) + 1
                formato[clave] = numero
        duplicados = [
            {"telefono": formato[clave], "cantidad": cantidad}
            for clave, cantidad in conteo.items()
            if cantidad > 1
        ]
        duplicados.sort(key=lambda fila: fila["telefono"])
        return {"tipo": "ok", "datos": duplicados}


@router.post(
    "/fusionar",
    summary="Fusionar contacto",
    description="Completa campos faltantes y normaliza un contacto destino.",
    responses={404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."}},
)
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


@router.get(
    "/id/{id_contacto}",
    summary="Obtener detalle de contacto",
    description="Devuelve la informacion completa de un contacto por su identificador.",
    responses={404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."}},
)
def detalle(id_contacto: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, id_contacto)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
        return {"tipo": "ok", "datos": fila}


@router.get(
    "/{id_contacto}/historial",
    summary="Listar historial de cambios de contacto",
    description="Devuelve las versiones anteriores registradas de un contacto del usuario.",
    responses={404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."}},
)
@router.get(
    "/id/{id_contacto}/historial",
    summary="Listar historial de cambios de contacto",
    description="Alias de `GET /contacto/{id_contacto}/historial`.",
    responses={404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."}},
)
def historial_contacto(id_contacto: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, id_contacto)
        if fila is None:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
        historial = listar_historial(usuario_id, db, id_contacto)
        if historial:
            primero = historial[0]
            if (
                (primero.get("nombre") or "") == (fila.get("nombre") or "")
                and (primero.get("telefono") or None) == (fila.get("telefono") or None)
                and (primero.get("correo") or None) == (fila.get("correo") or None)
                and (primero.get("cargo") or None) == (fila.get("cargo") or None)
                and (primero.get("empresa") or None) == (fila.get("empresa") or None)
                and (primero.get("nota") or None) == (fila.get("nota") or None)
            ):
                historial = historial[1:]
        return JSONResponse(
            content={"tipo": "ok", "datos": json_safe(historial)},
            headers={"Cache-Control": "no-store"},
        )


@router.get(
    "/",
    summary="Listar contactos",
    description="Lista los contactos del usuario; permite filtrar por datos faltantes.",
)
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


@router.get(
    "",
    summary="Listar contactos (sin barra final)",
    description="Alias de `GET /contacto/` para listar los contactos del usuario.",
)
def listar_sin_slash(request: Request, faltantes: bool = False) -> Any:
    return listar_contactos(request, faltantes)


@router.post(
    "",
    status_code=201,
    summary="Crear contacto",
    description="Registra un contacto nuevo validando posibles duplicados.",
    responses={
        201: {"description": "Contacto creado."},
        409: {"model": ErrorRespuesta, "description": "Contacto o telefono duplicado."},
    },
)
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


@router.put(
    "/id/{id_contacto}",
    summary="Actualizar contacto",
    description="Modifica los datos de un contacto existente y opcionalmente lo fusiona.",
    responses={
        404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."},
        409: {"model": ErrorRespuesta, "description": "Telefono duplicado."},
    },
)
@router.put(
    "/{id_contacto}",
    summary="Actualizar contacto (ruta corta)",
    responses={
        404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."},
        409: {"model": ErrorRespuesta, "description": "Telefono duplicado."},
    },
)
def actualizar_contacto(
    id_contacto: str, datos: ContactoActualizar, request: Request, confirmarFusion: bool = False
) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        if datos.telefono:
            claves_telefono = {
                "".join(ch for ch in numero if ch.isdigit())
                for numero in lista_telefonos(datos.telefono)
            }
            duplicado = any(
                fila.get("id_contacto") != id_contacto
                and claves_telefono
                & {
                    "".join(ch for ch in numero if ch.isdigit())
                    for numero in lista_telefonos(fila.get("telefono"))
                }
                for fila in listar(usuario_id, db)
            )
            if duplicado and not confirmarFusion:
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


@router.delete(
    "/id/{id_contacto}",
    summary="Eliminar contacto",
    description="Elimina permanentemente un contacto del usuario.",
    responses={404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."}},
)
@router.delete(
    "/{id_contacto}",
    summary="Eliminar contacto (ruta corta)",
    responses={404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."}},
)
def eliminar_contacto(id_contacto: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        if not eliminar(usuario_id, db, id_contacto):
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
    return {"tipo": "ok", "mensaje": "Contacto eliminado."}


@router.get(
    "/{id_contacto}/relaciones",
    summary="Listar relaciones del contacto",
    description="Obtiene los vinculos registrados entre el contacto y otros contactos.",
    responses={404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."}},
)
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


@router.post(
    "/{id_contacto}/relaciones",
    status_code=201,
    summary="Crear relacion entre contactos",
    description="Asocia dos contactos existentes con un tipo de relacion.",
    responses={
        201: {"description": "Relacion creada."},
        404: {"model": ErrorRespuesta, "description": "Contacto origen o destino no encontrado."},
        409: {"model": ErrorRespuesta, "description": "Relacion ya existente."},
        422: {"model": ErrorRespuesta, "description": "Autorelacion no permitida."},
    },
)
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


@router.delete(
    "/{id_contacto}/relaciones",
    summary="Eliminar relacion entre contactos",
    description="Elimina una relacion identificada por `id_relacion`.",
    responses={404: {"model": ErrorRespuesta, "description": "Relacion no encontrada."}},
)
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


@router.put(
    "/{id_contacto}/foto",
    summary="Subir foto de contacto",
    description="Valida, redimensiona (max. 512x512) y guarda una imagen PNG/JPEG/WEBP (max. 2 MB).",
    responses={
        404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."},
        422: {"model": ErrorRespuesta, "description": "Imagen invalida o supera 2 MB."},
    },
)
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
                "UPDATE contacto SET foto_tipo = :tipo, foto_data = :data, foto_url = NULL "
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


@router.get(
    "/{id_contacto}/foto",
    summary="Obtener foto de contacto",
    description="Devuelve la imagen binaria del contacto con cabecera ETag.",
    responses={
        200: {"content": {"image/*": {}}, "description": "Imagen binaria del contacto."},
        404: {"model": ErrorRespuesta, "description": "Foto no encontrada."},
    },
)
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


@router.delete(
    "/{id_contacto}/foto",
    summary="Eliminar foto de contacto",
    description="Borra la foto almacenada del contacto.",
    responses={404: {"model": ErrorRespuesta, "description": "Contacto no encontrado."}},
)
def eliminar_foto(id_contacto: str, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        result = db.execute(
            text(
                "UPDATE contacto SET foto_tipo = NULL, foto_data = NULL, foto_url = NULL "
                "WHERE id_contacto = :id_contacto AND id_usuario = :usuario_id"
            ),
            {"id_contacto": id_contacto, "usuario_id": usuario_id},
        )
        if result.rowcount != 1:
            return JSONResponse(
                status_code=404, content={"tipo": "error", "mensaje": "No encontrado."}
            )
    return {"tipo": "ok", "mensaje": "Foto eliminada."}
