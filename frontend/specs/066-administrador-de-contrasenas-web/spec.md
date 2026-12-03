# 066-web — Diseño del administrador de contraseñas

## Estado

Propuesta complementaria a `../../../finApp-backend/specs/066-administrador-de-contrasenas/spec.md`.

## Objetivo

Definir la experiencia visual del administrador de contraseñas dentro del dashboard de finApp-web: encontrar credenciales propias, reconocer el recurso y realizar sus acciones sin mostrar secretos por accidente. Esta spec cubre diseño e interacción de interfaz; no define implementación ni integración con backend.

## Alcance

- Vista principal con búsqueda, listado y acceso a crear una credencial.
- Formulario visual para crear y editar credenciales.
- Presentación de la contraseña oculta y acción explícita para revelarla.
- Estados de carga, vacío, búsqueda sin resultados y error.
- Importación local desde CSV/XLSX con vista previa y exportación a CSV/XLSX.
- Comportamiento adaptable a escritorio y móvil, accesibilidad y uso del sistema Fluid Glass.

Fuera de alcance: endpoints, persistencia, cifrado, autorización, almacenamiento de imágenes, generación de contraseñas, compartir credenciales, importación directa desde gestores externos y formatos de documento como DOC/DOCX/PDF.

## Usuarios y contexto

La funcionalidad se presenta como una sección del dashboard autenticado, siguiendo su navegación y área de contenido actuales. El diseño no debe sugerir que una credencial es compartida ni que los datos de demostración del dashboard constituyen autenticación real.

## Estructura de la vista principal

### Encabezado

- Título visible: **Contraseñas**.
- Descripción breve que explique que es un espacio personal para guardar accesos.
- Acción primaria **Nueva credencial**, visible sin desplazamiento en escritorio y móvil.
- No incluir cifras de contraseñas ni indicadores de fortaleza global.

### Búsqueda

- Campo con etiqueta visible o nombre accesible **Buscar credenciales**.
- Texto de ayuda que indique que busca por nombre, dominio, IP o usuario.
- El campo conserva el término mientras se muestran los resultados y ofrece una acción accesible para limpiarlo.
- La búsqueda no cambia la estructura de la página ni oculta el botón de alta.

### Listado

- En escritorio, mostrar filas compactas; en móvil, tarjetas apiladas.
- Cada elemento presenta imagen o avatar de reemplazo, nombre del recurso, usuario si existe y acciones disponibles.
- DNS o IP se presenta como identificador secundario cuando no coincida con el nombre principal; no duplicar el mismo texto.
- La contraseña nunca aparece en las filas, ni en forma parcial, ni en atributos visuales de ayuda.
- Las acciones de editar, revelar y eliminar deben tener nombres accesibles. En móvil pueden agruparse en un menú de acciones.
- Imagen ausente o rota usa un avatar genérico estable, sin romper dimensiones ni alineación.

## Crear y editar

- Usar un diálogo o panel coherente con los patrones existentes del dashboard; en móvil debe ocupar el ancho disponible y permitir desplazamiento interno si hace falta.
- Campos en este orden: imagen opcional, nombre opcional, dominio opcional, IP opcional, usuario opcional y contraseña opcional. Al menos uno entre nombre, dominio e IP debe quedar informado.
- Nombre, dominio e IP tienen campos y etiquetas separados. El placeholder es un ejemplo, no reemplaza la etiqueta.
- El selector de imagen muestra vista previa, acción para reemplazar y acción para retirar; la ausencia de imagen es válida.
- El campo de contraseña empieza oculto y dispone de un control explícito para mostrar u ocultar el texto durante la edición.
- En edición, informar que dejar la contraseña sin cambios conserva la actual. No precargar ni mostrar la contraseña guardada.
- Mostrar errores de validación junto al campo correspondiente y resumirlos de forma accesible cuando el envío no pueda continuar.
- Acciones: **Cancelar** y **Guardar credencial** o **Guardar cambios**. Mientras se guarda, evitar envíos repetidos y comunicar el estado.
- Si el usuario cierra un formulario con cambios, confirmar la pérdida de esos cambios.

## Consulta de contraseña

- La acción **Revelar contraseña** es explícita y está separada de editar y eliminar.
- Hasta que se solicite, mostrar un estado oculto (por ejemplo, puntos) sin incluir el valor secreto en el texto visible.
- Tras la solicitud, presentar el secreto en un diálogo o panel claramente identificado con el recurso y un control **Ocultar contraseña**.
- Al cerrar la consulta o salir de la vista, volver al estado oculto. La interfaz no ofrece copiar automáticamente ni mantiene el secreto visible al regresar al listado.
- El control de revelado debe indicar su estado a lectores de pantalla y ser operable por teclado.

## Eliminación

- La acción de eliminar requiere confirmación antes de continuar.
- La confirmación identifica el recurso por su nombre y avisa que la credencial se eliminará.
- Acciones **Cancelar** y **Eliminar credencial**; la acción destructiva debe distinguirse sin depender solo del color.
- Tras completar la acción, el elemento deja el listado y se informa el resultado con un mensaje accesible.

## Importación y exportación de archivos

- La vista ofrece acciones **Importar** y **Exportar** junto a la acción de alta.
- La importación acepta `.csv` y `.xlsx`. En Excel se lee la primera hoja. El CSV puede usar coma o punto y coma como separador.
- Se limita la importación a archivos de 10 MB y 500 filas para evitar bloqueos por archivos excesivos.
- La plantilla exportada usa las columnas `nombre`, `dominio`, `ip`, `recurso`, `usuario` y `contrasena`; al menos uno entre nombre, dominio, IP o el campo heredado recurso debe tener valor. Las columnas usuario y contraseña deben existir, aunque sus valores pueden quedar vacíos. La importación también acepta archivos heredados con `recurso` y alias comunes como `name`/`domain`/`ipaddress`, `username`/`user` y `password`/`clave`.
- Antes de escribir datos, se muestra una vista previa. La contraseña está enmascarada. Las filas inválidas se desmarcan y explican el motivo; las coincidencias por recurso y usuario con credenciales existentes o con filas previas del archivo se desmarcan inicialmente, pero pueden seleccionarse.
- La importación confirma la cantidad seleccionada y comunica resultados parciales por fila. Un fallo individual no oculta las credenciales que sí se importaron.
- La exportación permite elegir CSV o XLSX y contiene nombre, dominio, IP, recurso compatible, usuario y contraseña. Se muestra una advertencia clara de que el archivo descargado contiene secretos en texto legible y no conserva el cifrado de la bóveda.
- La exportación incluye todas las credenciales propias aunque haya una búsqueda activa en pantalla.
- Los valores se exportan como texto y se protegen de interpretarse como fórmulas al abrir CSV/XLSX en una hoja de cálculo.
- La consulta de cada contraseña para exportar es explícita y no se realiza al abrir la página. Los secretos se recuperan solo después de confirmar la exportación, permanecen temporalmente en memoria durante la generación local y no se envían a un servicio de archivos externo.
- La exportación no incluye imágenes. Los formatos DOC/DOCX/PDF no se ofrecen.

## Estados de pantalla

1. **Carga inicial:** mantener encabezado y acción principal disponibles; indicar carga del listado con `role="status"` o semántica equivalente.
2. **Vacío inicial:** explicar que todavía no hay credenciales y ofrecer **Crear primera credencial**.
3. **Sin resultados:** conservar término de búsqueda, indicar que no hubo coincidencias y permitir limpiar la búsqueda.
4. **Error de carga:** mensaje claro y acción para reintentar; no presentar un listado vacío como si fuera un resultado correcto.
5. **Error al guardar/eliminar/revelar:** mensaje asociado a la acción y posibilidad de reintentar cuando aplique; no mostrar detalles técnicos ni valores secretos.
6. **Acción en curso:** comunicar progreso y bloquear duplicados; los controles no deben aparentar que la acción concluyó antes de confirmarse.

## Dirección visual y responsive

- Sobre el área crema del dashboard, usar tarjetas claras `.glass-card`; reservar `.glass-hero` para una superficie oscura solo si el layout existente ya ofrece ese contexto. No crear un hero oscuro nuevo para esta sección.
- Usar tokens publicados en `src/styles/index.css`, tipografías Fraunces para títulos/cifras destacadas y Outfit para interfaz. No añadir colores hexadecimales sueltos.
- Mantener como máximo tres superficies translúcidas y dos blobs visibles por viewport; la lista usa tarjetas limpias, no vidrio en cada elemento.
- En escritorio, priorizar lectura rápida de recursos y acciones alineadas. En móvil (referencia 375 px), evitar tablas con desplazamiento horizontal; apilar metadatos y conservar objetivos táctiles de al menos 44 px.
- En escritorio (referencia 1440 px), respetar el ancho y márgenes del contenido existentes del dashboard.
- No añadir cifras financieras, colores de categorías contables ni adornos que confundan esta función con movimientos o tarjetas.

## Accesibilidad y movimiento

- Contraste WCAG AA, foco visible, etiquetas visibles y orden de tabulación coherente.
- Diálogos con nombre accesible, `aria-modal`, foco contenido y devuelto al cerrar; Escape cierra salvo que haya una confirmación pendiente de cambios.
- Nunca comunicar errores, selección, ocultamiento o acciones destructivas solo mediante color o icono.
- Respetar `prefers-reduced-motion`; usar transiciones breves solo para feedback e interacción. No usar animaciones de entrada para ocultar contenido inicialmente.

## Criterios de aceptación

1. Desde el encabezado se entiende el propósito personal de la sección y se puede iniciar una nueva credencial.
2. La búsqueda indica los campos consultables y sus estados vacío/sin coincidencias son distinguibles.
3. Cada fila o tarjeta permite identificar el recurso y su usuario opcional sin mostrar la contraseña.
4. Imagen ausente o no disponible conserva un reemplazo visual de dimensiones estables.
5. Crear y editar comunican qué campos son opcionales y que una contraseña existente no se precarga ni se revela al editar.
6. La consulta de contraseña requiere una acción explícita y vuelve a ocultar el secreto al cerrar o abandonar la vista.
7. Eliminar requiere confirmación que identifica el recurso y distingue cancelar de confirmar.
8. Carga, error y acción en curso tienen mensajes visibles y accesibles, y no se confunden con el estado vacío.
9. La vista sigue siendo operable a 375 px y legible a 1440 px, sin desplazamiento horizontal de la lista.
10. La propuesta respeta tokens, contraste, foco, objetivos táctiles y límites Fluid Glass establecidos por el proyecto.
11. CSV y XLSX pueden importarse con previsualización y validación antes de crear credenciales.
12. XLSX y CSV descargados tienen columnas reimportables y conservan los valores como texto.
13. Ninguna contraseña se muestra en la previsualización de importación; exportar muestra una advertencia antes de revelar y descargar los secretos.
14. Los fallos parciales de importación se reportan por fila sin descartar las creaciones correctas.

## Decisiones de diseño

- La contraseña se consulta en un diálogo o panel para separar la acción sensible del listado y hacer visible el contexto del recurso. La implementación podrá elegir el patrón existente más cercano sin cambiar este comportamiento.
- El diseño no define operaciones de portapapeles; cualquier incorporación requerirá una decisión funcional aparte.
- La importación admite CSV/XLSX; la exportación admite CSV/XLSX. No se añade importación de gestores externos ni exportación de documentos.
- La spec backend permite que usuario y contraseña sean opcionales. El diseño debe mantenerlos opcionales y no presentar validaciones más estrictas.
