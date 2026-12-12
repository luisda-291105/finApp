/**
 * @uso        Encabezado y acciones principales de Contabilidad
 * @funciones  ContabilidadHeader({ cantidadPorRevisar, alAbrirRevision })
 * @datos      Recibe la cantidad pendiente y el callback para abrir la bandeja
 * @eventos    Abre la bandeja de movimientos por revisar
 * @estados    Ninguno
 * @usadoPor   ContabilidadPage
 */
import { Bell } from "lucide-react";

/** Encabezado que concentra las acciones globales de la página contable. */
export default function ContabilidadHeader({
  cantidadPorRevisar,
  alAbrirRevision,
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium text-emerald-primary">
          FinApp / Panel
        </p>
        <h1
          id="contabilidad-titulo"
          className="mt-1 font-display text-3xl font-medium text-bg-dark"
        >
          Contabilidad
        </h1>
        <p className="mt-1 text-sm text-slate-text">
          Revisa tus gastos, ahorros y balance disponible.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={alAbrirRevision}
          aria-label={`${cantidadPorRevisar} movimientos por revisar`}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-amber-700 bg-amber-50 p-2 text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
