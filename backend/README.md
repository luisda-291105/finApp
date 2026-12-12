# finApp backend

Backend FastAPI nuevo para finApp.

En bases de datos existentes, aplicar las migraciones `scripts/boveda_imagen_texto.sql`,
`scripts/boveda_historial_contrasenas.sql` y `scripts/boveda_historial_usuario.sql`
`scripts/boveda_historial_usuario.sql` antes de usar el historial. Para instalaciones
que ya crearon `credencial_usuario_historial`, ejecuta
`.venv/Scripts/python.exe -m scripts.migrar_historial_usuarios` para fusionar sus filas.
Ejecuta también `scripts/boveda_eliminar_ip.sql` en bases de datos existentes antes
de desplegar la versión que conserva solo el dominio en las credenciales.

```bash
cd backend
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe run.py
```
El backend queda preconfigurado en `127.0.0.1:8085` (variables `HOST` y `PORT` en `.env`, alineado con el proxy de Vite). También puede iniciarse con `.venv\Scripts\python.exe -m app.main`.

Al iniciar, el backend crea con `CREATE TABLE IF NOT EXISTS` las tablas base que falten (`usuario`, `contacto`, `contacto_relacion`, `contacto_historial`, `credencial` y `credencial_historial`). La base de datos indicada por `DATABASE_URL` debe existir y estar disponible. La inicialización migra los teléfonos de contactos a arreglos JSON en `contacto.telefono` y elimina la antigua columna `telefono_norm`; los valores históricos que no se puedan validar se conservan para evitar pérdida de datos.
Si `contacto_historial` ya existía sin clave foránea, el inicio la añade automáticamente cuando no hay historiales huérfanos. Si los hay, conserva los registros y registra una advertencia; revisa `scripts/contactos_historial_fk.sql` para resolverlos y aplicar el vínculo.

Documentación interactiva disponible al iniciar el servidor:
- Swagger UI: `http://127.0.0.1:8085/docs`
- ReDoc: `http://127.0.0.1:8085/redoc`
- Esquema OpenAPI: `http://127.0.0.1:8085/openapi.json`
Ejecuta `scripts/boveda_eliminar_imagen_binaria.sql` para quitar las columnas `imagen_data` e `imagen_tipo`; las URLs permanecen en `imagen_url`.
Ejecuta `scripts/boveda_eliminar_credencial_etiqueta.sql` en bases existentes para quitar la tabla `credencial_etiqueta`.
Si `GET /credencial` responde que la tabla no existe, ejecuta `scripts/boveda_crear_tablas.sql` para crear las tablas actuales de credenciales e historial.
Ejecuta `scripts/contactos_eliminar_etiquetas.sql` en bases existentes para quitar `contacto_etiqueta` y `etiqueta`; las relaciones se gestionan con `contacto_relacion`.
