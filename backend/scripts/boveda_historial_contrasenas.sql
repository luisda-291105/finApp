-- Ejecutar en instalaciones existentes para habilitar el historial de contraseñas.
CREATE TABLE IF NOT EXISTS credencial_historial (
    id_historial VARCHAR(36) NOT NULL,
    id_credencial VARCHAR(36) NOT NULL,
    id_usuario VARCHAR(36) NOT NULL,
    usuario_acceso VARCHAR(255) NOT NULL DEFAULT '',
    contrasena VARCHAR(4096) NOT NULL,
    fecha_guardado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_historial),
    INDEX idx_credencial_historial_usuario_fecha (id_usuario, id_credencial, fecha_guardado),
    CONSTRAINT fk_credencial_historial_credencial
        FOREIGN KEY (id_credencial) REFERENCES credencial(id_credencial) ON DELETE CASCADE,
    CONSTRAINT fk_credencial_historial_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
