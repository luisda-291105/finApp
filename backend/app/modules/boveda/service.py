from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection


def coincidencias(usuario_id: str, db: Connection, datos: dict[str, Any]) -> list[dict[str, Any]]:
    recurso = (
        datos.get("recurso") or datos.get("nombre") or datos.get("dominio") or datos.get("ip") or ""
    ).strip()
    usuario = (datos.get("usuario") or "").strip()
    condiciones: list[str] = []
    params: dict[str, Any] = {"usuario_id": usuario_id}
    if recurso:
        condiciones.append("(recurso = :recurso OR nombre = :recurso)")
        params["recurso"] = recurso
    if usuario:
        condiciones.append("usuario_acceso = :usuario")
        params["usuario"] = usuario
    if not condiciones:
        return []
    filas = (
        db.execute(
            text(
                "SELECT * FROM credencial WHERE id_usuario = :usuario_id "
                "AND (:usar_recurso = 0 OR recurso = :recurso OR nombre = :recurso) "
                "AND (:usar_usuario = 0 OR usuario_acceso = :usuario) "
                "ORDER BY recurso, id_credencial"
            ),
            {
                "usuario_id": usuario_id,
                "usar_recurso": int(bool(recurso)),
                "usar_usuario": int(bool(usuario)),
                "recurso": recurso or "",
                "usuario": usuario or "",
            },
        )
        .mappings()
        .all()
    )
    return [dict(row) for row in filas]


def clasificar(usuario_id: str, db: Connection, datos: dict[str, Any]) -> dict[str, Any]:
    filas = coincidencias(usuario_id, db, datos)
    if len(filas) >= 2:
        return {"accion": "ambiguo", "ids": [row["id_credencial"] for row in filas]}
    if not filas:
        return {"accion": "crear"}
    fila = filas[0]
    recurso = (datos.get("recurso") or datos.get("nombre") or datos.get("dominio") or "").strip()
    usuario = (datos.get("usuario") or "").strip()
    mismo_recurso = recurso and (fila.get("recurso") or "").strip() == recurso
    misma_cuenta = usuario and (fila.get("usuario_acceso") or "").strip() == usuario
    if mismo_recurso and misma_cuenta:
        return {"accion": "fusionar", "confianza": "alta", "id": fila["id_credencial"]}
    if mismo_recurso or misma_cuenta:
        return {"accion": "fusionar", "confianza": "revisar", "id": fila["id_credencial"]}
    return {"accion": "sugerir", "confianza": "baja", "id": fila["id_credencial"]}
