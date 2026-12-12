-- Ejecutar en instalaciones existentes: la URL permanece en imagen_url.
ALTER TABLE credencial
    DROP COLUMN imagen_data,
    DROP COLUMN imagen_tipo;
