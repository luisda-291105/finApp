CREATE TABLE IF NOT EXISTS movimientos_contables (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    usuario_id VARCHAR(36) NOT NULL,
    fecha DATE NOT NULL,
    valor BIGINT UNSIGNED NOT NULL,
    descripcion VARCHAR(255) NOT NULL,
    nota TEXT NULL,
    referencia VARCHAR(150) NULL,
    tipo VARCHAR(30) NOT NULL,
    ambito VARCHAR(30) NOT NULL,
    categoria VARCHAR(100) NULL,
    medio_pago VARCHAR(100) NULL,
    tercero_id BIGINT UNSIGNED NULL,
    tarifa_iva DECIMAL(5, 2) NULL,
    retencion BIGINT UNSIGNED NULL,
    adjunto VARCHAR(2048) NULL,
    creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    anulado_en DATETIME NULL,
    motivo_anulacion TEXT NULL,
    recuperado_en DATETIME NULL,

    PRIMARY KEY (id),
    INDEX idx_movimientos_usuario_fecha (usuario_id, fecha),
    INDEX idx_movimientos_usuario_tipo_fecha (usuario_id, tipo, fecha),
    INDEX idx_movimientos_usuario_referencia (usuario_id, referencia),
    INDEX idx_movimientos_usuario_anulado (usuario_id, anulado_en),
    INDEX idx_movimientos_tercero_usuario (tercero_id, usuario_id),
    CONSTRAINT chk_movimientos_valor_positivo CHECK (valor > 0),
    CONSTRAINT fk_movimientos_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuario (id_usuario) ON DELETE RESTRICT,
    CONSTRAINT fk_movimientos_tercero_usuario FOREIGN KEY (tercero_id, usuario_id)
        REFERENCES tercero (id, usuario_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
