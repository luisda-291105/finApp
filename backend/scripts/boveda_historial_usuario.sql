-- Migración idempotente para tablas de historial creadas antes de guardar el usuario.
SET @agregar_usuario_historial = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = DATABASE() AND table_name = 'credencial_historial'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = DATABASE()
              AND table_name = 'credencial_historial'
              AND column_name = 'usuario_acceso'
        ),
        'ALTER TABLE credencial_historial ADD COLUMN usuario_acceso VARCHAR(255) NOT NULL DEFAULT '''' AFTER id_usuario',
        'SELECT 1'
    )
);
PREPARE finapp_migracion_historial_usuario FROM @agregar_usuario_historial;
EXECUTE finapp_migracion_historial_usuario;
DEALLOCATE PREPARE finapp_migracion_historial_usuario;
