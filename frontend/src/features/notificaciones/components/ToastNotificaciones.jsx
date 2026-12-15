/**
 * @uso        Toast flotante global cuando llegan nuevas notificaciones de correo o movimientos
 * @funciones  ToastNotificaciones({ alAbrirBandeja })
 * @datos      Consume toast y cerrarToast de NotificacionesContext
 * @eventos    Click abre el centro de notificaciones y cierra el toast
 * @estados    Ninguno propio
 * @usadoPor   DashboardLayout
 */
import { Bell } from "lucide-react";
import { useNotificaciones } from "../../../context/NotificacionesContext";

export default function ToastNotificaciones({ alAbrirBandeja }) {
  const { toast, cerrarToast } = useNotificaciones();
  if (!toast) return null;

  return (
    <div
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] left-1/2 z-[1200] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 sm:bottom-6 sm:left-auto sm:right-20 sm:translate-x-0"
      role="status"
      aria-live="polite"
    >
      <button
        type="button"
        onClick={() => {
          cerrarToast();
          alAbrirBandeja?.();
        }}
        className="glass-surface flex w-full items-start gap-3 rounded-2xl border border-emerald-primary/30 bg-bg-cream/95 p-4 text-left shadow-xl"
      >
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-primary/10 text-emerald-primary">
          <Bell className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-bg-dark">
            Nueva notificación
          </span>
          <span className="mt-0.5 block truncate text-sm text-slate-text">
            {toast.mensaje}
          </span>
        </span>
      </button>
    </div>
  );
}
