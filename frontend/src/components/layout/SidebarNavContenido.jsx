/**
 * @uso        Contenido compartido de navegación: 9 enlaces y avatar → modal
 * @funciones  SidebarNavContenido({ alAbrirUserModal, colapsada, avatarSeparado })
 * @datos      7 NavLink fijos + avatar con el usuario activo de UsuarioActivoContext (nombre,
 *             iniciales derivadas y correo «No registrado»)
 * @eventos    click enlaces (navegan), click avatar → alAbrirUserModal
 * @estados    Ninguno (stateless)
 * @usadoPor   SidebarResponsive (avatar al pie), DashboardDrawer (avatar tras los enlaces)
 */

import { NavLink, useLocation } from "react-router-dom";
import {
  Home,
  CreditCard,
  Users,
  Contact,
  Mail,
  Wallet,
  Repeat,
  HardDrive,
  KeyRound,
  ChevronDown,
  ChevronRight,
  Briefcase,
} from "lucide-react";
import { useUsuarioActivo } from "../../context/UsuarioActivoContext";
import { useState } from "react";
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
 * 9 enlaces con icono + etiqueta, contexto de ubicación, separador y avatar de usuario que abre el modal.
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

  // Estado para submenús expandidos
  const [submenuExpandido, setSubmenuExpandido] = useState(() =>
    ["/dashboard/contabilidad", "/dashboard/tarjetas", "/dashboard/negocio"].some((ruta) =>
      location.pathname.startsWith(ruta),
    ) ? "/dashboard/billetera" : null,
  );

  const enlaces = [
    { ruta: "/dashboard", icono: Home, etiqueta: "Inicio", exacto: true },
    { ruta: "/dashboard/grupos", icono: Users, etiqueta: "Grupos" },
    { ruta: "/dashboard/contactos", icono: Contact, etiqueta: "Contactos" },
    { ruta: "/dashboard/correos", icono: Mail, etiqueta: "Correos" },
    {
      // Grupo Billetera con submenú (Contabilidad, Tarjetas y Negocio)
      etiqueta: "Billetera",
      icono: Wallet,
      ruta: "/dashboard/billetera",
      subItems: [
        { ruta: "/dashboard/contabilidad", icono: Wallet, etiqueta: "Personal" },
        { ruta: "/dashboard/tarjetas", icono: CreditCard, etiqueta: "Tarjetas" },
        { ruta: "/dashboard/negocio", icono: Briefcase, etiqueta: "Negocio" },
      ],
    },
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
    // Si el enlace tiene subItems, renderizar como grupo expandible
    if (enlace.subItems && enlace.subItems.length > 0) {
      const estaExpandido = submenuExpandido === enlace.ruta;
      const esActivo = enlace.ruta === "/dashboard/billetera"
        ? location.pathname.startsWith("/dashboard/contabilidad") || location.pathname.startsWith("/dashboard/tarjetas")
        : location.pathname === enlace.ruta;

      const handleClick = () => {
        setSubmenuExpandido(estaExpandido ? null : enlace.ruta);
        // No cerrar el sidebar al click en el grupo padre (Billetera)
      };

      return (
        <div key={enlace.ruta} className="group">
          <button
            type="button"
            onClick={handleClick}
            aria-expanded={estaExpandido}
            aria-controls={`submenu-${enlace.ruta}`}
            className={`sidebar-nav-item appearance-none border-0 flex items-center ${colapsada ? "justify-center px-2" : "gap-3 px-3"} py-2 rounded-lg transition-colors min-w-0 w-full text-left ${
              esActivo
                ? temaClaro
                  ? "bg-emerald-primary/10 text-emerald-primary font-medium"
                  : "bg-emerald-primary/10 text-mint-accent font-medium"
                : temaClaro
                  ? "text-slate-text hover:bg-emerald-primary/5"
                  : "text-bg-cream hover:bg-emerald-primary/5"
            }`}
          >
            <enlace.icono className="flex-shrink-0 w-6 h-6" aria-hidden="true" />
            <span className={clsx("truncate min-w-0 flex-1", colapsada && "hidden")}>
              {enlace.etiqueta}
            </span>
            {!colapsada && (
              <span className="flex-shrink-0 transition-transform duration-200">
                {estaExpandido ? (
                  <ChevronDown className="w-5 h-5 text-current" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-current" aria-hidden="true" />
                )}
              </span>
            )}
          </button>
          <div
            id={`submenu-${enlace.ruta}`}
            role="region"
            aria-label={`Submenú ${enlace.etiqueta}`}
            className={`${!colapsada && estaExpandido ? "block" : "hidden"} overflow-hidden transition-all duration-200`}
          >
            <nav className="pl-2 mt-1 space-y-0.5" aria-label={`Submenú ${enlace.etiqueta}`}>
              {enlace.subItems.map((subItem) => {
                const subEsActivo = location.pathname.startsWith(subItem.ruta);
                return (
                  <NavLink
                    key={subItem.ruta}
                    to={subItem.ruta}
                    aria-label={subItem.etiqueta}
                    onClick={() => {
                      volverArribaSiPaginaActual(subItem.ruta, false);
                      // No cerrar el sidebar al navegar entre submódulos (Contabilidad, Tarjetas, Negocio)
                    }}
                    className={({ isActive }) =>
                      `flex items-center gap-2 px-3 py-1.5 rounded-md transition-colors min-w-0 text-sm ${
                        isActive || subEsActivo
                          ? temaClaro
                            ? "bg-emerald-primary/10 text-emerald-primary font-medium"
                            : "bg-emerald-primary/10 text-mint-accent font-medium"
                          : temaClaro
                            ? "text-slate-text hover:bg-emerald-primary/5"
                            : "text-bg-cream hover:bg-emerald-primary/5"
                      }`
                    }
                  >
                    <subItem.icono className="flex-shrink-0 w-5 h-5 text-current" aria-hidden="true" />
                    <span className="truncate min-w-0">{subItem.etiqueta}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>
      );
    }

    // Enlace normal (sin submenú)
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

  if (avatarSeparado) {
    return (
      <>
        <nav
          className="flex flex-col flex-1 min-h-0 overflow-y-auto sidebar-scroll"
          aria-label="Navegación principal del dashboard"
        >
          {enlacesNavegacion}
        </nav>
        <div className="shrink-0">
          <hr role="separator" aria-hidden="true" className="my-3 border-border-line/20" />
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
      <hr role="separator" aria-hidden="true" className="my-3 border-border-line/20" />
      {bloqueAvatar}
    </nav>
  );
}
