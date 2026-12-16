# SBolsillo: bolsillos con plantillas por tipo

## Objetivo

Permitir que cada usuario cree bolsillos de ahorro, cobros y deudas, manteniendo
los datos propios de cada plantilla y registrando abonos/pagos con trazabilidad.

## Requisitos funcionales

- La UI ofrece tipos predefinidos `AHORRO`, `COBRO` y `DEUDA`; no crea tipos manuales.
- Los tipos de movimiento contable son `ingreso`, `gasto` y `ahorro`; no existe un
  tipo de movimiento `bolsillo`.
- Un ingreso puede asociarse a un bolsillo `COBRO`; un gasto puede asociarse a una
  `DEUDA`. La misma transacción actualiza el saldo y registra el movimiento del bolsillo.
- `AHORRO` se registra como movimiento interno asociado a un bolsillo AHORRO y no
  se suma a ingresos ni gastos.
- `AHORRO` guarda nombre, meta opcional y fecha objetivo opcional.
- `COBRO` guarda contraparte, monto original, saldo pendiente, vencimiento y cuota opcionales.
- `DEUDA` guarda acreedor, monto original, saldo pendiente y vencimiento opcional.
- COBRO y DEUDA pueden enlazarse opcionalmente a un contacto o tercero existente del
  usuario; COBRO admite clientes y DEUDA admite proveedores. FastAPI valida pertenencia
  y compatibilidad del tercero antes de persistir la relación.
- Interés, cuotas programadas y moneda distinta son campos avanzados opcionales,
  persistidos desde esta versión.
- El monto original es inmutable. Abonos y pagos reducen el saldo pendiente sin
  permitir que sea negativo. El monto pagado es calculado (`original - pendiente`).
- Cada abono/pago crea un `MovimientoBolsillo` (`INGRESO` para COBRO,
  `EGRESO` para DEUDA) y actualiza el saldo dentro de una transacción.
- Los bolsillos y movimientos pertenecen al usuario autenticado.

## Caso de aceptación

Crear COBRO a "amigo" por 200.000 con saldo inicial 200.000. Abonar 50.000 y
comprobar saldo pendiente 150.000 y monto pagado calculado 50.000.

## Capas

El backend organiza movimientos y bolsillos bajo `app.modules.contabilidad`, con
subdominios internos y capas explícitas de Controlador, DTO, Modelo y Servicio. Las
operaciones de persistencia del bolsillo y su movimiento se confirman juntas.
