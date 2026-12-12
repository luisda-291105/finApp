import json
import uuid
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.shared.busqueda import escapar_contains, limitar_resultados
from app.shared.telefonos import (
    informacion_telefonos,
    normalizar_telefonos,
    serializar_telefonos,
)


def _contacto_con_telefonos(datos: dict[str, Any]) -> dict[str, Any]:
    almacenados = datos.get("telefono")
    if isinstance(almacenados, str):
        try:
            decodificados = json.loads(almacenados)
            if isinstance(decodificados, list):
                almacenados = decodificados
        except (TypeError, json.JSONDecodeError):
            pass
    if isinstance(almacenados, list):
        datos["telefono"] = ", ".join(str(numero) for numero in almacenados if numero) or None
    try:
        datos["telefonos_info"] = informacion_telefonos(datos.get("telefono"))
    except ValueError:
        # Los registros históricos inválidos siguen apareciendo para poder corregirlos.
        datos["telefonos_info"] = []
    return datos


def _asegurar_tabla_historial(db: Connection) -> None:
    db.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS contacto_historial (
                id_historial VARCHAR(36) PRIMARY KEY,
                id_contacto VARCHAR(36) NOT NULL,
                id_usuario VARCHAR(36) NOT NULL,
                nombre VARCHAR(255) NULL,
                telefono VARCHAR(255) NULL,
                correo VARCHAR(254) NULL,
                cargo VARCHAR(150) NULL,
                empresa VARCHAR(150) NULL,
                nota TEXT NULL,
                fecha_guardado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_contacto_historial_contacto (id_contacto, id_usuario, fecha_guardado),
                CONSTRAINT fk_contacto_historial_contacto FOREIGN KEY (id_contacto)
                    REFERENCES contacto(id_contacto) ON DELETE CASCADE
            )
            """
        )
    )


def registrar_historial(
    usuario_id: str,
    db: Connection,
    id_contacto: str,
    nombre: str | None,
    telefono: str | None,
    correo: str | None,
    cargo: str | None,
    empresa: str | None,
    nota: str | None,
) -> None:
    _asegurar_tabla_historial(db)
    db.execute(
        text(
            """
            INSERT INTO contacto_historial
                (id_historial, id_contacto, id_usuario, nombre, telefono, correo, cargo, empresa, nota)
            VALUES
                (:id_historial, :id_contacto, :id_usuario, :nombre, :telefono, :correo, :cargo, :empresa, :nota)
            """
        ),
        {
            "id_historial": str(uuid.uuid4()),
            "id_contacto": id_contacto,
            "id_usuario": usuario_id,
            "nombre": nombre,
            "telefono": telefono,
            "correo": correo,
            "cargo": cargo,
            "empresa": empresa,
            "nota": nota,
        },
    )


def listar_historial(
    usuario_id: str, db: Connection, id_contacto: str
) -> list[dict[str, Any]]:
    usuario_id = _propios(usuario_id)
    _asegurar_tabla_historial(db)
    filas = (
        db.execute(
            text(
                """
                SELECT h.id_historial, h.id_contacto, h.nombre, h.telefono,
                       h.correo, h.cargo, h.empresa, h.nota, h.fecha_guardado
                FROM contacto_historial h
                INNER JOIN contacto c ON c.id_contacto = h.id_contacto
                WHERE h.id_contacto = :id_contacto AND c.id_usuario = :usuario_id
                ORDER BY h.fecha_guardado DESC, h.id_historial DESC
                """
            ),
            {"id_contacto": id_contacto, "usuario_id": usuario_id},
        )
        .mappings()
        .all()
    )
    return [dict(fila) for fila in filas]


def _propios(usuario_id: str) -> str:
    return usuario_id


def listar(usuario_id: str, db: Connection, faltantes: bool = False) -> list[dict[str, Any]]:
    usuario_id = _propios(usuario_id)
    sql = "SELECT * FROM contacto WHERE id_usuario = :usuario_id"
    params: dict[str, Any] = {"usuario_id": usuario_id}
    if faltantes:
        sql += " AND (falta_nombre = 1 OR falta_telefono = 1)"
    sql += " ORDER BY nombre, id_contacto"
    return [_contacto_con_telefonos(dict(row)) for row in db.execute(text(sql), params).mappings().all()]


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
               OR REPLACE(REPLACE(REPLACE(REPLACE(telefono, '+', ''), ' ', ''), '\"', ''), ',', '') LIKE :termino ESCAPE '\\\\'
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
    return [_contacto_con_telefonos(dict(row)) for row in filas]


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
    return _contacto_con_telefonos(dict(row)) if row else None


def crear(usuario_id: str, db: Connection, datos: dict[str, Any]) -> dict[str, Any]:
    usuario_id = _propios(usuario_id)
    id_contacto = str(uuid.uuid4())
    telefono, _ = normalizar_telefonos(datos.get("telefono"))
    telefono_json = serializar_telefonos(datos.get("telefono"))
    nombre = datos.get("nombre") or ""
    if not nombre and not telefono_json and not datos.get("correo"):
        raise ValueError("Se requiere al menos nombre, telefono o correo.")
    db.execute(
        text(
            """
            INSERT INTO contacto
            (id_contacto, id_usuario, nombre, telefono, correo, nota,
             cargo, empresa, origen, correo_origen, foto_url, falta_nombre, falta_telefono)
            VALUES
            (:id_contacto, :usuario_id, :nombre, :telefono, :correo, :nota,
             :cargo, :empresa, :origen, :correo_origen, :foto_url, :falta_nombre, :falta_telefono)
            """
        ),
        {
            "id_contacto": id_contacto,
            "usuario_id": usuario_id,
            "nombre": nombre,
            "telefono": telefono_json,
            "correo": datos.get("correo"),
            "nota": datos.get("notas"),
            "cargo": datos.get("cargo"),
            "empresa": datos.get("empresa"),
            "origen": datos.get("origen"),
            "correo_origen": datos.get("correo_origen"),
            "foto_url": datos.get("foto_url"),
            "falta_nombre": not bool(nombre),
            "falta_telefono": not bool(telefono_json),
        },
    )
    registrar_historial(
        usuario_id,
        db,
        id_contacto,
        nombre,
        telefono,
        datos.get("correo"),
        datos.get("cargo"),
        datos.get("empresa"),
        datos.get("notas"),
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
    telefono, _ = normalizar_telefonos(combinado.get("telefono"))
    telefono_json = serializar_telefonos(combinado.get("telefono"))
    nombre = combinado.get("nombre") or ""
    nueva_nota = combinado.get("nota") if "nota" in combinado else combinado.get("notas")
    cambio = (
        (actual.get("nombre") or "") != nombre
        or (actual.get("telefono") or None) != (telefono or None)
        or (actual.get("correo") or None) != (combinado.get("correo") or None)
        or (actual.get("cargo") or None) != (combinado.get("cargo") or None)
        or (actual.get("empresa") or None) != (combinado.get("empresa") or None)
        or (actual.get("nota") or None) != (nueva_nota or None)
    )
    if cambio:
        historial_actual = listar_historial(usuario_id, db, id_contacto)
        ultimo = historial_actual[0] if historial_actual else None
        if (
            ultimo is None
            or (ultimo.get("nombre") or "") != (actual.get("nombre") or "")
            or (ultimo.get("telefono") or None) != (actual.get("telefono") or None)
            or (ultimo.get("correo") or None) != (actual.get("correo") or None)
            or (ultimo.get("cargo") or None) != (actual.get("cargo") or None)
            or (ultimo.get("empresa") or None) != (actual.get("empresa") or None)
            or (ultimo.get("nota") or None) != (actual.get("nota") or None)
        ):
            registrar_historial(
                usuario_id,
                db,
                id_contacto,
                actual.get("nombre"),
                actual.get("telefono"),
                actual.get("correo"),
                actual.get("cargo"),
                actual.get("empresa"),
                actual.get("nota"),
            )
    result = db.execute(
        text(
            """
            UPDATE contacto SET
                nombre = :nombre, telefono = :telefono,
                correo = :correo, nota = :nota, cargo = :cargo, empresa = :empresa,
                origen = :origen, foto_url = :foto_url,
                falta_nombre = :falta_nombre, falta_telefono = :falta_telefono
            WHERE id_contacto = :id_contacto AND id_usuario = :usuario_id
            """
        ),
        {
            "id_contacto": id_contacto,
            "usuario_id": usuario_id,
            "nombre": nombre,
            "telefono": telefono_json,
            "correo": combinado.get("correo"),
            "nota": combinado.get("nota") if "nota" in combinado else combinado.get("notas"),
            "cargo": combinado.get("cargo"),
            "empresa": combinado.get("empresa"),
            "origen": combinado.get("origen"),
            "foto_url": combinado.get("foto_url"),
            "falta_nombre": not bool(nombre),
            "falta_telefono": not bool(telefono_json),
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
