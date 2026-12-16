"""Rutas autenticadas de instrumentos, movimientos e importación/exportación."""

import csv
import io
import json
from typing import Annotated, Any

from fastapi import APIRouter, File, HTTPException, Query, Request, Security, UploadFile
from fastapi.responses import StreamingResponse
from openpyxl import Workbook, load_workbook
from sqlalchemy.exc import IntegrityError

from app.modules.instruments import repository, service
from app.modules.instruments.schemas import (
    InstrumentPayload,
    MovementPayload,
    MovementStatusPayload,
)
from app.modules.instruments.service import InstrumentError
from app.modules.usuarios.repository import conexion
from app.shared.http import json_safe, usuario_actual
from app.shared.openapi import cookie_scheme

router = APIRouter(
    prefix="/api/instruments",
    tags=["financial instruments"],
    dependencies=[Security(cookie_scheme)],
)

HEADERS_ES = {
    "id": "ID",
    "instrument_type": "Tipo",
    "institution_kind": "Clase de entidad",
    "holder_name": "Titular",
    "label_name": "Nombre o alias",
    "financial_entity": "Entidad financiera",
    "expiration_date": "Vencimiento MM/YY",
    "status": "Estado",
    "account_type": "Tipo de cuenta",
    "total_balance": "Saldo total",
    "available_balance": "Saldo disponible",
    "pending_charge": "Cobro pendiente",
    "clearing_balance": "Saldo en canje",
    "pockets_total_balance": "Saldo total en bolsillos",
    "plan_type": "Tipo de plan",
    "is_4x1000_exempt": "Exenta 4x1000",
    "card_type": "Tipo de tarjeta",
    "card_network": "Red de tarjeta",
    "linked_account_id": "ID de cuenta conectada",
    "limit_balance": "Saldo límite",
    "credit_limit_total": "Cupo total",
    "credit_limit_available": "Cupo disponible",
    "current_debt": "Deuda actual",
    "minimum_payment": "Pago mínimo",
    "exchange_rate": "Tasa de cambio",
    "next_payment_date": "Próximo pago",
    "fund_balance": "Saldo en fondo",
    "credit_number": "Número de crédito",
    "total_payoff_amount": "Pago total del crédito",
    "next_installment_amount": "Próxima cuota",
    "payment_due_date": "Fecha límite de pago",
    "past_due_amount": "Valor en mora",
    "days_past_due": "Días en mora",
    "interest_rate_type": "Tipo de tasa",
    "interest_rate": "Tasa de interés",
    "unapplied_payment": "Pago por aplicar",
    "breb_keys": "Llaves Bre-B (JSON)",
}
ALIASES_IMPORTACION = {etiqueta: campo for campo, etiqueta in HEADERS_ES.items()}
ALIAS_SNAKE = {campo: campo for campo in HEADERS_ES}


def _contenido(respuesta: dict[str, Any]) -> dict[str, Any]:
    return json_safe(respuesta)


def _leer_filas(archivo: UploadFile, contenido: bytes) -> list[dict[str, Any]]:
    extension = (archivo.filename or "").lower().rsplit(".", 1)[-1]
    if extension == "csv":
        lector = csv.DictReader(io.StringIO(contenido.decode("utf-8-sig")))
        return [dict(fila) for fila in lector]
    if extension == "xlsx":
        libro = load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
        hoja = libro.active
        filas = hoja.iter_rows(values_only=True)
        encabezados = [str(valor).strip() if valor is not None else "" for valor in next(filas, ())]
        return [
            dict(zip(encabezados, fila, strict=False))
            for fila in filas
            if any(v is not None for v in fila)
        ]
    raise HTTPException(status_code=415, detail="El archivo debe ser .csv o .xlsx.")


def _normalizar_fila(fila: dict[str, Any]) -> dict[str, Any]:
    datos = {
        ALIASES_IMPORTACION.get(clave, ALIAS_SNAKE.get(clave, clave)): valor
        for clave, valor in fila.items()
        if clave and valor not in (None, "")
    }
    tipo_llave = datos.pop("breb_key_type", None)
    valor_llave = datos.pop("breb_key_value", None)
    if tipo_llave and valor_llave:
        datos["breb_keys"] = [{"key_type": str(tipo_llave).upper(), "key_value": str(valor_llave)}]
    if isinstance(datos.get("breb_keys"), str):
        datos["breb_keys"] = json.loads(datos["breb_keys"])
    for campo in ("is_4x1000_exempt", "has_pending_movements"):
        valor = datos.get(campo)
        if isinstance(valor, str):
            datos[campo] = valor.strip().lower() in {"1", "true", "si", "sí", "yes", "y"}
    for campo in (
        "instrument_number",
        "credit_number",
        "expiration_date",
        "plan_type",
        "interest_rate_type",
    ):
        if datos.get(campo) == "":
            datos[campo] = None
    return datos


@router.get("/import/template", summary="Descargar plantilla de instrumentos")
def descargar_plantilla(
    formato: str = Query(default="xlsx", pattern="^(xlsx|csv)$"),
) -> StreamingResponse:
    columnas = list(HEADERS_ES.values())
    ejemplo = [
        None,
        "ACCOUNT",
        "OTHER_ENTITY",
        "Titular",
        "Mi cuenta",
        "Entidad",
        None,
        "ACTIVE",
        "AHORRO",
    ]
    if formato == "csv":
        salida = io.StringIO()
        escritor = csv.writer(salida)
        escritor.writerow(columnas)
        escritor.writerow(ejemplo + [None] * (len(columnas) - len(ejemplo)))
        media = "text/csv; charset=utf-8"
        nombre = "plantilla-instrumentos.csv"
        contenido = salida.getvalue().encode("utf-8-sig")
    else:
        libro = Workbook()
        hoja = libro.active
        hoja.title = "Instrumentos"
        hoja.append(columnas)
        hoja.append(ejemplo + [None] * (len(columnas) - len(ejemplo)))
        salida_binaria = io.BytesIO()
        libro.save(salida_binaria)
        media = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        nombre = "plantilla-instrumentos.xlsx"
        contenido = salida_binaria.getvalue()
    return StreamingResponse(
        io.BytesIO(contenido),
        media_type=media,
        headers={"Content-Disposition": f'attachment; filename="{nombre}"'},
    )


@router.get("/export", summary="Exportar instrumentos financieros")
def exportar_instrumentos(
    request: Request,
    formato: str = Query(default="xlsx", alias="format", pattern="^(xlsx|csv)$"),
) -> StreamingResponse:
    user_id = usuario_actual(request)
    with conexion() as db:
        datos = repository.exportar(db, user_id)
    columnas = [campo for campo in HEADERS_ES if campo in (datos[0] if datos else HEADERS_ES)]
    filas = []
    for item in datos:
        salida = {HEADERS_ES[campo]: item.get(campo) for campo in columnas}
        salida[HEADERS_ES["breb_keys"]] = json.dumps(item.get("breb_keys", []), ensure_ascii=False)
        filas.append(salida)
    columnas = list(dict.fromkeys([*columnas, "breb_keys"]))
    encabezados = [HEADERS_ES[campo] for campo in columnas]
    if formato == "csv":
        salida_csv = io.StringIO()
        escritor = csv.DictWriter(salida_csv, fieldnames=encabezados)
        escritor.writeheader()
        escritor.writerows(filas)
        contenido = salida_csv.getvalue().encode("utf-8-sig")
        media = "text/csv; charset=utf-8"
        nombre = "instrumentos-financieros.csv"
    else:
        libro = Workbook()
        hoja = libro.active
        hoja.title = "Instrumentos"
        hoja.append(encabezados)
        for fila in filas:
            hoja.append([fila.get(encabezado) for encabezado in encabezados])
        salida_binaria = io.BytesIO()
        libro.save(salida_binaria)
        contenido = salida_binaria.getvalue()
        media = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        nombre = "instrumentos-financieros.xlsx"
    return StreamingResponse(
        io.BytesIO(contenido),
        media_type=media,
        headers={"Content-Disposition": f'attachment; filename="{nombre}"'},
    )


@router.post("/import", summary="Importar o actualizar instrumentos desde CSV o Excel")
async def importar_instrumentos(
    request: Request, archivo: Annotated[UploadFile, File()]
) -> dict[str, Any]:
    user_id = usuario_actual(request)
    contenido = await archivo.read()
    try:
        filas = _leer_filas(archivo, contenido)
    except UnicodeDecodeError as error:
        raise HTTPException(
            status_code=400, detail="El CSV debe estar codificado en UTF-8."
        ) from error
    creados = actualizados = 0
    errores: list[dict[str, Any]] = []
    with conexion() as db:
        for numero_fila, fila in enumerate(filas, start=2):
            try:
                datos = _normalizar_fila(fila)
                instrument_id = datos.pop("id", None)
                payload = InstrumentPayload.model_validate(datos)
                with db.begin_nested():
                    if instrument_id:
                        existente = repository.obtener(
                            db, user_id, int(instrument_id), bloquear=True
                        )
                        if not existente:
                            raise ValueError("El instrumento indicado no existe para este usuario.")
                        service.actualizar(db, user_id, int(instrument_id), payload)
                        actualizados += 1
                    else:
                        service.crear(db, user_id, payload)
                        creados += 1
            except (ValueError, TypeError, IntegrityError) as error:
                errores.append({"fila": numero_fila, "mensaje": str(error)[:240]})
    return {"created": creados, "updated": actualizados, "errors": errores}


@router.get("", summary="Listar y resumir instrumentos financieros")
def listar_instrumentos(
    request: Request,
    instrument_type: str | None = None,
    financial_entity: str | None = None,
    status: str | None = None,
) -> dict[str, Any]:
    user_id = usuario_actual(request)
    with conexion() as db:
        return _contenido(service.listar(db, user_id, instrument_type, financial_entity, status))


@router.post("", status_code=201, summary="Crear instrumento financiero")
def crear_instrumento(datos: InstrumentPayload, request: Request) -> dict[str, Any]:
    user_id = usuario_actual(request)
    try:
        with conexion() as db:
            creado = service.crear(db, user_id, datos)
    except InstrumentError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except IntegrityError as error:
        raise HTTPException(
            status_code=409, detail="El número o la llave Bre-B ya están registrados."
        ) from error
    return _contenido(creado)


@router.get("/{instrument_id}", summary="Obtener detalle del instrumento")
def obtener_instrumento(instrument_id: int, request: Request) -> dict[str, Any]:
    user_id = usuario_actual(request)
    with conexion() as db:
        resultado = service.obtener(db, user_id, instrument_id)
    if not resultado:
        raise HTTPException(status_code=404, detail="Instrumento no encontrado.")
    return _contenido(resultado)


@router.put("/{instrument_id}", summary="Actualizar instrumento financiero")
def actualizar_instrumento(
    instrument_id: int, datos: InstrumentPayload, request: Request
) -> dict[str, Any]:
    user_id = usuario_actual(request)
    try:
        with conexion() as db:
            resultado = service.actualizar(db, user_id, instrument_id, datos)
    except InstrumentError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except IntegrityError as error:
        raise HTTPException(
            status_code=409, detail="La llave Bre-B ya está registrada en otro instrumento."
        ) from error
    if not resultado:
        raise HTTPException(status_code=404, detail="Instrumento no encontrado.")
    return _contenido(resultado)


@router.delete("/{instrument_id}", status_code=204, summary="Desactivar instrumento financiero")
def eliminar_instrumento(instrument_id: int, request: Request) -> None:
    user_id = usuario_actual(request)
    with conexion() as db:
        if not service.eliminar(db, user_id, instrument_id):
            raise HTTPException(status_code=404, detail="Instrumento no encontrado.")


@router.get("/{instrument_id}/movements", summary="Listar movimientos del instrumento")
def listar_movimientos(
    instrument_id: int, request: Request, movement_status: str | None = None
) -> dict[str, Any]:
    user_id = usuario_actual(request)
    with conexion() as db:
        movimientos = service.listar_movimientos(db, user_id, instrument_id, movement_status)
    if movimientos is None:
        raise HTTPException(status_code=404, detail="Instrumento no encontrado.")
    return _contenido({"items": movimientos})


@router.post("/{instrument_id}/movements", status_code=201, summary="Registrar movimiento")
def crear_movimiento(
    instrument_id: int, datos: MovementPayload, request: Request
) -> dict[str, Any]:
    user_id = usuario_actual(request)
    try:
        with conexion() as db:
            movimiento = service.crear_movimiento(db, user_id, instrument_id, datos)
    except InstrumentError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return _contenido(movimiento)


@router.patch(
    "/{instrument_id}/movements/{movement_id}/status", summary="Aplicar movimiento pendiente"
)
def cambiar_estado_movimiento(
    instrument_id: int,
    movement_id: int,
    datos: MovementStatusPayload,
    request: Request,
) -> dict[str, Any]:
    user_id = usuario_actual(request)
    try:
        with conexion() as db:
            movimiento = service.cambiar_estado_movimiento(
                db, user_id, instrument_id, movement_id, datos.movement_status
            )
    except InstrumentError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if not movimiento:
        raise HTTPException(status_code=404, detail="Movimiento no encontrado.")
    return _contenido(movimiento)
