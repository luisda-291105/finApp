-- Ejecutar en MySQL 3307 para habilitar imágenes de contacto por URL.
ALTER TABLE contacto ADD COLUMN foto_url VARCHAR(2048) NULL AFTER foto_data;
