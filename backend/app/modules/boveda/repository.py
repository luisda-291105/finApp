import uuid
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.shared.busqueda import escapar_contains, limitar_resultados
from app.shared.criptografia import descifrar


def _propios(usuario_id: str) -> str:
    return usuario_id


def obtener(usuario_id: str, db: Connection, id_credencial: str) -> dict[str, Any] | None:
    usuario_id = _propios(usuario_id)
    row = (
        db.execute(
            text("SELECT * FROM credencial WHERE id_credencial = :id AND id_usuario = :usuario_id"),
            {"id": id_credencial, "usuario_id": usuario_id},
        )
        .mappings()
        .first()
    )
    return dict(row) if row else None


def registrar_historial(
    usuario_id: str,
    db: Connection,
    id_credencial: str,
    usuario_acceso: str,
    contrasena: str,
) -> None:
    db.execute(
        text(
            "INSERT INTO credencial_historial "
            "(id_historial,id_credencial,id_usuario,usuario_acceso,contrasena) "
            "VALUES (:id_historial,:id_credencial,:id_usuario,:usuario_acceso,:contrasena)"
        ),
        {
            "id_historial": str(uuid.uuid4()),
            "id_credencial": id_credencial,
            "id_usuario": usuario_id,
            "usuario_acceso": usuario_acceso,
            "contrasena": contrasena,
        },
    )


def listar_historial(
    usuario_id: str, db: Connection, id_credencial: str
) -> list[dict[str, Any]]:
    filas = (
        db.execute(
            text(
                "SELECT h.id_historial, h.usuario_acceso, h.contrasena, h.fecha_guardado "
                "FROM credencial_historial h "
                "JOIN credencial c ON c.id_credencial = h.id_credencial "
                "WHERE h.id_credencial=:id AND h.id_usuario=:usuario_id "
                "AND c.id_usuario=:usuario_id "
                "ORDER BY h.fecha_guardado DESC, h.id_historial DESC"
            ),
            {"id": id_credencial, "usuario_id": usuario_id},
        )
        .mappings()
        .all()
    )
    return [dict(fila) for fila in filas]


def listar(usuario_id: str, db: Connection, faltantes: bool = False) -> list[dict[str, Any]]:
    usuario_id = _propios(usuario_id)
    sql = "SELECT * FROM credencial WHERE id_usuario = :usuario_id"
    params: dict[str, Any] = {"usuario_id": usuario_id}
    if faltantes:
        sql += " AND (falta_titulo = 1 OR falta_contrasena = 1)"
    sql += " ORDER BY COALESCE(titulo,nombre,recurso), id_credencial"
    filas = db.execute(text(sql), params).mappings().all()
    return [dict(row) for row in filas]


def buscar(usuario_id: str, db: Connection, termino: str, limit: int = 50) -> list[dict[str, Any]]:
    usuario_id = _propios(usuario_id)
    termino = escapar_contains(termino, longitud_minima=1)
    filas = (
        db.execute(
            text(
                """
            SELECT * FROM credencial
            WHERE id_usuario = :usuario_id
              AND (titulo LIKE :termino ESCAPE '\\\\'
               OR recurso LIKE :termino ESCAPE '\\\\'
               OR usuario_acceso LIKE :termino ESCAPE '\\\\'
               OR dominio LIKE :termino ESCAPE '\\\\'
               )
            ORDER BY COALESCE(titulo,nombre,recurso), id_credencial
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


def crear(
    usuario_id: str,
    db: Connection,
    datos: dict[str, Any],
    secreto: str,
    contrasena_presente: bool = True,
) -> dict[str, Any]:
    usuario_id = _propios(usuario_id)
    titulo = datos.get("titulo")
    nombre = datos.get("nombre")
    recurso = datos.get("recurso") or nombre or datos.get("dominio") or ""
    usuario_acceso = datos.get("usuario")
    if not any((titulo, usuario_acceso, secreto)):
        raise ValueError("Se requiere titulo, usuario o contraseña.")
    id_credencial = str(uuid.uuid4())
    db.execute(
        text(
            """
            INSERT INTO credencial
            (id_credencial,id_usuario,titulo,nombre,dominio,recurso,
             usuario_acceso,descripcion,secreto_cifrado,imagen_url,falta_titulo,falta_contrasena)
            VALUES
            (:id,:usuario,:titulo,:nombre,:dominio,:recurso,
             :usuario_acceso,:descripcion,:secreto,:imagen_url,:falta_titulo,:falta_contrasena)
            """
        ),
        {
            "id": id_credencial,
            "usuario": usuario_id,
            "titulo": titulo,
            "nombre": nombre,
            "dominio": datos.get("dominio"),
            "recurso": recurso,
            "usuario_acceso": usuario_acceso,
            "descripcion": datos.get("descripcion"),
            "secreto": secreto,
            "imagen_url": datos.get("imagen"),
            "falta_titulo": not bool(titulo),
            "falta_contrasena": not contrasena_presente,
        },
    )
    if usuario_acceso or secreto:
        registrar_historial(
            usuario_id,
            db,
            id_credencial,
            str(usuario_acceso or ""),
            secreto,
        )
    return obtener(usuario_id, db, id_credencial) or {}


def actualizar(
    usuario_id: str, db: Connection, id_credencial: str, datos: dict[str, Any], secreto: str | None
) -> dict[str, Any] | None:
    usuario_id = _propios(usuario_id)
    actual = obtener(usuario_id, db, id_credencial)
    if actual is None:
        return None
    combinado = {**actual, **datos}
    titulo = combinado.get("titulo")
    nombre = combinado.get("nombre")
    dominio = combinado.get("dominio")
    recurso = datos.get("recurso") or nombre or dominio or combinado.get("recurso") or ""
    usuario_acceso = (
        combinado.get("usuario")
        if "usuario" in datos
        else combinado.get("usuario_acceso")
    )
    almacenada = str(actual.get("secreto_cifrado") or "")
    contrasena_actual = descifrar(almacenada) if almacenada.startswith("gcm$") else almacenada
    secreto_final = secreto if secreto is not None else almacenada
    usuario_actual = str(actual.get("usuario_acceso") or "")
    usuario_nuevo = str(usuario_acceso or "")
    cambio_usuario = usuario_nuevo != usuario_actual
    cambio_contrasena = secreto is not None and secreto != contrasena_actual
    if cambio_usuario or cambio_contrasena:
        historial = listar_historial(usuario_id, db, id_credencial)
        if (
            (usuario_actual or contrasena_actual)
            and (
                not historial
                or historial[0].get("usuario_acceso") != usuario_actual
                or historial[0].get("contrasena") != contrasena_actual
            )
        ):
            registrar_historial(
                usuario_id, db, id_credencial, usuario_actual, contrasena_actual
            )
    result = db.execute(
        text(
            """
            UPDATE credencial SET
                titulo=:titulo,nombre=:nombre,dominio=:dominio,recurso=:recurso,
                usuario_acceso=:usuario_acceso,descripcion=:descripcion,secreto_cifrado=:secreto,
                imagen_url=:imagen_url,
                falta_titulo=:falta_titulo,falta_contrasena=:falta_contrasena,
                fecha_actualizacion=CURRENT_TIMESTAMP
            WHERE id_credencial=:id AND id_usuario=:usuario_id
            """
        ),
        {
            "id": id_credencial,
            "usuario_id": usuario_id,
            "titulo": titulo,
            "nombre": nombre,
            "dominio": dominio,
            "recurso": recurso,
            "usuario_acceso": usuario_acceso,
            "descripcion": combinado.get("descripcion"),
            "secreto": secreto_final,
            "imagen_url": (
                combinado.get("imagen")
                if "imagen" in datos
                else combinado.get("imagen_url")
            ),
            "falta_titulo": not bool(titulo),
            "falta_contrasena": not bool(secreto_final),
        },
    )
    if result.rowcount != 1:
        return None
    return obtener(usuario_id, db, id_credencial)


def eliminar(usuario_id: str, db: Connection, id_credencial: str) -> bool:
    usuario_id = _propios(usuario_id)
    result = db.execute(
        text("DELETE FROM credencial WHERE id_credencial=:id AND id_usuario=:usuario_id"),
        {"id": id_credencial, "usuario_id": usuario_id},
    )
    return result.rowcount == 1
