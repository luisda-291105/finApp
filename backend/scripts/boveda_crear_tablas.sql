-- Crear las tablas vigentes de credenciales en instalaciones que no las tienen.
CREATE TABLE IF NOT EXISTS credencial (
    id_credencial VARCHAR(36) NOT NULL,
    id_usuario VARCHAR(36) NOT NULL,
    titulo VARCHAR(255) NULL,
    nombre VARCHAR(255) NULL,
    dominio VARCHAR(255) NULL,
    recurso VARCHAR(255) NOT NULL DEFAULT '',
    usuario_acceso VARCHAR(255) NULL,
    descripcion VARCHAR(500) NULL,
    secreto_cifrado VARCHAR(4096) NOT NULL,
    imagen_url MEDIUMTEXT NULL,
    falta_titulo BOOLEAN NOT NULL DEFAULT FALSE,
    falta_contrasena BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id_credencial),
    INDEX idx_credencial_usuario (id_usuario),
    INDEX idx_credencial_usuario_recurso (id_usuario, recurso),
    INDEX idx_credencial_usuario_titulo (id_usuario, titulo),
    UNIQUE INDEX uq_credencial_usuario_recurso_usuario (id_usuario, recurso, usuario_acceso),
    CONSTRAINT fk_credencial_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS credencial_historial (
    id_historial VARCHAR(36) NOT NULL,
    id_credencial VARCHAR(36) NOT NULL,
    id_usuario VARCHAR(36) NOT NULL,
    usuario_acceso VARCHAR(255) NOT NULL DEFAULT '',
    contrasena VARCHAR(4096) NOT NULL,
    fecha_guardado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_historial),
    INDEX idx_credencial_historial_usuario_fecha (id_usuario, id_credencial, fecha_guardado),
    CONSTRAINT fk_credencial_historial_credencial FOREIGN KEY (id_credencial) REFERENCES credencial(id_credencial) ON DELETE CASCADE,
    CONSTRAINT fk_credencial_historial_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
