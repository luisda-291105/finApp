from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection

_COLUMNAS_SELECT = """
    m.id,
    m.usuario_id,
    m.fecha,
    m.valor,
    m.descripcion,
    m.nota,
    m.referencia,
    m.tipo,
    m.ambito,
    m.categoria,
    m.medio_pago,
    m.tercero_id,
    t.nombre AS tercero_nombre,
    m.tarifa_iva,
    m.retencion,
    m.adjunto,
    m.creado_en,
    m.anulado_en,
    m.motivo_anulacion,
    m.recuperado_en
"""
DIAS_VIGENCIA_ANULADOS = 30


def _fecha_limite_anulacion() -> datetime:
    return datetime.now() - timedelta(days=DIAS_VIGENCIA_ANULADOS)


def _propios(usuario_id: str) -> str:
    return usuario_id


def tercero_existe(usuario_id: str, db: Connection, tercero_id: str) -> bool:
    usuario_id = _propios(usuario_id)
    try:
        identificador = int(tercero_id)
    except (TypeError, ValueError):
        return False
    fila = db.execute(
        text(
            "SELECT 1 FROM tercero "
            "WHERE id = :tercero_id AND usuario_id = :usuario_id AND activo = TRUE "
            "LIMIT 1"
        ),
        {"tercero_id": identificador, "usuario_id": usuario_id},
    ).first()
    return fila is not None


def listar(
    usuario_id: str,
    db: Connection,
    tipo: str | None = None,
    ambito: str | None = None,
) -> list[dict[str, Any]]:
    usuario_id = _propios(usuario_id)
    sql = (
        f"SELECT {_COLUMNAS_SELECT} "
        "FROM movimientos_contables m "
        "LEFT JOIN tercero t "
        "  ON t.id = m.tercero_id AND t.usuario_id = m.usuario_id "
        "WHERE m.usuario_id = :usuario_id "
        "AND (m.anulado_en IS NULL "
        "OR (m.recuperado_en IS NOT NULL AND m.recuperado_en > m.anulado_en) "
        "OR (m.anulado_en >= :fecha_limite AND "
        "(m.recuperado_en IS NULL OR m.recuperado_en <= m.anulado_en)))"
    )
    params: dict[str, Any] = {
        "usuario_id": usuario_id,
        "fecha_limite": _fecha_limite_anulacion(),
    }
    if tipo and tipo in {"ingreso", "gasto", "bolsillo"}:
        sql += " AND m.tipo = :tipo"
        params["tipo"] = tipo
    if ambito and ambito in {"personal", "negocio"}:
        sql += " AND m.ambito = :ambito"
        params["ambito"] = ambito
    sql += " ORDER BY m.fecha DESC, m.id DESC"
    filas = db.execute(text(sql), params).mappings().all()
    return [dict(fila) for fila in filas]


def obtener(
    usuario_id: str,
    db: Connection,
    id_movimiento: int,
) -> dict[str, Any] | None:
    usuario_id = _propios(usuario_id)
    fila = (
        db.execute(
            text(
                f"SELECT {_COLUMNAS_SELECT} "
                "FROM movimientos_contables m "
                "LEFT JOIN tercero t "
                "  ON t.id = m.tercero_id AND t.usuario_id = m.usuario_id "
                "WHERE m.id = :id AND m.usuario_id = :usuario_id "
                "AND (m.anulado_en IS NULL OR m.recuperado_en > m.anulado_en)"
            ),
            {"id": id_movimiento, "usuario_id": usuario_id},
        )
        .mappings()
        .first()
    )
    return dict(fila) if fila else None


def crear(
    usuario_id: str,
    db: Connection,
    datos: dict[str, Any],
) -> dict[str, Any]:
    usuario_id = _propios(usuario_id)
    resultado = db.execute(
        text(
            """
            INSERT INTO movimientos_contables (
                usuario_id,
                fecha,
                valor,
                descripcion,
                nota,
                referencia,
                tipo,
                ambito,
                categoria,
                medio_pago,
                tercero_id,
                tarifa_iva,
                retencion,
                adjunto
            ) VALUES (
                :usuario_id,
                :fecha,
                :valor,
                :descripcion,
                :nota,
                :referencia,
                :tipo,
                :ambito,
                :categoria,
                :medio_pago,
                :tercero_id,
                :tarifa_iva,
                :retencion,
                :adjunto
            )
            """
        ),
        {
            "usuario_id": usuario_id,
            "fecha": datos["fecha"],
            "valor": datos["valor"],
            "descripcion": datos["descripcion"],
            "nota": datos.get("nota"),
            "referencia": datos.get("referencia"),
            "tipo": datos["tipo"],
            "ambito": datos["ambito"],
            "categoria": datos.get("categoria"),
            "medio_pago": datos.get("medio_pago"),
            "tercero_id": datos.get("tercero_id"),
            "tarifa_iva": datos.get("tarifa_iva"),
            "retencion": datos.get("retencion"),
            "adjunto": datos.get("adjunto"),
        },
    )
    nuevo_id = resultado.lastrowid
    if not nuevo_id:
        nuevo_id = int(db.execute(text("SELECT LAST_INSERT_ID()")).scalar_one())
    creado = obtener(usuario_id, db, int(nuevo_id))
    if creado is None:
        raise RuntimeError("No fue posible leer el movimiento creado.")
    return creado


def actualizar(
    usuario_id: str,
    db: Connection,
    id_movimiento: int,
    datos: dict[str, Any],
) -> dict[str, Any] | None:
    usuario_id = _propios(usuario_id)
    db.execute(
        text(
            """
            UPDATE movimientos_contables
            SET fecha = :fecha,
                valor = :valor,
                descripcion = :descripcion,
                nota = :nota,
                referencia = :referencia,
                tipo = :tipo,
                ambito = :ambito,
                categoria = :categoria,
                medio_pago = :medio_pago,
                tercero_id = :tercero_id,
                tarifa_iva = :tarifa_iva,
                retencion = :retencion,
                adjunto = :adjunto
            WHERE id = :id AND usuario_id = :usuario_id
              AND (anulado_en IS NULL OR recuperado_en > anulado_en)
            """
        ),
        {
            "id": id_movimiento,
            "usuario_id": usuario_id,
            "fecha": datos["fecha"],
            "valor": datos["valor"],
            "descripcion": datos["descripcion"],
            "nota": datos.get("nota"),
            "referencia": datos.get("referencia"),
            "tipo": datos["tipo"],
            "ambito": datos["ambito"],
            "categoria": datos.get("categoria"),
            "medio_pago": datos.get("medio_pago"),
            "tercero_id": datos.get("tercero_id"),
            "tarifa_iva": datos.get("tarifa_iva"),
            "retencion": datos.get("retencion"),
            "adjunto": datos.get("adjunto"),
        },
    )
    # MySQL puede devolver rowcount=0 si la fila existe pero los valores no cambiaron.
    # Consultamos la fila para distinguir ese caso de un movimiento inexistente.
    return obtener(usuario_id, db, id_movimiento)


def anular(
    usuario_id: str,
    db: Connection,
    id_movimiento: int,
    motivo: str | None = None,
) -> bool:
    usuario_id = _propios(usuario_id)
    resultado = db.execute(
        text(
            """
            UPDATE movimientos_contables
            SET anulado_en = CURRENT_TIMESTAMP,
                motivo_anulacion = :motivo,
                recuperado_en = NULL
            WHERE id = :id AND usuario_id = :usuario_id
              AND (anulado_en IS NULL OR recuperado_en > anulado_en)
            """
        ),
        {"id": id_movimiento, "usuario_id": usuario_id, "motivo": motivo},
    )
    return resultado.rowcount == 1


def recuperar(
    usuario_id: str,
    db: Connection,
    id_movimiento: int,
) -> bool:
    """Restaura un movimiento anulado dentro de su ventana de recuperación."""
    usuario_id = _propios(usuario_id)
    resultado = db.execute(
        text(
            """
            UPDATE movimientos_contables
            SET recuperado_en = CURRENT_TIMESTAMP
            WHERE id = :id AND usuario_id = :usuario_id
              AND anulado_en IS NOT NULL
              AND anulado_en >= :fecha_limite
              AND (recuperado_en IS NULL OR recuperado_en <= anulado_en)
            """
        ),
        {
            "id": id_movimiento,
            "usuario_id": usuario_id,
            "fecha_limite": _fecha_limite_anulacion(),
        },
    )
    return resultado.rowcount == 1


def _rango_mes(mes: str | None) -> tuple[date, date]:
    hoy = date.today()
    anio, num_mes = hoy.year, hoy.month
    if mes and len(mes) == 7 and mes[4] == "-":
        try:
            anio_p, mes_p = int(mes[:4]), int(mes[5:7])
            if 1 <= mes_p <= 12 and 1900 <= anio_p <= 2999:
                anio, num_mes = anio_p, mes_p
        except ValueError:
            pass
    inicio = date(anio, num_mes, 1)
    siguiente = date(anio + 1, 1, 1) if num_mes == 12 else date(anio, num_mes + 1, 1)
    return inicio, siguiente


def resumen_global(
    usuario_id: str,
    db: Connection,
    mes: str | None = None,
) -> dict[str, int]:
    usuario_id = _propios(usuario_id)
    inicio, siguiente = _rango_mes(mes)
    fila = (
        db.execute(
            text(
                """
                SELECT
                    COALESCE(SUM(CASE WHEN tipo = 'ingreso' THEN valor ELSE 0 END), 0) AS ingresos,
                    COALESCE(SUM(CASE WHEN tipo = 'gasto' THEN valor ELSE 0 END), 0) AS gastos,
                    COALESCE(SUM(CASE WHEN tipo = 'bolsillo' THEN valor ELSE 0 END), 0) AS bolsillos
                FROM movimientos_contables
                WHERE usuario_id = :usuario_id
                  AND (anulado_en IS NULL OR recuperado_en > anulado_en)
                  AND fecha >= :inicio
                  AND fecha < :siguiente
                """
            ),
            {"usuario_id": usuario_id, "inicio": inicio, "siguiente": siguiente},
        )
        .mappings()
        .one()
    )
    return {
        "ingresos": int(fila["ingresos"] or 0),
        "gastos": int(fila["gastos"] or 0),
        "bolsillos": int(fila["bolsillos"] or 0),
        "porRevisar": 0,
    }
