# Feature: Credenciales

## Qué hace

Permite buscar, administrar e importar/exportar credenciales personales. El listado no recibe
contraseñas; el secreto solo se solicita desde la acción explícita de revelado o exportación.

## Componentes

- `pages/CredencialesPage`: listado y coordinación de búsqueda y diálogos; envía nombre, dominio e IP como campos separados y conserva lectura del recurso heredado.
- `components/cards/CredencialCard`: resumen de recurso y acciones, con secreto oculto.
- `components/modals/CredencialFormularioModal`: alta y edición de campos.
- `components/modals/ContrasenaModal`: consulta temporal del secreto.
- `components/modals/ConfirmarEliminarCredencialModal`: confirmación de eliminación.
- `components/modals/ImportarCredencialesModal`: previsualización e importación desde CSV/XLSX.
- `components/modals/ExportarCredencialesModal`: advertencia y descarga local CSV/XLSX.

## Hook y servicio

- `hooks/useCredenciales`: carga, búsqueda y sincronización de operaciones.
- `services/credencialesService`: operaciones HTTP del dominio mediante rutas centralizadas.
- `utils/credencialesArchivos`: lectura local, validación CSV/XLSX y generación de archivos.

## API pública

`index.js` expone `CredencialesPage`.
