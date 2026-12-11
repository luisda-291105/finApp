CREATE TABLE usuario (
    id_usuario VARCHAR(36) NOT NULL,
    contrasena VARCHAR(255) NOT NULL,
    correo VARCHAR(255) NULL,
    fecha_creacion DATE NOT NULL,
    google_subject VARCHAR(255) NULL,
    nombre VARCHAR(100) NOT NULL,
    telefono VARCHAR(30) NULL,
    telegram_chat_id VARCHAR(64) NULL,
    telegram_username VARCHAR(100) NULL,
    PRIMARY KEY (id_usuario),
    UNIQUE KEY uq_usuario_nombre (nombre),
    UNIQUE KEY uq_usuario_correo (correo),
    UNIQUE KEY uq_usuario_telefono (telefono),
    UNIQUE KEY uq_usuario_google_subject (google_subject),
    UNIQUE KEY uq_usuario_telegram_chat_id (telegram_chat_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
