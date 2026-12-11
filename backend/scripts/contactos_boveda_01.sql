-- Ejecutar primero y solo en MySQL 3307.
-- Respaldo obligatorio: mysqldump finapp contacto credencial etiqueta_contacto ... 

CREATE TABLE IF NOT EXISTS contacto (
    id_contacto VARCHAR(36) NOT NULL,
    id_usuario VARCHAR(36) NOT NULL,
    nombre VARCHAR(100) NOT NULL DEFAULT '',
    telefono VARCHAR(32) NULL,
    telefono_norm VARCHAR(32) NULL,
    correo VARCHAR(254) NULL,
    nota VARCHAR(500) NULL,
    cargo VARCHAR(150) NULL,
    empresa VARCHAR(150) NULL,
    origen VARCHAR(255) NULL,
    correo_origen VARCHAR(254) NULL,
    foto_tipo VARCHAR(32) NULL,
    foto_data LONGBLOB NULL,
    falta_nombre BOOLEAN NOT NULL DEFAULT FALSE,
    falta_telefono BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id_contacto),
    INDEX idx_contacto_usuario (id_usuario),
    INDEX idx_contacto_usuario_nombre (id_usuario, nombre),
    UNIQUE INDEX uq_contacto_usuario_telefono (id_usuario, telefono_norm),
    INDEX idx_contacto_usuario_correo (id_usuario, correo),
    CONSTRAINT ck_contacto_relacion CHECK (CHAR_LENGTH(COALESCE(nombre, '')) <= 100),
    CONSTRAINT fk_contacto_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS etiqueta (
    id_etiqueta VARCHAR(36) NOT NULL,
    id_usuario VARCHAR(36) NOT NULL,
    nombre VARCHAR(40) NOT NULL,
    categoria VARCHAR(30) NOT NULL,
    modulo VARCHAR(20) NOT NULL,
    fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_etiqueta),
    UNIQUE INDEX uq_etiqueta_usuario_nombre_modulo (id_usuario, nombre, modulo),
    INDEX idx_etiqueta_usuario_modulo (id_usuario, modulo),
    CONSTRAINT fk_etiqueta_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS contacto_etiqueta (
    id_contacto VARCHAR(36) NOT NULL,
    id_etiqueta VARCHAR(36) NOT NULL,
    PRIMARY KEY (id_contacto, id_etiqueta),
    CONSTRAINT fk_contacto_etiqueta_contacto FOREIGN KEY (id_contacto) REFERENCES contacto(id_contacto) ON DELETE CASCADE,
    CONSTRAINT fk_contacto_etiqueta_etiqueta FOREIGN KEY (id_etiqueta) REFERENCES etiqueta(id_etiqueta) ON DELETE CASCADE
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

CREATE TABLE IF NOT EXISTS credencial (
    id_credencial VARCHAR(36) NOT NULL,
    id_usuario VARCHAR(36) NOT NULL,
    titulo VARCHAR(255) NULL,
    nombre VARCHAR(255) NULL,
    dominio VARCHAR(255) NULL,
    ip VARCHAR(45) NULL,
    recurso VARCHAR(255) NOT NULL DEFAULT '',
    usuario_acceso VARCHAR(255) NULL,
    secreto_cifrado VARCHAR(4096) NOT NULL,
    imagen_url VARCHAR(2048) NULL,
    imagen_tipo VARCHAR(32) NULL,
    imagen_data LONGBLOB NULL,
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

CREATE TABLE IF NOT EXISTS credencial_etiqueta (
    id_credencial VARCHAR(36) NOT NULL,
    id_etiqueta VARCHAR(36) NOT NULL,
    PRIMARY KEY (id_credencial, id_etiqueta),
    CONSTRAINT fk_credencial_etiqueta_credencial FOREIGN KEY (id_credencial) REFERENCES credencial(id_credencial) ON DELETE CASCADE,
    CONSTRAINT fk_credencial_etiqueta_etiqueta FOREIGN KEY (id_etiqueta) REFERENCES etiqueta(id_etiqueta) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
