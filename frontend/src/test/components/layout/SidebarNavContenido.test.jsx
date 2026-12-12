/**
 * @uso        Pruebas unitarias para SidebarNavContenido (contenido navegación compartido, spec 007 T4)
 * @funciones  render, screen, userEvent
 * @datos      N/A
 * @eventos    click en avatar, navegación via NavLink
 * @estados    Sin estado propio (stateless)
 * @usadoPor   Vitest
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { obtenerUsuarioActivo } from "../../../features/auth/services";
import SidebarNavContenido from "../../../components/layout/SidebarNavContenido";
import { UsuarioActivoProvider } from "../../../context/UsuarioActivoContext";

vi.mock("../../../features/auth/services", async (importOriginal) => ({
  ...(await importOriginal()),
  hayUsuariosRegistrados: vi.fn().mockResolvedValue(true),
  obtenerUsuarioActivo: vi.fn(),
}));

const USUARIO_SIDEBAR = { idUsuario: "12345678", nombre: "Ana María Ruiz" };

afterEach(() => {
  cleanup();
  window.localStorage.getItem.mockReset();
  window.localStorage.setItem.mockClear();
  window.sessionStorage.getItem.mockReset();
  obtenerUsuarioActivo.mockReset();
});

beforeEach(() => {
  // Mock sessionStorage para que UsuarioActivoProvider crea que hay sesión activa
  window.localStorage.getItem.mockImplementation((key) =>
    key === "finapp_sesion_autenticada" ? "activa" : null,
  );
  // Mock obtenerUsuarioActivo para que devuelva el usuario
  obtenerUsuarioActivo.mockResolvedValue({ datos: USUARIO_SIDEBAR });
});

function RutaActual() {
  const ubicacion = useLocation();
  return <output data-testid="ruta-actual">{ubicacion.pathname}</output>;
}

const renderSidebarNavContenido = (
  props = {},
  initialEntries = ["/dashboard"],
) => {
  const defaultProps = {
    alAbrirUserModal: vi.fn(),
    ...props,
  };

  const result = render(
    <MemoryRouter initialEntries={initialEntries}>
      <SidebarNavContenido {...defaultProps} />
    </MemoryRouter>,
  );
  if (!props.colapsada) {
    const botonBilletera = screen.getByRole("button", { name: /Billetera/i });
    if (botonBilletera.getAttribute("aria-expanded") !== "true") {
      fireEvent.click(botonBilletera);
    }
  }
  return result;
};

describe("SidebarNavContenido", () => {
  describe("renderizado de enlaces de navegación", () => {
    it("renderiza 10 NavLink con href e iconos correctos", () => {
      renderSidebarNavContenido();

      // Verificar los diez enlaces de la navegación lateral (7 principales + 3 submenú Billetera).
      const links = screen.getAllByRole("link");
      expect(links).toHaveLength(10);

      // Verificar cada enlace con su ruta, icono y etiqueta
      const inicioLink = screen.getByRole("link", { name: /Inicio/i });
      expect(inicioLink.getAttribute("href")).toBe("/dashboard");
      expect(inicioLink.querySelector("svg.lucide-house")).toBeTruthy();

      const tarjetasLink = screen.getByRole("link", { name: /Tarjetas/i });
      expect(tarjetasLink.getAttribute("href")).toBe("/dashboard/tarjetas");
      expect(tarjetasLink.querySelector("svg.lucide-credit-card")).toBeTruthy();

      const gruposLink = screen.getByRole("link", { name: /Grupos/i });
      expect(gruposLink.getAttribute("href")).toBe("/dashboard/grupos");
      expect(gruposLink.querySelector("svg.lucide-users")).toBeTruthy();

      const contactosLink = screen.getByRole("link", { name: /Contactos/i });
      expect(contactosLink.getAttribute("href")).toBe("/dashboard/contactos");
      expect(contactosLink.querySelector("svg.lucide-contact")).toBeTruthy();

      const correosLink = screen.getByRole("link", { name: /Correos/i });
      expect(correosLink.getAttribute("href")).toBe("/dashboard/correos");
      expect(correosLink.querySelector("svg")).toBeTruthy();

      const contabilidadLink = screen.getByRole("link", {
        name: /Personal/i,
      });
      expect(contabilidadLink.getAttribute("href")).toBe(
        "/dashboard/contabilidad",
      );
      expect(contabilidadLink.querySelector("svg.lucide-wallet")).toBeTruthy();

      const suscripcionesLink = screen.getByRole("link", {
        name: /Suscripciones/i,
      });
      expect(suscripcionesLink.getAttribute("href")).toBe(
        "/dashboard/suscripciones",
      );
      expect(suscripcionesLink.querySelector("svg.lucide-repeat")).toBeTruthy();

      const almacenamientoLink = screen.getByRole("link", {
        name: /Almacenamiento/i,
      });
      expect(almacenamientoLink.getAttribute("href")).toBe(
        "/dashboard/almacenamiento",
      );
      expect(
        almacenamientoLink.querySelector("svg.lucide-hard-drive"),
      ).toBeTruthy();

      const negocioLink = screen.getByRole("link", { name: /Negocio/i });
      expect(negocioLink.getAttribute("href")).toBe("/dashboard/negocio");
      expect(negocioLink.querySelector("svg.lucide-briefcase")).toBeTruthy();
    });

    it("iconos principales tienen flex-shrink-0 w-6 h-6 y submenú w-5 h-5", () => {
      renderSidebarNavContenido();

      // Buscar solo el nav principal
      const nav = screen.getByRole("navigation", {
        name: /Navegación principal del dashboard/i,
      });
      // El nav principal contiene 7 enlaces principales + 3 submenú = 10 enlaces totales
      const svgs = nav.querySelectorAll("a svg");
      expect(svgs.length).toBe(10);

      // Verificar los 7 iconos principales (w-6 h-6) - son los primeros 7 (enlaces directos del nav)
      // Los enlaces principales son: Inicio, Grupos, Contactos, Correos, Suscripciones, Almacenamiento, Contraseñas
      const mainLinks = [
        "/dashboard",
        "/dashboard/grupos",
        "/dashboard/contactos",
        "/dashboard/correos",
        "/dashboard/suscripciones",
        "/dashboard/almacenamiento",
        "/dashboard/contrasenas",
      ];
      mainLinks.forEach((href) => {
        const link = nav.querySelector(`a[href="${href}"]`);
        expect(link).toBeTruthy();
        const svg = link?.querySelector("svg");
        expect(svg).toBeTruthy();
        expect(svg?.classList.contains("flex-shrink-0")).toBe(true);
        expect(svg?.classList.contains("w-6")).toBe(true);
        expect(svg?.classList.contains("h-6")).toBe(true);
      });

      // Verificar los 3 iconos del submenú (w-5 h-5)
      const submenuLinks = [
        "/dashboard/contabilidad",
        "/dashboard/tarjetas",
        "/dashboard/negocio",
      ];
      submenuLinks.forEach((href) => {
        const link = nav.querySelector(`a[href="${href}"]`);
        expect(link).toBeTruthy();
        const svg = link?.querySelector("svg");
        expect(svg).toBeTruthy();
        expect(svg?.classList.contains("flex-shrink-0")).toBe(true);
        expect(svg?.classList.contains("w-5")).toBe(true);
        expect(svg?.classList.contains("h-5")).toBe(true);
      });
    });

    it("etiquetas tienen truncate y contenedor min-w-0", () => {
      renderSidebarNavContenido();

      const links = screen.getAllByRole("link");
      links.forEach((link) => {
        expect(link.classList.contains("min-w-0")).toBe(true);
        const span = link.querySelector("span");
        expect(span).toBeTruthy();
        expect(span.classList.contains("truncate")).toBe(true);
        expect(span.classList.contains("min-w-0")).toBe(true);
      });
    });
  });

  describe("renderizado de avatar y separador", () => {
    it("renderiza separador hr con clases correctas", () => {
      renderSidebarNavContenido();

      const hr = document.querySelector("hr[role='separator']");
      expect(hr).toBeTruthy();
      expect(hr.classList.contains("border-border-line/20")).toBe(true);
      expect(hr.classList.contains("my-3")).toBe(true);
    });

    it("renderiza avatar con el respaldo del contexto sin usuario activo", () => {
      renderSidebarNavContenido();

      // El avatar es un botón que contiene las iniciales
      const avatarButton = screen.getByRole("button", {
        name: /Cuenta de Usuario Demo/i,
      });
      expect(avatarButton).toBeTruthy();

      // Guarda (spec 015, RF-01): `my-` es un token fantasma que no genera ninguna regla.
      // La comprobación es por token exacto, así que no confunde el `my-3` del separador.
      expect(avatarButton.classList.contains("my-")).toBe(false);

      // Verificar círculo con iniciales
      const avatarCircle = avatarButton.querySelector(
        ".w-10.h-10.rounded-full.bg-emerald-primary",
      );
      expect(avatarCircle).toBeTruthy();
      expect(avatarCircle.textContent).toContain("UD");

      // Verificar nombre y correo no registrado
      expect(avatarButton.textContent).toContain("Cuenta de Usuario Demo");
      expect(avatarButton.textContent).toContain("No registrado");
    });

    it("muestra el usuario activo del contexto con iniciales derivadas del nombre", async () => {
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <UsuarioActivoProvider>
            <SidebarNavContenido alAbrirUserModal={vi.fn()} />
          </UsuarioActivoProvider>
        </MemoryRouter>,
      );

      const avatarButton = await screen.findByRole("button", {
        name: "Cuenta de Ana María Ruiz",
      });

      expect(avatarButton.textContent).toContain("Ana María Ruiz");
      expect(
        avatarButton.querySelector(".w-10.h-10.rounded-full").textContent,
      ).toBe("AM");
      expect(avatarButton.textContent).toContain("No registrado");
      expect(avatarButton.textContent).not.toContain("demo@finapp.local");
      expect(avatarButton.getAttribute("aria-label")).toBe(
        "Cuenta de Ana María Ruiz",
      );
    });

    it("avatar tiene clases correctas: w-10 h-10 rounded-full bg-emerald-primary flex items-center justify-center text-bg-cream font-medium", () => {
      renderSidebarNavContenido();

      const avatarCircle = document.querySelector(
        ".w-10.h-10.rounded-full.bg-emerald-primary.flex.items-center.justify-center.text-bg-cream.font-medium",
      );
      expect(avatarCircle).toBeTruthy();
    });
  });

  describe("interacción con avatar", () => {
    it("click en avatar llama a alAbrirUserModal", async () => {
      const alAbrirUserModal = vi.fn();
      renderSidebarNavContenido({ alAbrirUserModal });

      const avatarButton = screen.getByRole("button", {
        name: /Cuenta de Usuario Demo/i,
      });
      await userEvent.click(avatarButton);

      expect(alAbrirUserModal).toHaveBeenCalledTimes(1);
    });

    it("click en avatar dispara callback una sola vez por click", async () => {
      const alAbrirUserModal = vi.fn();
      renderSidebarNavContenido({ alAbrirUserModal });

      const avatarButton = screen.getByRole("button", {
        name: /Cuenta de Usuario Demo/i,
      });
      await userEvent.click(avatarButton);
      await userEvent.click(avatarButton);

      expect(alAbrirUserModal).toHaveBeenCalledTimes(2);
    });
  });

  describe("sin lógica propia de navegación", () => {
    it("no llama navigate directamente (delega a NavLink)", () => {
      // El componente usa NavLink de react-router-dom, no useNavigate
      // Verificamos que los enlaces son NavLink (renderizan <a> tags)
      renderSidebarNavContenido();

      const links = screen.getAllByRole("link");
      links.forEach((link) => {
        expect(link.tagName).toBe("A");
      });
    });

    it("no tiene estado interno ni efectos secundarios", () => {
      // Componente stateless: solo renderiza según props
      const { rerender } = renderSidebarNavContenido({
        alAbrirUserModal: vi.fn(),
      });

      // Re-render con misma prop no debe causar efectos extra
      rerender(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <SidebarNavContenido alAbrirUserModal={vi.fn()} />
        </MemoryRouter>,
      );

      // Si llegamos aquí sin errores, el componente es stateless
      expect(
        screen.getByRole("navigation", {
          name: /Navegación principal del dashboard/i,
        }),
      ).toBeTruthy();
    });

    it.each([
      ["Contactos", "/dashboard/contactos"],
      ["Correos", "/dashboard/correos"],
    ])("navega desde la sidebar de escritorio a %s", async (etiqueta, ruta) => {
      const usuario = userEvent.setup();
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <SidebarNavContenido alAbrirUserModal={vi.fn()} />
          <RutaActual />
        </MemoryRouter>,
      );

      await usuario.click(screen.getByRole("link", { name: etiqueta }));

      expect(screen.getByTestId("ruta-actual")).toHaveTextContent(ruta);
    });
  });

  describe("accesibilidad", () => {
    it("nav principal tiene aria-label correcto", () => {
      renderSidebarNavContenido();

      const nav = screen.getByRole("navigation", {
        name: /Navegación principal del dashboard/i,
      });
      expect(nav.getAttribute("aria-label")).toBe(
        "Navegación principal del dashboard",
      );
    });

    it("conserva nombres accesibles cuando la sidebar está colapsada", () => {
      renderSidebarNavContenido({ colapsada: true });

      [
        "Inicio",
        "Grupos",
        "Contactos",
        "Correos",
        "Personal",
        "Tarjetas",
        "Negocio",
        "Suscripciones",
        "Almacenamiento",
        "Contraseñas",
      ].forEach((etiqueta) => {
        expect(screen.getByRole("link", { name: etiqueta })).toHaveAttribute(
          "aria-label",
          etiqueta,
        );
      });
    });

    it("iconos principales tienen aria-hidden=true", () => {
      renderSidebarNavContenido();

      const nav = screen.getByRole("navigation", {
        name: /Navegación principal del dashboard/i,
      });
      const icons = nav.querySelectorAll("a svg");
      icons.forEach((icon) => {
        expect(icon.getAttribute("aria-hidden")).toBe("true");
      });
    });

    it("avatar button tiene aria-label descriptivo", () => {
      renderSidebarNavContenido();

      const avatarButton = screen.getByRole("button", {
        name: /Cuenta de Usuario Demo/i,
      });
      expect(avatarButton.getAttribute("aria-label")).toBe(
        "Cuenta de Usuario Demo",
      );
    });

    it("el correo del avatar usa texto con contraste adecuado sobre la sidebar oscura", () => {
      renderSidebarNavContenido();

      expect(screen.getByText("correo No registrado")).toHaveClass(
        "text-bg-cream/70",
      );
    });

    it("separador tiene aria-hidden=true", () => {
      renderSidebarNavContenido();

      const hr = document.querySelector("hr[role='separator']");
      expect(hr).toBeTruthy();
      expect(hr.getAttribute("aria-hidden")).toBe("true");
    });
  });

  describe("estilos y clases", () => {
    it("enlaces activos tienen clases de estado activo", () => {
      renderSidebarNavContenido({}, ["/dashboard/contabilidad"]);

      const activeLink = screen.getByRole("link", { name: /Personal/i });
      expect(activeLink.classList.contains("bg-emerald-primary/10")).toBe(true);
      expect(activeLink.classList.contains("text-mint-accent")).toBe(true);
      expect(activeLink.classList.contains("font-medium")).toBe(true);
    });

    it("enlaces inactivos tienen clases base y hover", () => {
      renderSidebarNavContenido({}, ["/dashboard"]);

      const inactiveLink = screen.getByRole("link", { name: /Personal/i });
      expect(inactiveLink.classList.contains("text-bg-cream")).toBe(true);
      expect(
        inactiveLink.classList.contains("hover:bg-emerald-primary/5"),
      ).toBe(true);
    });

    it("Inicio no queda activo en subrutas del dashboard", () => {
      renderSidebarNavContenido({}, ["/dashboard/tarjetas"]);

      const inicioLink = screen.getByRole("link", { name: /Inicio/i });
      const tarjetasLink = screen.getByRole("link", { name: /Tarjetas/i });
      expect(inicioLink.classList.contains("bg-emerald-primary/10")).toBe(
        false,
      );
      expect(tarjetasLink.classList.contains("bg-emerald-primary/10")).toBe(
        true,
      );
    });
  });
});
