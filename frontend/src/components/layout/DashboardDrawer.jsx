/**
 * @uso        Menú lateral superpuesto exclusivo de móvil (portal, backdrop, trampa de foco real)
 * @funciones  DashboardDrawer({ abierto, alCerrar, children, triggerRef })
 * @datos      Renderiza children (esperado: SidebarNavContenido) dentro del panel lateral
 * @eventos    «X» superior → alCerrar; ESC (mecanismo único) → alCerrar; click backdrop → alCerrar;
 *             click en el panel → no cierra; Tab/Shift+Tab ciclan dentro de la trampa; al cerrar,
 *             la devolución de foco se delega en `useRetornoDeFoco` (transición abierta → cerrada)
 * @estados    Recibe `abierto` controlado desde padre; sin estado propio. La guarda de «estuvo
 *             abierto» y la cadena validada viven en `useRetornoDeFoco`; su respaldo es el control
 *             de la versión de vista (móvil del dashboard → botón «Menú», el mismo nodo que
 *             `triggerRef`)
 * @usadoPor   DashboardLayout (menú superpuesto de móvil)
 *
 * Contrato (spec 010, T5 — RF-02, RF-05, RF-10, RF-15, RF-16, RF-22):
 * - Tres formas de cierre aplicables: «X» superior (`BotonCerrar`), Esc (un único mecanismo por
 *   capa, `zIndex: 55`) y toque/clic fuera. El gesto de deslizar hacia abajo **no** aplica
 *   (DP-08: este panel se desliza lateralmente y su contenido es desplazable).
 * - La trampa de foco se crea **de verdad**: `AnimatePresence` envuelve a `FocusTrap` y el hijo
 *   directo es el `motion.div` del panel (con su `ref`), de modo que `focus-trap-react` recibe un
 *   nodo real; `allowOutsideClick: true` deja pasar el clic exterior sin desactivar la trampa.
 * - Foco inicial en el contenedor (`tabIndex={-1}`, fuera del ciclo de Tab). El panel conserva la
 *   altura completa (`inset-y-0`, Spec 008) con `flex flex-col` y su contenido en un envoltorio
 *   `min-h-0 flex-1 overflow-y-auto`; la fila de cromo superior deja el contenido un poco más
 *   abajo (RF-15) sin solaparse con la «X».
 */

import { useRef } from "react";
import { useLocation } from "react-router-dom";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import FocusTrap from "focus-trap-react";
import clsx from "clsx";
import { BotonCerrar } from "../ui/BotonCerrar";
import { useCierreConEsc } from "../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../hooks/useRetornoDeFoco";

/** Capa del panel del menú en el registro de Esc (plan §2.3-M1; el modal de Cuenta usa 60). */
const CAPA_MENU = 55;

/**
 * Opciones REALES de `focus-trap` (plan §2.2): `allowOutsideClick: true` hace efectivo el clic
 * exterior sin desactivar la trampa, `escapeDeactivates: false` deja Esc al único mecanismo común
 * (`useCierreConEsc`), el foco inicial va al contenedor del diálogo y el retorno de foco es manual
 * (`returnFocusOnDeactivate: false`). El clic exterior no desactiva la trampa (nunca se usa la
 * opción que lo haría): la trampa sigue activa y confinando el foco.
 */
function crearOpcionesTrampa(refPanel) {
  return {
    allowOutsideClick: true,
    escapeDeactivates: false,
    initialFocus: () => refPanel.current,
    returnFocusOnDeactivate: false,
  };
}

/**
 * DashboardDrawer
 * Menú lateral superpuesto de móvil: portal, backdrop, trampa de foco real y animación de entrada.
 * La rama móvil es incondicional: el componente no bifurca por modo.
 *
 * @param {Object} props
 * @param {boolean} props.abierto - Visibilidad del drawer
 * @param {() => void} props.alCerrar - Callback de cierre
 * @param {React.ReactNode} props.children - Contenido a renderizar (ej. SidebarNavContenido)
 * @param {React.RefObject<HTMLElement>} [props.triggerRef] - Ref al elemento trigger para retorno de foco
 */
export default function DashboardDrawer({
  abierto,
  alCerrar,
  children,
  triggerRef,
  temaClaro = false,
}) {
  const panelRef = useRef(null);
  const focusTrapRef = useRef(null);
  const location = useLocation();
  const paginaActual =
    [
      ["/dashboard", "Inicio"],
      ["/dashboard/grupos", "Grupos"],
      ["/dashboard/contactos", "Contactos"],
      ["/dashboard/correos", "Correos"],
      ["/dashboard/contabilidad", "Contabilidad"],
      ["/dashboard/negocio", "Negocio"],
      ["/dashboard/tarjetas", "Instrumentos"],
      ["/dashboard/suscripciones", "Suscripciones"],
      ["/dashboard/almacenamiento", "Almacenamiento"],
      ["/dashboard/contrasenas", "Contraseñas"],
    ].find(([ruta]) =>
      ruta === "/dashboard"
        ? location.pathname === ruta
        : location.pathname.startsWith(ruta),
    )?.[1] || "Inicio";

  // Esc: mecanismo único compartido con el resto de superficies (capa del panel: 55)
  useCierreConEsc({ activo: abierto, zIndex: CAPA_MENU, alCerrar });

  // Devolución de foco delegada en la regla común (spec 011, RF-08): captura incondicional al abrir,
  // guarda de transición abierta → cerrada —el montaje cerrado no mueve el foco— y cadena validada
  // con respaldo por versión de vista (móvil del dashboard → botón «Menú», el mismo nodo que el
  // `triggerRef` del layout).
  useRetornoDeFoco({ activo: abierto, triggerRef });

  if (!abierto) return null;

  // Manejar click en backdrop (solo mobile)
  const handleOverlayClick = (event) => {
    if (event.target === event.currentTarget) {
      alCerrar();
    }
  };

  // Configuración común del FocusTrap (opciones reales de la API, plan §2.2)
  const focusTrapOptions = crearOpcionesTrampa(panelRef);

  // Panel del drawer (rama móvil incondicional: backdrop + AnimatePresence + FocusTrap + motion.div)
  // `AnimatePresence` envuelve a `FocusTrap` para que el `motion.div` del panel sea el hijo directo
  // y la trampa se cree de verdad (plan §2.3-M5). Sin animaciones nuevas (DP-07).
  const mobilePanelContent = (
    <AnimatePresence>
      <FocusTrap ref={focusTrapRef} focusTrapOptions={focusTrapOptions}>
        <motion.div
          ref={panelRef}
          id="dashboard-drawer-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
          tabIndex={-1}
          className={clsx(
            "fixed inset-y-0 right-0 w-[85vw] max-w-sm flex flex-col glass-surface border-l z-[1110] outline-none",
            temaClaro
              ? "bg-bg-cream/95 border-border-line/70 shadow-xl"
              : "bg-bg-dark/95 border-border-line/20",
          )}
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
        >
          {/* Cromo superior: único control visible de cierre, alineado a la derecha. Deja el
              contenido un poco más abajo (RF-15) sin solaparse con la «X». */}
          <div
            data-testid="dashboard-drawer-header"
            className="flex items-center justify-between gap-3 px-4 pt-6 pb-2"
          >
            <div
              className={clsx(
                "min-w-0 truncate font-display text-base font-semibold",
                temaClaro ? "text-bg-dark" : "text-bg-cream",
              )}
            >
              <span className="text-emerald-primary">Fin</span>App
              <span aria-hidden="true"> / </span>
              <span className="font-sans text-sm font-medium">
                {paginaActual}
              </span>
            </div>
            <BotonCerrar
              ariaLabel="Cerrar menú"
              alCerrar={alCerrar}
              className={
                temaClaro
                  ? "text-bg-dark hover:text-emerald-primary hover:bg-emerald-primary/10 focus-visible:ring-emerald-primary"
                  : "text-bg-cream hover:text-mint-accent hover:bg-emerald-primary/10 focus-visible:ring-mint-accent"
              }
            />
          </div>

          {/* Contenido desplazable: ocupa el resto de la altura completa del panel (RF-22);
              columna flex para que el nav crezca y el avatar quede anclado al fondo del menú
              (por encima del alto de la barra inferior móvil, publicado como --bottom-nav-alto) */}
          <div className="min-h-0 flex-1 flex flex-col overflow-y-auto pb-[max(1rem,var(--bottom-nav-alto,0px))]">
            {children}
          </div>
        </motion.div>
      </FocusTrap>
    </AnimatePresence>
  );

  return createPortal(
    <>
      {/* Backdrop: cierra el menú al tocar/clicar fuera (`allowOutsideClick` deja pasar el evento) */}
      <div
        className="fixed inset-0 bg-bg-dark/80 backdrop-blur-sm z-[1105]"
        onClick={handleOverlayClick}
        aria-hidden="true"
      />
      {mobilePanelContent}
    </>,
    document.body,
  );
}
