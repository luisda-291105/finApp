-- Ejecutar en instalaciones existentes para admitir imágenes base64 de hasta 2 MB.
ALTER TABLE credencial
    MODIFY COLUMN imagen_url MEDIUMTEXT NULL;
