"""Fusiona los usuarios históricos en credencial_historial y elimina la tabla antigua."""

import uuid

from sqlalchemy import text

from app.modules.usuarios.repository import conexion
from app.shared.criptografia import descifrar


def migrar() -> int:
    with conexion() as db:
        existe = db.execute(
            text(
                "SELECT COUNT(*) FROM information_schema.tables "
                "WHERE table_schema=DATABASE() AND table_name=:tabla"
            ),
            {"tabla": "credencial_usuario_historial"},
        ).scalar_one()
        if not existe:
            return 0

        usuarios = db.execute(
            text(
                "SELECT h.id_credencial, h.id_usuario, h.usuario_acceso, h.fecha_guardado, "
                "c.secreto_cifrado FROM credencial_usuario_historial h "
                "JOIN credencial c ON c.id_credencial=h.id_credencial "
                "AND c.id_usuario=h.id_usuario "
                "ORDER BY h.fecha_guardado"
            )
        ).mappings().all()
        migrados = 0
        for usuario in usuarios:
            contrasena = db.execute(
                text(
                    "SELECT contrasena FROM credencial_historial "
                    "WHERE id_credencial=:id AND id_usuario=:usuario "
                    "AND fecha_guardado>=:fecha "
                    "ORDER BY fecha_guardado, id_historial LIMIT 1"
                ),
                {
                    "id": usuario["id_credencial"],
                    "usuario": usuario["id_usuario"],
                    "fecha": usuario["fecha_guardado"],
                },
            ).scalar_one_or_none()
            if contrasena is None:
                contrasena = str(usuario["secreto_cifrado"] or "")
                if contrasena.startswith("gcm$"):
                    contrasena = descifrar(contrasena)

            repetido = db.execute(
                text(
                    "SELECT 1 FROM credencial_historial WHERE id_credencial=:id "
                    "AND id_usuario=:usuario AND usuario_acceso=:nombre "
                    "AND contrasena=:contrasena AND fecha_guardado=:fecha LIMIT 1"
                ),
                {
                    "id": usuario["id_credencial"],
                    "usuario": usuario["id_usuario"],
                    "nombre": usuario["usuario_acceso"],
                    "contrasena": contrasena,
                    "fecha": usuario["fecha_guardado"],
                },
            ).first()
            if repetido:
                continue

            db.execute(
                text(
                    "INSERT INTO credencial_historial "
                    "(id_historial,id_credencial,id_usuario,usuario_acceso,contrasena,fecha_guardado) "
                    "VALUES (:historial,:id,:usuario,:nombre,:contrasena,:fecha)"
                ),
                {
                    "historial": str(uuid.uuid4()),
                    "id": usuario["id_credencial"],
                    "usuario": usuario["id_usuario"],
                    "nombre": usuario["usuario_acceso"],
                    "contrasena": contrasena,
                    "fecha": usuario["fecha_guardado"],
                },
            )
            migrados += 1

        db.execute(text("DROP TABLE credencial_usuario_historial"))
        return migrados


if __name__ == "__main__":
    print(f"Snapshots unificados: {migrar()}")
