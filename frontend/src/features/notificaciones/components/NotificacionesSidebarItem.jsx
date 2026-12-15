/**
 * @uso        Botón de notificaciones en el sidebar del dashboard con contador unificado
 * @funciones  NotificacionesSidebarItem({ colapsada, temaClaro, abierto, alAbrir, triggerRef })
 * @datos      Consume totalNotificaciones de NotificacionesContext
 * @eventos    Click para abrir el centro unificado de notificaciones
 * @estados    Ninguno propio
 * @usadoPor   SidebarNavContenido
 */
import clsx from "clsx";
import { Bell } from "lucide-react";
import { useNotificaciones } from "../../../context/NotificacionesContext";

export default function NotificacionesSidebarItem({
  colapsada = false,
  temaClaro = false,
  abierto = false,
  alAbrir,
  triggerRef,
}) {
  const { totalNotificaciones } = useNotificaciones();
  const insignia =
    totalNotificaciones > 9 ? "9+" : String(totalNotificaciones);
  const etiquetaAccesible =
    totalNotificaciones > 0
      ? `Notificaciones, ${totalNotificaciones} pendiente${totalNotificaciones === 1 ? "" : "s"}`
      : "Notificaciones";

  return (
    <button
      ref={triggerRef}
      type="button"
      onClick={alAbrir}
      aria-label={etiquetaAccesible}
      aria-expanded={abierto}
      className={clsx(
        "flex w-full min-w-0 items-center rounded-lg py-2 transition-colors",
        colapsada ? "justify-center px-2" : "gap-3 px-3",
        abierto
          ? temaClaro
            ? "bg-emerald-primary/10 font-medium text-emerald-primary"
            : "bg-emerald-primary/10 font-medium text-mint-accent"
          : temaClaro
            ? "text-slate-text hover:bg-emerald-primary/5"
            : "text-bg-cream hover:bg-emerald-primary/5",
      )}
    >
      <span className="relative flex-shrink-0">
        <Bell className="h-6 w-6" aria-hidden="true" />
        {colapsada && totalNotificaciones > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white"
          >
            {insignia}
          </span>
        )}
      </span>
      <span
        className={clsx(
          "min-w-0 flex-1 truncate text-left",
          colapsada && "hidden",
        )}
      >
        Notificaciones
      </span>
      {!colapsada && totalNotificaciones > 0 && (
        <span
          aria-hidden="true"
          className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-semibold leading-none text-white"
        >
          {insignia}
        </span>
      )}
    </button>
  );
}
