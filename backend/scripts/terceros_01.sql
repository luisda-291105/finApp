CREATE TABLE IF NOT EXISTS tercero (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    usuario_id VARCHAR(36) NOT NULL,
    nombre VARCHAR(255) NOT NULL,
    tipo_documento VARCHAR(30) NOT NULL,
    numero_documento VARCHAR(30) NOT NULL,
    digito_verificacion TINYINT UNSIGNED NULL,
    tipo VARCHAR(30) NOT NULL,
    correo VARCHAR(254) NULL,
    telefono VARCHAR(30) NULL,
    direccion VARCHAR(255) NULL,
    regimen VARCHAR(100) NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_tercero_usuario_documento (
        usuario_id, tipo_documento, numero_documento
    ),
    UNIQUE KEY uq_tercero_id_usuario (id, usuario_id),
    INDEX idx_tercero_usuario_nombre (usuario_id, nombre),
    INDEX idx_tercero_usuario_correo (usuario_id, correo),
    CONSTRAINT chk_tercero_digito_verificacion CHECK (
        digito_verificacion IS NULL OR digito_verificacion <= 9
    ),
    CONSTRAINT chk_tercero_dv_solo_nit CHECK (
        tipo_documento = 'nit' OR digito_verificacion IS NULL
    ),
    CONSTRAINT fk_tercero_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuario (id_usuario) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
