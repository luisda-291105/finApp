"""Inicializa las tablas base de finApp de forma idempotente."""
import logging
import json
import re
from pathlib import Path

from sqlalchemy import text

from app.modules.usuarios.repository import engine
from app.shared.config import BACKEND_DIR
from app.shared.telefonos import normalizar_telefonos

logger = logging.getLogger(__name__)


def inicializar_esquema() -> None:
    """Crea tablas faltantes y migra los teléfonos al arreglo JSON de contacto."""
    rutas = (
        BACKEND_DIR / "scripts" / "create_usuario.sql",
        BACKEND_DIR / "scripts" / "catalogos_01.sql",
        BACKEND_DIR / "scripts" / "terceros_01.sql",
        BACKEND_DIR / "scripts" / "movimientos_contables_01.sql",
        BACKEND_DIR / "scripts" / "contactos_boveda_01.sql",
        BACKEND_DIR / "scripts" / "bolsillos_01.sql",
        BACKEND_DIR / "scripts" / "instruments_01.sql",
    )
    with engine.begin() as db:
        columnas_movimientos = {
            fila[0]
            for fila in db.execute(
                text(
                    "SELECT COLUMN_NAME FROM information_schema.columns "
                    "WHERE table_schema = DATABASE() AND table_name = 'movimientos_contables'"
                )
            ).all()
        }
        # El esquema anterior usaba otras columnas; CREATE TABLE IF NOT EXISTS no lo migraba.
        if columnas_movimientos and "fecha" not in columnas_movimientos:
            total = int(
                db.execute(
                    text("SELECT COUNT(*) FROM movimientos_contables")
                ).scalar_one()
            )
            if total == 0:
                db.exec_driver_sql("DROP TABLE movimientos_contables")
            else:
                logger.warning(
                    "No se migró movimientos_contables: conserva %s filas del esquema anterior.",
                    total,
                )

        for ruta in rutas:
            contenido = ruta.read_text(encoding="utf-8")
            for sentencia in contenido.split(";"):
                if sentencia.strip():
                    db.exec_driver_sql(sentencia)

        columnas_movimientos = {
            fila[0]
            for fila in db.execute(
                text(
                    "SELECT COLUMN_NAME FROM information_schema.columns "
                    "WHERE table_schema = DATABASE() AND table_name = 'movimientos_contables'"
                )
            ).all()
        }
        if "recuperado_en" not in columnas_movimientos:
            db.exec_driver_sql(
                "ALTER TABLE movimientos_contables ADD COLUMN recuperado_en DATETIME NULL"
            )
        if "id_bolsillo" not in columnas_movimientos:
            db.exec_driver_sql(
                "ALTER TABLE movimientos_contables ADD COLUMN id_bolsillo BIGINT UNSIGNED NULL"
            )
        indice_movimiento_bolsillo = db.execute(
            text(
                "SELECT 1 FROM information_schema.statistics "
                "WHERE table_schema = DATABASE() AND table_name = 'movimientos_contables' "
                "AND index_name = 'idx_movimientos_usuario_bolsillo' LIMIT 1"
            )
        ).first()
        if indice_movimiento_bolsillo is None:
            db.exec_driver_sql(
                "CREATE INDEX idx_movimientos_usuario_bolsillo "
                "ON movimientos_contables (usuario_id, id_bolsillo)"
            )
        fk_movimiento_bolsillo = db.execute(
            text(
                "SELECT 1 FROM information_schema.key_column_usage "
                "WHERE table_schema = DATABASE() AND table_name = 'movimientos_contables' "
                "AND column_name = 'id_bolsillo' AND referenced_table_name = 'bolsillo' LIMIT 1"
            )
        ).first()
        if fk_movimiento_bolsillo is None:
            db.exec_driver_sql(
                "ALTER TABLE movimientos_contables ADD CONSTRAINT fk_movimientos_bolsillo "
                "FOREIGN KEY (id_bolsillo) REFERENCES bolsillo (id) ON DELETE RESTRICT"
            )

        columnas_movimiento_bolsillo = {
            fila[0]
            for fila in db.execute(
                text(
                    "SELECT COLUMN_NAME FROM information_schema.columns "
                    "WHERE table_schema = DATABASE() AND table_name = 'movimiento_bolsillo'"
                )
            ).all()
        }
        if "id_movimiento_contable" not in columnas_movimiento_bolsillo:
            db.exec_driver_sql(
                "ALTER TABLE movimiento_bolsillo "
                "ADD COLUMN id_movimiento_contable BIGINT UNSIGNED NULL"
            )

        columnas_bolsillo = {
            fila[0]
            for fila in db.execute(
                text(
                    "SELECT COLUMN_NAME FROM information_schema.columns "
                    "WHERE table_schema = DATABASE() AND table_name = 'bolsillo'"
                )
            ).all()
        }
        if "id_contacto" not in columnas_bolsillo:
            db.exec_driver_sql("ALTER TABLE bolsillo ADD COLUMN id_contacto VARCHAR(36) NULL")
        if "id_tercero" not in columnas_bolsillo:
            db.exec_driver_sql("ALTER TABLE bolsillo ADD COLUMN id_tercero BIGINT UNSIGNED NULL")
        for nombre_fk, columna, tabla, destino, borrado in (
            ("fk_bolsillo_contacto", "id_contacto", "contacto", "id_contacto", "SET NULL"),
            ("fk_bolsillo_tercero", "id_tercero", "tercero", "id", "RESTRICT"),
        ):
            existe_fk = db.execute(
                text(
                    "SELECT 1 FROM information_schema.table_constraints "
                    "WHERE table_schema = DATABASE() AND table_name = 'bolsillo' "
                    "AND constraint_name = :nombre AND constraint_type = 'FOREIGN KEY' LIMIT 1"
                ),
                {"nombre": nombre_fk},
            ).first()
            if existe_fk is None:
                if columna == "id_tercero":
                    db.exec_driver_sql(
                        f"ALTER TABLE bolsillo ADD CONSTRAINT {nombre_fk} "
                        "FOREIGN KEY (id_tercero, usuario_id) REFERENCES tercero (id, usuario_id) "
                        f"ON DELETE {borrado}"
                    )
                else:
                    db.exec_driver_sql(
                        f"ALTER TABLE bolsillo ADD CONSTRAINT {nombre_fk} "
                        f"FOREIGN KEY ({columna}) REFERENCES {tabla} ({destino}) "
                        f"ON DELETE {borrado}"
                    )

        columnas_contacto = {
            fila[0]
            for fila in db.execute(
                text(
                    "SELECT COLUMN_NAME FROM information_schema.columns "
                    "WHERE table_schema = DATABASE() AND table_name = 'contacto'"
                )
            ).all()
        }
        if "foto_url" not in columnas_contacto:
            db.exec_driver_sql(
                "ALTER TABLE contacto ADD COLUMN foto_url VARCHAR(2048) NULL"
            )

        indices_telefono_norm = db.execute(
            text(
                "SELECT DISTINCT index_name FROM information_schema.statistics "
                "WHERE table_schema = DATABASE() AND table_name = 'contacto' "
                "AND column_name = 'telefono_norm' AND index_name <> 'PRIMARY'"
            )
        ).scalars().all()
        for nombre_indice in indices_telefono_norm:
            indice_seguro = str(nombre_indice).replace("`", "``")
            db.exec_driver_sql(f"ALTER TABLE contacto DROP INDEX `{indice_seguro}`")

        columnas = {
            fila[0]: fila[1]
            for fila in db.execute(
                text(
                    "SELECT column_name, data_type FROM information_schema.columns "
                    "WHERE table_schema = DATABASE() AND table_name = 'contacto'"
                )
            ).all()
        }
        if "telefono_norm" in columnas:
            db.exec_driver_sql("ALTER TABLE contacto DROP COLUMN telefono_norm")

        if columnas.get("telefono", "").lower() != "json":
            registros = db.execute(
                text("SELECT id_contacto, telefono FROM contacto WHERE telefono IS NOT NULL")
            ).mappings().all()
            for registro in registros:
                valor = registro["telefono"]
                try:
                    ya_array = json.loads(valor) if isinstance(valor, str) else valor
                except (TypeError, json.JSONDecodeError):
                    ya_array = None
                if isinstance(ya_array, list):
                    telefonos = ya_array
                else:
                    try:
                        normalizados, _ = normalizar_telefonos(str(valor))
                        telefonos = normalizados.split(", ") if normalizados else []
                    except ValueError:
                        # Mantiene valores antiguos que no se pueden validar para que no se pierdan.
                        telefonos = [parte.strip() for parte in re.split(r"[,;\n]+", str(valor)) if parte.strip()]
                db.execute(
                    text("UPDATE contacto SET telefono = :telefono WHERE id_contacto = :id_contacto"),
                    {
                        "telefono": json.dumps(telefonos, ensure_ascii=False),
                        "id_contacto": registro["id_contacto"],
                    },
                )
            db.exec_driver_sql("ALTER TABLE contacto MODIFY COLUMN telefono JSON NULL")

        longitudes_historial = db.execute(
            text(
                "SELECT character_maximum_length FROM information_schema.columns "
                "WHERE table_schema = DATABASE() AND table_name = 'contacto_historial' "
                "AND column_name = 'telefono'"
            )
        ).scalar()
        if (longitudes_historial or 0) < 255:
            db.exec_driver_sql(
                "ALTER TABLE contacto_historial MODIFY COLUMN telefono VARCHAR(255) NULL"
            )

        for tabla in ("contacto", "contacto_historial"):
            longitud_correo = db.execute(
                text(
                    "SELECT character_maximum_length FROM information_schema.columns "
                    "WHERE table_schema = DATABASE() AND table_name = :tabla "
                    "AND column_name = 'correo'"
                ),
                {"tabla": tabla},
            ).scalar()
            if (longitud_correo or 0) < 500:
                db.exec_driver_sql(
                    f"ALTER TABLE {tabla} MODIFY COLUMN correo VARCHAR(500) NULL"
                )

        vinculo_historial = db.execute(
            text(
                "SELECT 1 FROM information_schema.key_column_usage "
                "WHERE table_schema = DATABASE() AND table_name = 'contacto_historial' "
                "AND column_name = 'id_contacto' AND referenced_table_name = 'contacto' LIMIT 1"
            )
        ).first()
        if vinculo_historial is None:
            huerfanos = int(
                db.execute(
                    text(
                        "SELECT COUNT(*) FROM contacto_historial h "
                        "LEFT JOIN contacto c ON c.id_contacto = h.id_contacto "
                        "WHERE c.id_contacto IS NULL"
                    )
                ).scalar_one()
            )
            if huerfanos == 0:
                db.exec_driver_sql(
                    "ALTER TABLE contacto_historial "
                    "ADD CONSTRAINT fk_contacto_historial_contacto "
                    "FOREIGN KEY (id_contacto) REFERENCES contacto(id_contacto) ON DELETE CASCADE"
                )
            else:
                logger.warning(
                    "No se añadió la clave foránea de contacto_historial: "
                    "%s filas no tienen un contacto asociado.",
                    huerfanos,
                )
