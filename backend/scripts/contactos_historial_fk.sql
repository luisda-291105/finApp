-- Verifica que no existan filas huérfanas antes de aplicar esta migración.
SELECT h.id_historial, h.id_contacto
FROM contacto_historial h
LEFT JOIN contacto c ON c.id_contacto = h.id_contacto
WHERE c.id_contacto IS NULL;

-- Si la consulta anterior no devuelve filas, conecta el historial y propaga borrados.
ALTER TABLE contacto_historial
    ADD CONSTRAINT fk_contacto_historial_contacto
    FOREIGN KEY (id_contacto) REFERENCES contacto(id_contacto) ON DELETE CASCADE;
