/**
 * @uso        Presenta la información completa de un movimiento contable
 * @funciones  DetalleMovimientoModal({ movimiento, triggerRef, alCerrar, alEditar, alEliminar })
 * @datos      Recibe el movimiento seleccionado desde ContabilidadPage
 * @eventos    Editar, eliminar y cerrar con Escape, botón o clic en el fondo
 * @estados    Ninguno; la selección y apertura son controladas por la página
 * @usadoPor   ContabilidadPage
 */
import { useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CircleDollarSign,
  FileText,
  Landmark,
  Paperclip,
  Pencil,
  PiggyBank,
  Receipt,
  RotateCcw,
  StickyNote,
  Tag,
  Trash2,
  UserCheck,
  Wallet,
} from "lucide-react";
import ModalDetalleRegistro from "../../../../components/domain/modales/ModalDetalleRegistro";
import {
  fechaMovimiento,
  formatoMoneda,
  nombreMovimiento,
} from "../../utils/contabilidadHelpers";

function esUrlHttp(valor) {
  return /^https?:\/\//i.test(String(valor || "").trim());
}

/** Modal con información y acciones del movimiento seleccionado. */
export default function DetalleMovimientoModal({
  movimiento,
  triggerRef,
  alCerrar,
  alEditar,
  alEliminar,
  alRecuperar,
}) {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => {
    const temporizador = window.setInterval(() => setAhora(Date.now()), 60_000);
    return () => window.clearInterval(temporizador);
  }, []);
  const tipo = String(movimiento?.tipo || "").toUpperCase();
  const ingreso = tipo === "INGRESO";
  const esBolsillo = tipo === "BOLSILLO" || tipo === "AHORRO";
  const tono = ingreso
    ? "text-cat-income"
    : esBolsillo
      ? "text-emerald-primary"
      : "text-cat-expense";
  const Icono = ingreso
    ? ArrowUpRight
    : esBolsillo
      ? PiggyBank
      : ArrowDownRight;
  const nombre = nombreMovimiento(movimiento);
  const monto = Number(movimiento?.valor ?? movimiento?.monto) || 0;
  const descripcion = movimiento?.descripcion || movimiento?.concepto || "";
  const medioPago =
    movimiento?.medio_pago ||
    movimiento?.origenNombre ||
    movimiento?.entidad ||
    "";
  const nombreBolsillo =
    movimiento?.nombreBolsillo || movimiento?.bolsillo?.nombre || "";
  const fechaAnulacion = movimiento?.anulado_en
    ? new Date(String(movimiento.anulado_en).replace(" ", "T"))
    : null;
  const finRecuperacion = fechaAnulacion
    ? fechaAnulacion.getTime() + 30 * 24 * 60 * 60 * 1000
    : 0;
  const diasRestantes = Math.max(0, Math.ceil((finRecuperacion - ahora) / 86_400_000));
  const puedeRecuperar = movimiento?.puede_recuperar !== false && diasRestantes > 0;

  return (
    <ModalDetalleRegistro
      abierto={Boolean(movimiento)}
      titulo="Detalle del movimiento"
      triggerRef={triggerRef}
      alCerrar={alCerrar}
      ancho="max-w-xl"
    >
      {movimiento && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-border-line/50 bg-bg-cream/60 p-5 text-center">
            <span
              className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-bg-cream ${tono}`}
            >
              <Icono className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm text-slate-text">
              {tipo || "MOVIMIENTO"}
              {movimiento.ambito ? ` · ${movimiento.ambito.toUpperCase()}` : ""}
            </p>
            <h3 className="mt-1 break-words font-display text-xl font-semibold text-bg-dark">
              {nombre}
            </h3>
            <p
              className={`mt-3 font-display text-3xl font-semibold tabular-nums ${tono}`}
            >
              {ingreso ? "+" : "−"}
              {formatoMoneda.format(monto)}
            </p>
          </section>

          <dl className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-border-line/40 p-3">
              <dt className="flex items-center gap-2 text-xs text-slate-text">
                <CalendarDays
                  className="h-4 w-4 text-emerald-primary"
                  aria-hidden="true"
                />
                Fecha
              </dt>
              <dd className="mt-1 text-sm font-medium text-bg-dark">
                {fechaMovimiento(movimiento.fecha)}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl border border-border-line/40 p-3">
              <dt className="flex items-center gap-2 text-xs text-slate-text">
                <CircleDollarSign
                  className="h-4 w-4 text-emerald-primary"
                  aria-hidden="true"
                />
                Valor
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-bg-dark tabular-nums">
                {formatoMoneda.format(monto)}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl border border-border-line/40 p-3">
              <dt className="flex items-center gap-2 text-xs text-slate-text">
                <Building2
                  className="h-4 w-4 text-emerald-primary"
                  aria-hidden="true"
                />
                Ámbito
              </dt>
              <dd className="mt-1 break-words text-sm font-medium capitalize text-bg-dark">
                {movimiento.ambito || "No especificado"}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl border border-border-line/40 p-3">
              <dt className="flex items-center gap-2 text-xs text-slate-text">
                <Landmark
                  className="h-4 w-4 text-emerald-primary"
                  aria-hidden="true"
                />
                Medio de pago
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-bg-dark">
                {medioPago || "No especificado"}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl border border-border-line/40 p-3">
              <dt className="flex items-center gap-2 text-xs text-slate-text">
                <Tag
                  className="h-4 w-4 text-emerald-primary"
                  aria-hidden="true"
                />
                Categoría
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-bg-dark">
                {movimiento.categoria || "Sin categoría"}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl border border-border-line/40 p-3">
              <dt className="flex items-center gap-2 text-xs text-slate-text">
                <UserCheck
                  className="h-4 w-4 text-emerald-primary"
                  aria-hidden="true"
                />
                Tercero
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-bg-dark">
                {movimiento.tercero_nombre || "No especificado"}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl border border-border-line/40 p-3 sm:col-span-2">
              <dt className="flex items-center gap-2 text-xs text-slate-text">
                <FileText
                  className="h-4 w-4 text-emerald-primary"
                  aria-hidden="true"
                />
                Descripción
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-bg-dark">
                {descripcion || "Sin descripción"}
              </dd>
            </div>

            {movimiento.referencia && (
              <div className="min-w-0 rounded-xl border border-border-line/40 p-3 sm:col-span-2">
                <dt className="flex items-center gap-2 text-xs text-slate-text">
                  <Receipt
                    className="h-4 w-4 text-emerald-primary"
                    aria-hidden="true"
                  />
                  Referencia / CUFE
                </dt>
                <dd className="mt-1 break-words text-sm font-medium text-bg-dark">
                  {movimiento.referencia}
                </dd>
              </div>
            )}

            {(movimiento.tarifa_iva !== null &&
              movimiento.tarifa_iva !== undefined) ||
            (movimiento.retencion !== null &&
              movimiento.retencion !== undefined) ? (
              <>
                <div className="min-w-0 rounded-xl border border-border-line/40 p-3">
                  <dt className="text-xs text-slate-text">Tarifa IVA</dt>
                  <dd className="mt-1 text-sm font-medium text-bg-dark tabular-nums">
                    {movimiento.tarifa_iva !== null &&
                    movimiento.tarifa_iva !== undefined
                      ? `${movimiento.tarifa_iva}%`
                      : "No aplica"}
                  </dd>
                </div>
                <div className="min-w-0 rounded-xl border border-border-line/40 p-3">
                  <dt className="text-xs text-slate-text">Retención</dt>
                  <dd className="mt-1 text-sm font-medium text-bg-dark tabular-nums">
                    {movimiento.retencion !== null &&
                    movimiento.retencion !== undefined
                      ? formatoMoneda.format(Number(movimiento.retencion) || 0)
                      : "No aplica"}
                  </dd>
                </div>
              </>
            ) : null}

            {movimiento.adjunto && (
              <div className="min-w-0 rounded-xl border border-border-line/40 p-3 sm:col-span-2">
                <dt className="flex items-center gap-2 text-xs text-slate-text">
                  <Paperclip
                    className="h-4 w-4 text-emerald-primary"
                    aria-hidden="true"
                  />
                  Adjunto
                </dt>
                <dd className="mt-1 break-all text-sm font-medium text-bg-dark">
                  {esUrlHttp(movimiento.adjunto) ? (
                    <a
                      href={movimiento.adjunto}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-primary underline hover:text-emerald-hover"
                    >
                      {movimiento.adjunto}
                    </a>
                  ) : (
                    movimiento.adjunto
                  )}
                </dd>
              </div>
            )}

            {movimiento.nota && (
              <div className="min-w-0 rounded-xl border border-border-line/40 p-3 sm:col-span-2">
                <dt className="flex items-center gap-2 text-xs text-slate-text">
                  <StickyNote
                    className="h-4 w-4 text-emerald-primary"
                    aria-hidden="true"
                  />
                  Nota
                </dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-sm font-medium text-bg-dark">
                  {movimiento.nota}
                </dd>
              </div>
            )}

            {nombreBolsillo && (
              <div className="min-w-0 rounded-xl border border-border-line/40 p-3 sm:col-span-2">
                <dt className="flex items-center gap-2 text-xs text-slate-text">
                  <Wallet
                    className="h-4 w-4 text-emerald-primary"
                    aria-hidden="true"
                  />
                  Bolsillo
                </dt>
                <dd className="mt-1 break-words text-sm font-medium text-bg-dark">
                  {nombreBolsillo}
                </dd>
              </div>
            )}
          </dl>

          {movimiento.anulado && (
            <div role="status" className="space-y-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3">
              <p className="text-sm font-medium text-slate-text">
                Movimiento anulado{movimiento.anulado_en ? ` el ${fechaMovimiento(String(movimiento.anulado_en).slice(0, 10))}` : ""}.
              </p>
              {puedeRecuperar ? (
                <>
                  <p className="text-sm font-semibold text-amber-700">
                    {diasRestantes} {diasRestantes === 1 ? "día" : "días"} para recuperar
                  </p>
                  <button
                    type="button"
                    onClick={alRecuperar}
                    disabled={!alRecuperar}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-white hover:bg-emerald-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Recuperar movimiento
                  </button>
                </>
              ) : (
                <p className="text-sm font-medium text-slate-text">El plazo de recuperación terminó.</p>
              )}
            </div>
          )}
          {movimiento.recuperado && movimiento.recuperado_en && (
            <p role="status" className="rounded-xl bg-emerald-500/10 p-3 text-sm font-medium text-emerald-800">
              Movimiento recuperado el {fechaMovimiento(String(movimiento.recuperado_en).slice(0, 10))}.
            </p>
          )}
          {movimiento.motivo_anulacion && (
            <div className="rounded-xl border border-border-line/40 bg-bg-cream/50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-text">Motivo de anulación</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-bg-dark">{movimiento.motivo_anulacion}</p>
            </div>
          )}

          <footer className="flex items-center justify-end gap-2 border-t border-border-line/40 pt-4">
            {!movimiento.anulado && (
              <button
                type="button"
                onClick={alEliminar}
                aria-label={`Anular movimiento ${nombre}`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Anular
              </button>
            )}
            <button
              type="button"
              onClick={alCerrar}
              className="min-h-10 rounded-xl border border-border-line px-4 text-sm font-medium text-bg-dark hover:bg-bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              Cerrar
            </button>
            {!movimiento.anulado && (
              <button
                type="button"
                onClick={alEditar}
                aria-label={`Editar movimiento ${nombre}`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-white hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Editar
              </button>
            )}
          </footer>
        </div>
      )}
    </ModalDetalleRegistro>
  );
}
