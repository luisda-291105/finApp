import uuid
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.shared.busqueda import escapar_contains, limitar_resultados


def _propios(usuario_id: str) -> str:
    return usuario_id


def listar(usuario_id: str, db: Connection, faltantes: bool = False) -> list[dict[str, Any]]:
    usuario_id = _propios(usuario_id)
    sql = "SELECT * FROM contacto WHERE id_usuario = :usuario_id"
    params: dict[str, Any] = {"usuario_id": usuario_id}
    if faltantes:
        sql += " AND (falta_nombre = 1 OR falta_telefono = 1)"
    sql += " ORDER BY nombre, id_contacto"
    return [dict(row) for row in db.execute(text(sql), params).mappings().all()]


def resumen(usuario_id: str, db: Connection) -> dict[str, int]:
    usuario_id = _propios(usuario_id)
    row = (
        db.execute(
            text(
                """
            SELECT COUNT(*) AS total,
                   SUM(falta_nombre = 1 OR falta_telefono = 1) AS faltantes
            FROM contacto
            WHERE id_usuario = :usuario_id
            """
            ),
            {"usuario_id": usuario_id},
        )
        .mappings()
        .one()
    )
    total = int(row["total"])
    faltantes = int(row["faltantes"] or 0)
    return {"total": total, "faltantes": faltantes, "completos": total - faltantes}


def buscar(usuario_id: str, db: Connection, termino: str, limit: int = 50) -> list[dict[str, Any]]:
    usuario_id = _propios(usuario_id)
    termino = escapar_contains(termino)
    filas = (
        db.execute(
            text(
                """
            SELECT * FROM contacto
            WHERE id_usuario = :usuario_id
              AND (nombre LIKE :termino ESCAPE '\\\\'
               OR telefono_norm LIKE :termino ESCAPE '\\\\'
               OR correo LIKE :termino ESCAPE '\\\\'
               OR cargo LIKE :termino ESCAPE '\\\\'
               OR empresa LIKE :termino ESCAPE '\\\\')
            ORDER BY nombre, id_contacto
            LIMIT :limit
            """
            ),
            {
                "usuario_id": usuario_id,
                "termino": f"%{termino}%",
                "limit": limitar_resultados(limit),
            },
        )
        .mappings()
        .all()
    )
    return [dict(row) for row in filas]


def obtener(usuario_id: str, db: Connection, id_contacto: str) -> dict[str, Any] | None:
    usuario_id = _propios(usuario_id)
    row = (
        db.execute(
            text(
                "SELECT * FROM contacto "
                "WHERE id_contacto = :id_contacto AND id_usuario = :usuario_id"
            ),
            {"usuario_id": usuario_id, "id_contacto": id_contacto},
        )
        .mappings()
        .first()
    )
    return dict(row) if row else None


def crear(usuario_id: str, db: Connection, datos: dict[str, Any]) -> dict[str, Any]:
    usuario_id = _propios(usuario_id)
    id_contacto = str(uuid.uuid4())
    telefono = datos.get("telefono")
    telefono_norm = "".join(ch for ch in telefono if ch.isdigit()) if telefono else None
    nombre = datos.get("nombre") or ""
    if not nombre and not telefono_norm and not datos.get("correo"):
        raise ValueError("Se requiere al menos nombre, telefono o correo.")
    db.execute(
        text(
            """
            INSERT INTO contacto
            (id_contacto, id_usuario, nombre, telefono, telefono_norm, correo, nota,
             cargo, empresa, origen, correo_origen, falta_nombre, falta_telefono)
            VALUES
            (:id_contacto, :usuario_id, :nombre, :telefono, :telefono_norm, :correo, :nota,
             :cargo, :empresa, :origen, :correo_origen, :falta_nombre, :falta_telefono)
            """
        ),
        {
            "id_contacto": id_contacto,
            "usuario_id": usuario_id,
            "nombre": nombre,
            "telefono": telefono,
            "telefono_norm": telefono_norm,
            "correo": datos.get("correo"),
            "nota": datos.get("notas"),
            "cargo": datos.get("cargo"),
            "empresa": datos.get("empresa"),
            "origen": datos.get("origen"),
            "correo_origen": datos.get("correo_origen"),
            "falta_nombre": not bool(nombre),
            "falta_telefono": not bool(telefono_norm),
        },
    )
    return obtener(usuario_id, db, id_contacto) or {}


def actualizar(
    usuario_id: str, db: Connection, id_contacto: str, datos: dict[str, Any]
) -> dict[str, Any] | None:
    usuario_id = _propios(usuario_id)
    actual = obtener(usuario_id, db, id_contacto)
    if actual is None:
        return None
    combinado = {**actual, **datos}
    telefono = combinado.get("telefono")
    telefono_norm = "".join(ch for ch in telefono if ch.isdigit()) if telefono else None
    nombre = combinado.get("nombre") or ""
    result = db.execute(
        text(
            """
            UPDATE contacto SET
                nombre = :nombre, telefono = :telefono, telefono_norm = :telefono_norm,
                correo = :correo, nota = :nota, cargo = :cargo, empresa = :empresa,
                falta_nombre = :falta_nombre, falta_telefono = :falta_telefono
            WHERE id_contacto = :id_contacto AND id_usuario = :usuario_id
            """
        ),
        {
            "id_contacto": id_contacto,
            "usuario_id": usuario_id,
            "nombre": nombre,
            "telefono": telefono,
            "telefono_norm": telefono_norm,
            "correo": combinado.get("correo"),
            "nota": combinado.get("nota") if "nota" in combinado else combinado.get("notas"),
            "cargo": combinado.get("cargo"),
            "empresa": combinado.get("empresa"),
            "falta_nombre": not bool(nombre),
            "falta_telefono": not bool(telefono_norm),
        },
    )
    if result.rowcount != 1:
        return None
    return obtener(usuario_id, db, id_contacto)


def eliminar(usuario_id: str, db: Connection, id_contacto: str) -> bool:
    usuario_id = _propios(usuario_id)
    result = db.execute(
        text("DELETE FROM contacto WHERE id_contacto = :id_contacto AND id_usuario = :usuario_id"),
        {"usuario_id": usuario_id, "id_contacto": id_contacto},
    )
    return result.rowcount == 1
