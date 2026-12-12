-- Ejecutar en instalaciones existentes antes de desplegar la version sin IP.
-- Conserva las IP existentes como dominio cuando la credencial no tiene dominio.
UPDATE credencial
SET dominio = ip
WHERE (dominio IS NULL OR dominio = '')
  AND ip IS NOT NULL
  AND ip <> '';

ALTER TABLE credencial
    DROP COLUMN ip;
