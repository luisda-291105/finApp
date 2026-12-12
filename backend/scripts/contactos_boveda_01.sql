-- Ejecutar primero y solo en MySQL 3307.
-- Respaldo obligatorio: mysqldump finapp contacto contacto_relacion credencial credencial_historial ...

CREATE TABLE IF NOT EXISTS contacto (
    id_contacto VARCHAR(36) NOT NULL,
    id_usuario VARCHAR(36) NOT NULL,
    nombre VARCHAR(100) NOT NULL DEFAULT '',
    telefono JSON NULL,
    correo VARCHAR(500) NULL,
    nota VARCHAR(500) NULL,
    cargo VARCHAR(150) NULL,
    empresa VARCHAR(150) NULL,
    origen VARCHAR(255) NULL,
    correo_origen VARCHAR(254) NULL,
    foto_tipo VARCHAR(32) NULL,
    foto_data LONGBLOB NULL,
    foto_url VARCHAR(2048) NULL,
    falta_nombre BOOLEAN NOT NULL DEFAULT FALSE,
    falta_telefono BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id_contacto),
    INDEX idx_contacto_usuario (id_usuario),
    INDEX idx_contacto_usuario_nombre (id_usuario, nombre),
    INDEX idx_contacto_usuario_correo (id_usuario, correo),
    CONSTRAINT ck_contacto_relacion CHECK (CHAR_LENGTH(COALESCE(nombre, '')) <= 100),
    CONSTRAINT fk_contacto_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS contacto_relacion (
    id_relacion VARCHAR(36) NOT NULL,
    id_usuario VARCHAR(36) NOT NULL,
    id_origen VARCHAR(36) NOT NULL,
    id_destino VARCHAR(36) NOT NULL,
    tipo VARCHAR(40) NOT NULL,
    PRIMARY KEY (id_relacion),
    UNIQUE INDEX uq_contacto_relacion (id_usuario, id_origen, id_destino),
    INDEX idx_contacto_relacion_destino (id_usuario, id_destino),
    CONSTRAINT ck_contacto_relacion_distinta CHECK (id_origen <> id_destino),
    CONSTRAINT fk_contacto_relacion_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario),
    CONSTRAINT fk_contacto_relacion_origen FOREIGN KEY (id_origen) REFERENCES contacto(id_contacto) ON DELETE CASCADE,
    CONSTRAINT fk_contacto_relacion_destino FOREIGN KEY (id_destino) REFERENCES contacto(id_contacto) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS contacto_historial (
    id_historial VARCHAR(36) NOT NULL,
    id_contacto VARCHAR(36) NOT NULL,
    id_usuario VARCHAR(36) NOT NULL,
    nombre VARCHAR(255) NULL,
    telefono VARCHAR(255) NULL,
    correo VARCHAR(500) NULL,
    cargo VARCHAR(150) NULL,
    empresa VARCHAR(150) NULL,
    nota TEXT NULL,
    fecha_guardado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_historial),
    INDEX idx_contacto_historial_contacto (id_contacto, id_usuario, fecha_guardado),
    CONSTRAINT fk_contacto_historial_contacto FOREIGN KEY (id_contacto)
        REFERENCES contacto(id_contacto) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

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
