CREATE TABLE IF NOT EXISTS bolsillo (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    usuario_id VARCHAR(36) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    tipo ENUM('AHORRO', 'COBRO', 'DEUDA') NOT NULL,
    meta BIGINT UNSIGNED NULL,
    fecha_objetivo DATE NULL,
    contraparte VARCHAR(150) NULL,
    acreedor VARCHAR(150) NULL,
    id_contacto VARCHAR(36) NULL,
    id_tercero BIGINT UNSIGNED NULL,
    monto_original BIGINT UNSIGNED NULL,
    saldo_pendiente BIGINT UNSIGNED NULL,
    fecha_vencimiento DATE NULL,
    monto_cuota BIGINT UNSIGNED NULL,
    tasa_interes DECIMAL(8, 4) NULL,
    cuotas_programadas INT UNSIGNED NULL,
    moneda CHAR(3) NOT NULL DEFAULT 'COP',
    creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_bolsillo_usuario_id (usuario_id, id),
    INDEX idx_bolsillo_usuario_tipo (usuario_id, tipo),
    CONSTRAINT chk_bolsillo_saldo CHECK (saldo_pendiente IS NULL OR saldo_pendiente <= monto_original),
    CONSTRAINT fk_bolsillo_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuario (id_usuario) ON DELETE RESTRICT,
    CONSTRAINT fk_bolsillo_contacto FOREIGN KEY (id_contacto)
        REFERENCES contacto (id_contacto) ON DELETE SET NULL,
    CONSTRAINT fk_bolsillo_tercero FOREIGN KEY (id_tercero, usuario_id)
        REFERENCES tercero (id, usuario_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS movimiento_bolsillo (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_bolsillo BIGINT UNSIGNED NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    id_movimiento_contable BIGINT UNSIGNED NULL,
    fecha DATE NOT NULL,
    tipo ENUM('INGRESO', 'EGRESO') NOT NULL,
    monto BIGINT UNSIGNED NOT NULL,
    descripcion VARCHAR(255) NULL,
    creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_movimiento_bolsillo_usuario_fecha (usuario_id, id_bolsillo, fecha),
    CONSTRAINT chk_movimiento_bolsillo_monto CHECK (monto > 0),
    CONSTRAINT fk_movimiento_bolsillo_bolsillo FOREIGN KEY (usuario_id, id_bolsillo)
        REFERENCES bolsillo (usuario_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_movimiento_bolsillo_contable FOREIGN KEY (id_movimiento_contable)
        REFERENCES movimientos_contables (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
