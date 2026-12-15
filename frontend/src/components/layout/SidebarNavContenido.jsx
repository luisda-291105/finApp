/**
 * @uso        Contenido compartido de navegación: 8 enlaces y avatar → modal
 * @funciones  SidebarNavContenido({ alAbrirUserModal, colapsada, avatarSeparado })
 * @datos      8 NavLink fijos + avatar con el usuario activo de UsuarioActivoContext (nombre,
 *             iniciales derivadas y correo «No registrado»)
 * @eventos    click enlaces (navegan), click avatar → alAbrirUserModal
 * @estados    Ninguno (stateless)
 * @usadoPor   SidebarResponsive (avatar al pie), DashboardDrawer (avatar tras los enlaces)
 */

import { NavLink, useLocation } from "react-router-dom";
import {
  Home,
  Users,
  Contact,
  Mail,
  Wallet,
  Repeat,
  HardDrive,
  KeyRound,
} from "lucide-react";
import { useUsuarioActivo } from "../../context/UsuarioActivoContext";
import { NotificacionesSidebarItem } from "../../features/notificaciones";
import clsx from "clsx";

/** Nombre mostrado cuando no hay usuario activo con nombre. */
const NOMBRE_RESPALDO = "Cuenta de Usuario Demo";

/**
 * calcularIniciales
 * Deriva las iniciales del nombre: primera letra de las dos primeras palabras, en mayúscula.
 * Tolera acentos, espacios múltiples y nombres de una sola palabra (una sola inicial).
 * @param {string} [nombre]
 * @returns {string} Iniciales o «UD» cuando no hay nombre
 */
function calcularIniciales(nombre) {
  const palabras = String(nombre || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (palabras.length === 0) return "UD";

  return palabras
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0))
    .join("")
    .toUpperCase();
}

/**
 * SidebarNavContenido
 * Componente stateless que renderiza la navegación compartida del dashboard:
 * 8 enlaces con icono + etiqueta, contexto de ubicación, separador y avatar de usuario que abre el modal.
 * No gestiona navegación propia (delega a NavLink) ni estado.
 * Cuando `colapsada=true`, oculta las etiquetas de texto de los enlaces.
 * Con `avatarSeparado=true`, renderiza el avatar como bloque hermano de la navegación
 * para que el contenedor de escritorio pueda mantenerlo al pie.
 *
 * @param {Object} props
 * @param {() => void} props.alAbrirUserModal - Callback invocado al hacer click en el avatar
 * @param {boolean} [props.colapsada=false] - Si está colapsada, oculta etiquetas
 * @param {boolean} [props.avatarSeparado=false] - Separa el bloque del avatar de los enlaces
 */
export default function SidebarNavContenido({
  alAbrirUserModal,
  alAbrirNotificaciones,
  notificacionesAbierto = false,
  notificacionesTriggerRef,
  colapsada = false,
  avatarSeparado = false,
  alCerrarSidebar,
  temaClaro = false,
}) {
  const { usuario } = useUsuarioActivo();
  const location = useLocation();
  const esEnlaceActivo = (ruta, exacto) =>
    exacto ? location.pathname === ruta : location.pathname.startsWith(ruta);
  const volverArribaSiPaginaActual = (ruta, exacto) => {
    if (!esEnlaceActivo(ruta, exacto)) return;
    const reducirMovimiento = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    )?.matches;
    window.scrollTo({
      top: 0,
      behavior: reducirMovimiento ? "auto" : "smooth",
    });
  };
  const nombreUsuario = String(usuario?.nombre || "").trim();
  const nombre = nombreUsuario || NOMBRE_RESPALDO;
  const iniciales = nombreUsuario ? calcularIniciales(nombreUsuario) : "UD";
  const correo = usuario?.correo;
  const telefono = usuario?.telefono;

  const enlaces = [
    { ruta: "/dashboard", icono: Home, etiqueta: "Inicio", exacto: true },
    { ruta: "/dashboard/grupos", icono: Users, etiqueta: "Grupos" },
    { ruta: "/dashboard/contactos", icono: Contact, etiqueta: "Contactos" },
    { ruta: "/dashboard/correos", icono: Mail, etiqueta: "Correos" },
    { ruta: "/dashboard/contabilidad", icono: Wallet, etiqueta: "Contabilidad" },
    {
      ruta: "/dashboard/suscripciones",
      icono: Repeat,
      etiqueta: "Suscripciones",
    },
    {
      ruta: "/dashboard/almacenamiento",
      icono: HardDrive,
      etiqueta: "Almacenamiento",
    },
    {
      ruta: "/dashboard/contrasenas",
      icono: KeyRound,
      etiqueta: "Contraseñas",
    },
  ];

  const enlacesNavegacion = enlaces.map((enlace) => {
    const esEnlaceActivo = enlace.exacto
      ? location.pathname === enlace.ruta
      : location.pathname.startsWith(enlace.ruta);

    return (
      <NavLink
        key={enlace.ruta}
        to={enlace.ruta}
        end={Boolean(enlace.exacto)}
        aria-label={enlace.etiqueta}
        onClick={() => {
          volverArribaSiPaginaActual(enlace.ruta, enlace.exacto);
          if (alCerrarSidebar) alCerrarSidebar();
        }}
        className={({ isActive }) =>
          `flex items-center ${colapsada ? "justify-center px-2" : "gap-3 px-3"} py-2 rounded-lg transition-colors min-w-0 ${
            isActive
              ? temaClaro
                ? "bg-emerald-primary/10 text-emerald-primary font-medium"
                : "bg-emerald-primary/10 text-mint-accent font-medium"
              : temaClaro
                ? "text-slate-text hover:bg-emerald-primary/5"
                : "text-bg-cream hover:bg-emerald-primary/5"
          }`
        }
      >
        <enlace.icono className="flex-shrink-0 w-6 h-6" aria-hidden="true" />
        <span className={clsx("truncate min-w-0", colapsada && "hidden")}>
          {enlace.etiqueta}
        </span>
      </NavLink>
    );
  });

  const bloqueAvatar = (
    <button
      type="button"
      onClick={alAbrirUserModal}
      className={`mt-auto flex items-center ${colapsada ? "justify-center px-2" : "gap-3 px-3"} py-2 rounded-lg w-full bg-transparent transition-colors hover:bg-emerald-primary/5`}
      aria-label={nombreUsuario ? `Cuenta de ${nombre}` : nombre}
    >
      <div
        className="flex-shrink-0 w-10 h-10 rounded-full bg-emerald-primary flex items-center justify-center text-bg-cream font-medium"
        aria-hidden="true"
      >
        {iniciales}
      </div>
      <div
        className={clsx(
          "flex-1 min-w-0 truncate text-left",
          colapsada && "hidden",
        )}
      >
        <p
          className={clsx(
            "font-medium truncate",
            temaClaro ? "text-bg-dark" : "text-white",
          )}
        >
          {nombre}
        </p>
        <p
          className={clsx(
            "text-xs truncate",
            temaClaro ? "text-slate-text" : "text-bg-cream/70",
          )}
        >
          {correo || "correo No registrado"}
        </p>
        <p
          className={clsx(
            "text-xs truncate",
            temaClaro ? "text-slate-text" : "text-bg-cream/70",
          )}
        >
          {telefono || "teléfono No registrado"}
        </p>
      </div>
    </button>
  );

  const bloqueNotificaciones = (
    <NotificacionesSidebarItem
      colapsada={colapsada}
      temaClaro={temaClaro}
      abierto={notificacionesAbierto}
      triggerRef={notificacionesTriggerRef}
      alAbrir={() => {
        if (alCerrarSidebar) alCerrarSidebar();
        alAbrirNotificaciones?.();
      }}
    />
  );

  if (avatarSeparado) {
    return (
      <>
        <nav
          className="flex flex-col flex-1 min-h-0 overflow-y-auto sidebar-scroll"
          aria-label="Navegación principal del dashboard"
        >
          {enlacesNavegacion}
        </nav>
        <div className="shrink-0 space-y-1">
          {bloqueNotificaciones}
          <hr role="separator" aria-hidden="true" className="my-2 border-border-line/20" />
          {bloqueAvatar}
        </div>
      </>
    );
  }

  return (
    <nav
      className="flex flex-col flex-1 min-h-0 overflow-y-auto sidebar-scroll"
      aria-label="Navegación principal del dashboard"
    >
      {enlacesNavegacion}
      <div className="mt-2">{bloqueNotificaciones}</div>
      <hr role="separator" aria-hidden="true" className="my-3 border-border-line/20" />
      {bloqueAvatar}
    </nav>
  );
}
