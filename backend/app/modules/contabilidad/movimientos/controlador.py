from datetime import datetime, timedelta
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Request, Security
from fastapi.responses import JSONResponse

from app.modules.contabilidad.movimientos.dto import (
    MovimientoActualizar,
    MovimientoAnular,
    MovimientoCrear,
)
from app.modules.contabilidad.movimientos.modelo import (
    listar,
    obtener,
    resumen_global,
    tercero_existe,
)
from app.modules.contabilidad.movimientos.modelo import (
    resumen_bolsillos as consultar_resumen_bolsillos,
)
from app.modules.contabilidad.movimientos.servicio import (
    MovimientoContableError,
    anular,
    actualizar,
    crear,
    recuperar,
)
from app.modules.contabilidad.bolsillos.modelo import (
    listar_movimientos_sin_movimiento_contable,
)
from app.modules.usuarios.repository import conexion
from app.shared.http import json_safe, usuario_actual
from app.shared.openapi import ErrorRespuesta, cookie_scheme

router = APIRouter(
    prefix="/movimiento",
    tags=["movimientos"],
    dependencies=[Security(cookie_scheme)],
    responses={401: {"model": ErrorRespuesta, "description": "Sesion expirada o ausente."}},
)


def publico(fila: dict[str, Any]) -> dict[str, Any]:
    tarifa = fila.get("tarifa_iva")
    tarifa_valor = float(tarifa) if isinstance(tarifa, Decimal) else tarifa
    anulado_en = fila.get("anulado_en")
    recuperado_en = fila.get("recuperado_en")
    anulado = bool(anulado_en and (not recuperado_en or recuperado_en <= anulado_en))
    limite = anulado_en + timedelta(days=30) if anulado_en else None
    puede_recuperar = bool(anulado and limite and datetime.now() <= limite)
    dias_restantes = max(0, (limite - datetime.now()).days + 1) if puede_recuperar else 0
    datos: dict[str, Any] = {
        "id": int(fila["id"]),
        "idMovimiento": int(fila["id"]),
        "usuario_id": fila.get("usuario_id"),
        "fecha": fila.get("fecha"),
        "valor": int(fila["valor"]),
        "monto": int(fila["valor"]),
        "descripcion": fila.get("descripcion") or "",
        "concepto": fila.get("descripcion") or "",
        "nota": fila.get("nota"),
        "referencia": fila.get("referencia"),
        "tipo": fila.get("tipo"),
        "id_bolsillo": fila.get("id_bolsillo"),
        "idBolsillo": fila.get("id_bolsillo"),
        "ambito": fila.get("ambito"),
        "categoria": fila.get("categoria"),
        "medio_pago": fila.get("medio_pago"),
        "tercero_id": fila.get("tercero_id"),
        "tercero_nombre": fila.get("tercero_nombre"),
        "tarifa_iva": tarifa_valor,
        "retencion": int(fila["retencion"]) if fila.get("retencion") is not None else None,
        "adjunto": fila.get("adjunto"),
        "creado_en": fila.get("creado_en"),
        "anulado": anulado,
        "anulado_en": anulado_en,
        "motivo_anulacion": fila.get("motivo_anulacion"),
        "recuperado": bool(recuperado_en and anulado_en and recuperado_en > anulado_en),
        "recuperado_en": recuperado_en,
        "puede_recuperar": puede_recuperar,
        "dias_para_recuperar": dias_restantes,
    }
    return dict(json_safe(datos))


@router.get(
    "/resumen",
    summary="Resumen por bolsillo",
    description="Devuelve los totales acumulados compatibles con la vista de contabilidad.",
)
def resumen_bolsillos(request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        datos = consultar_resumen_bolsillos(usuario_id, db)
    return {"tipo": "ok", "datos": datos}


@router.get(
    "/resumen-global",
    summary="Resumen global mensual",
    description="Calcula ingresos, gastos y movimientos de bolsillo del mes indicado (AAAA-MM).",
)
def resumen_mensual(request: Request, mes: str | None = None) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        return {"tipo": "ok", "datos": resumen_global(usuario_id, db, mes)}


@router.get(
    "/recurrentes",
    summary="Listar movimientos recurrentes",
    description="Devuelve movimientos recurrentes detectados para el usuario.",
)
def listar_recurrentes(request: Request) -> Any:
    usuario_actual(request)
    return {"tipo": "ok", "datos": []}


@router.get(
    "/correos",
    summary="Consultar referencias de correos importados",
    description="Devuelve las referencias ya importadas desde Gmail.",
)
def listar_correos(request: Request) -> Any:
    usuario_actual(request)
    return {"tipo": "ok", "datos": []}


@router.get(
    "",
    summary="Listar movimientos contables",
    description="Lista movimientos vigentes y anulados del usuario autenticado para conservar trazabilidad.",
)
def listar_movimientos(
    request: Request,
    tipo: str | None = None,
    ambito: str | None = None,
    estadoRevision: str | None = None,
) -> Any:
    usuario_id = usuario_actual(request)
    if estadoRevision and estadoRevision.strip().upper() == "POR_REVISAR":
        return {"tipo": "ok", "datos": []}
    tipo_norm = tipo.strip().lower() if tipo else None
    if tipo_norm in {"todos", ""}:
        tipo_norm = None
    elif tipo_norm == "por_revisar":
        return {"tipo": "ok", "datos": []}
    ambito_norm = ambito.strip().lower() if ambito else None
    with conexion() as db:
        filas = listar(usuario_id, db, tipo=tipo_norm, ambito=ambito_norm)
        datos = [publico(fila) for fila in filas]
        if tipo_norm in {None, "ingreso"} and ambito_norm is None:
            movimientos_bolsillo = listar_movimientos_sin_movimiento_contable(db, usuario_id)
            if tipo_norm == "ingreso":
                movimientos_bolsillo = [
                    movimiento
                    for movimiento in movimientos_bolsillo
                    if movimiento["tipo"] == "INGRESO"
                ]
            datos.extend(movimientos_bolsillo)
            datos.sort(
                key=lambda movimiento: (
                    str(movimiento.get("fecha") or ""),
                    str(movimiento.get("idMovimiento") or ""),
                ),
                reverse=True,
            )
        return {"tipo": "ok", "datos": datos}


@router.get(
    "/{id_movimiento}",
    summary="Obtener detalle de movimiento",
    description="Devuelve la informacion de un movimiento contable propio.",
    responses={404: {"model": ErrorRespuesta, "description": "Movimiento no encontrado."}},
)
def detalle_movimiento(id_movimiento: int, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    with conexion() as db:
        fila = obtener(usuario_id, db, id_movimiento)
        if fila is None:
            return JSONResponse(
                status_code=404,
                content={"tipo": "error", "mensaje": "Movimiento no encontrado."},
            )
        return {"tipo": "ok", "datos": publico(fila)}


@router.post(
    "",
    status_code=201,
    summary="Crear movimiento contable",
    description="Registra un movimiento de ingreso o gasto; puede asociarse a COBRO o DEUDA.",
    responses={
        422: {"model": ErrorRespuesta, "description": "Datos invalidos."},
    },
)
def crear_movimiento(datos: MovimientoCrear, request: Request) -> JSONResponse:
    usuario_id = usuario_actual(request)
    payload = datos.model_dump()
    try:
        with conexion() as db:
            creado = crear(usuario_id, db, payload)
    except MovimientoContableError as error:
        return JSONResponse(
            status_code=422,
            content={"tipo": "error", "mensaje": str(error)},
        )
    return JSONResponse(
        status_code=201,
        content={
            "tipo": "ok",
            "mensaje": "Movimiento guardado correctamente.",
            "datos": publico(creado),
        },
    )


@router.put(
    "/{id_movimiento}",
    summary="Actualizar movimiento contable",
    description="Actualiza un movimiento contable propio.",
    responses={
        404: {"model": ErrorRespuesta, "description": "Movimiento no encontrado."},
        422: {"model": ErrorRespuesta, "description": "Datos invalidos."},
    },
)
def actualizar_movimiento(
    id_movimiento: int,
    datos: MovimientoActualizar,
    request: Request,
) -> Any:
    usuario_id = usuario_actual(request)
    payload = datos.model_dump()
    with conexion() as db:
        if payload.get("tercero_id") and not tercero_existe(usuario_id, db, payload["tercero_id"]):
            return JSONResponse(
                status_code=422,
                content={
                    "tipo": "error",
                    "mensaje": "El tercero seleccionado no existe o está inactivo.",
                },
            )
        try:
            actualizado = actualizar(usuario_id, db, id_movimiento, payload)
        except MovimientoContableError as error:
            return JSONResponse(
                status_code=422,
                content={"tipo": "error", "mensaje": str(error)},
            )
        if actualizado is None:
            return JSONResponse(
                status_code=404,
                content={"tipo": "error", "mensaje": "Movimiento no encontrado."},
            )
        return {
            "tipo": "ok",
            "mensaje": "Movimiento actualizado correctamente.",
            "datos": publico(actualizado),
        }


@router.delete(
    "/{id_movimiento}",
    summary="Anular movimiento contable",
    description="Marca como anulado un movimiento contable propio conservando su trazabilidad.",
    responses={404: {"model": ErrorRespuesta, "description": "Movimiento no encontrado."}},
)
def eliminar_movimiento(
    id_movimiento: int,
    datos: MovimientoAnular,
    request: Request,
) -> Any:
    usuario_id = usuario_actual(request)
    try:
        with conexion() as db:
            anulado = anular(
                usuario_id,
                db,
                id_movimiento,
                motivo=datos.motivo_anulacion,
            )
    except MovimientoContableError as error:
        return JSONResponse(
            status_code=422,
            content={"tipo": "error", "mensaje": str(error)},
        )
    if not anulado:
        return JSONResponse(
            status_code=404,
            content={"tipo": "error", "mensaje": "Movimiento no encontrado."},
        )
    return {"tipo": "ok", "mensaje": "Movimiento anulado correctamente."}


@router.post(
    "/{id_movimiento}/recuperar",
    summary="Recuperar movimiento anulado",
    description="Restaura un movimiento dentro de los 30 días posteriores a su anulación.",
    responses={404: {"model": ErrorRespuesta, "description": "Movimiento fuera de plazo o no encontrado."}},
)
def recuperar_movimiento(id_movimiento: int, request: Request) -> Any:
    usuario_id = usuario_actual(request)
    try:
        with conexion() as db:
            recuperado = recuperar(usuario_id, db, id_movimiento)
            fila = obtener(usuario_id, db, id_movimiento) if recuperado else None
    except MovimientoContableError as error:
        return JSONResponse(
            status_code=422,
            content={"tipo": "error", "mensaje": str(error)},
        )
    if not recuperado:
        return JSONResponse(
            status_code=404,
            content={"tipo": "error", "mensaje": "El movimiento ya no se puede recuperar."},
        )
    return {"tipo": "ok", "mensaje": "Movimiento recuperado correctamente.", "datos": publico(fila)}
