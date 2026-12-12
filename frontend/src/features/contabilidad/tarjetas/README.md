# Tarjetas en Contabilidad

## Qué hace

Consulta, registra, edita y elimina tarjetas del usuario. Los datos sensibles se presentan enmascarados; el detalle no muestra CVV ni el número completo.

## Componentes

- `pages/TarjetasPage`: listado principal de `/dashboard/tarjetas`.
- `components/cards/TarjetaCard`: resumen visual con número enmascarado.
- `components/cards/MiTarjetaVirtual`: tarjeta visual interactiva con flip 3D (la usa `DetalleTarjetaModal`).
- `components/modals/CrearTarjetaModal`: formulario específico de registro y validación.
- `components/modals/DetalleTarjetaModal`: detalle, edición y eliminación.
- `components/modals/MovimientoTarjetaModal`: detalle de un movimiento vinculado a la tarjeta (la fila abre este modal).

## Hook y servicio

- `hooks/useTarjetas`: carga y sincroniza el estado del listado.
- `services/tarjetasService`: operaciones HTTP de tarjetas.

## API pública

`features/contabilidad/index.js` expone `TarjetasPage`, `TarjetaCard` y los modales de tarjeta. La vista conserva su ruta `/dashboard/tarjetas`.
