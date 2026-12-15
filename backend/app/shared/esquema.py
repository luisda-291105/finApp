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
