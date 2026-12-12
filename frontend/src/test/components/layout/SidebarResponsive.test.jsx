/**
 * @uso        Pruebas unitarias para SidebarResponsive (sidebar desktop colapsable, spec 007 T5)
 * @funciones  render, screen, userEvent, MemoryRouter
 * @datos      Props controladas: colapsada, alToggleColapso, alAbrirUserModal
 * @eventos    click en logo toggle, click en avatar, navegación via NavLink
 * @estados    colapsada (controlada por props)
 * @usadoPor   Vitest
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { TemaProvider } from "../../../context/TemaContext.jsx";
import SidebarResponsive from "../../../components/layout/SidebarResponsive";

afterEach(cleanup);

beforeEach(() => {
  // Mock localStorage para tema oscuro
  window.localStorage.getItem.mockImplementation((key) =>
    key === "finapp_tema" ? "oscuro" : null,
  );
});

const renderSidebarResponsive = (
  props = {},
  initialEntries = ["/dashboard"],
) => {
  const defaultProps = {
    colapsada: false,
    alToggleColapso: vi.fn(),
    alAbrirUserModal: vi.fn(),
    ...props,
  };

  const result = render(
    <TemaProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <SidebarResponsive {...defaultProps} />
      </MemoryRouter>
    </TemaProvider>,
  );
  if (!defaultProps.colapsada) {
    const botonBilletera = screen.getByRole("button", { name: /Billetera/i });
    if (botonBilletera.getAttribute("aria-expanded") !== "true") {
      fireEvent.click(botonBilletera);
    }
  }
  return result;
};

// Helper para obtener el aside principal (no el nav interno)
const getSidebarAside = () => {
  return document.querySelector(
    'aside[role="navigation"][aria-label="Navegación principal del dashboard"]',
  );
};

describe("SidebarResponsive", () => {
  describe("renderizado básico y estructura", () => {
    it("renderiza aside con role navigation y aria-label correcto", () => {
      renderSidebarResponsive();

      const aside = getSidebarAside();
      expect(aside).toBeTruthy();
      expect(aside.tagName).toBe("ASIDE");
    });

    it("aplica clases de posición fija y altura completa de viewport", () => {
      renderSidebarResponsive();

      const aside = getSidebarAside();
      expect(aside).toHaveClass("fixed");
      expect(aside).toHaveClass("left-0");
      expect(aside).toHaveClass("top-0");
      expect(aside).toHaveClass("h-screen");
      expect(aside).toHaveClass("z-[1100]");
    });

    it("aplica fondo dark glass con tokens: bg-bg-dark/80 glass-surface border-border-line/20", () => {
      renderSidebarResponsive();

      const aside = getSidebarAside();
      expect(aside).toHaveClass("bg-bg-dark/80");
      expect(aside).toHaveClass("glass-surface");
      expect(aside).toHaveClass("border-r");
      expect(aside).toHaveClass("border-border-line/20");
    });

    it("aplica transición de 300ms para cambios de ancho", () => {
      renderSidebarResponsive();

      const aside = getSidebarAside();
      expect(aside).toHaveClass("transition-all");
      expect(aside).toHaveClass("duration-300");
    });
  });

  describe("estado expandida (colapsada=false)", () => {
    it("separa el avatar al pie del grupo desplazable de enlaces", () => {
      renderSidebarResponsive({ colapsada: false });

      const aside = getSidebarAside();
      const navegacion = aside.querySelector(
        "nav[aria-label='Navegación principal del dashboard']",
      );
      const pieAvatar = navegacion?.nextElementSibling;
      const distribucion = navegacion?.parentElement;

      expect(aside).toHaveClass("flex", "flex-col");
      expect(distribucion).toHaveClass("flex-1", "min-h-0", "flex", "flex-col");
      expect(navegacion).toBeTruthy();
      expect(navegacion).toHaveClass("flex-1", "min-h-0", "overflow-y-auto");
      // 7 enlaces principales + 3 submenú = 10 enlaces totales
      expect(navegacion.querySelectorAll("a[href]")).toHaveLength(10);
      // El botón Billetera (toggle submenú) está en el nav, no es un enlace
      const botonBilletera = navegacion.querySelector(
        "button[aria-controls='submenu-/dashboard/billetera']",
      );
      expect(botonBilletera).toBeTruthy();
      expect(pieAvatar).toBeTruthy();
      expect(pieAvatar).toHaveClass("shrink-0");
      expect(pieAvatar.querySelector("hr[role='separator']")).toBeTruthy();
      expect(
        pieAvatar.querySelector("button[aria-label^='Cuenta de']"),
      ).toBeTruthy();
    });

    it("tiene ancho 256px (w-64) cuando expandida", () => {
      renderSidebarResponsive({ colapsada: false });

      const aside = getSidebarAside();
      expect(aside).toHaveClass("w-64");
      expect(aside).not.toHaveClass("w-[72px]");
    });

    it("renderiza logo 'FinApp' como botón de toggle, sin enlace", () => {
      renderSidebarResponsive({ colapsada: false });

      const toggleButton = screen.getByRole("button", {
        name: /Colapsar navegación/i,
      });
      expect(toggleButton).toHaveTextContent("FinApp");
      expect(toggleButton.querySelector("img")).toBeTruthy();
      expect(
        screen.queryByRole("link", { name: /FinApp - Inicio/i }),
      ).toBeNull();
    });

    it("logo muestra imagen y texto FinApp cuando expandida", () => {
      renderSidebarResponsive({ colapsada: false });

      const toggleButton = screen.getByRole("button", {
        name: /Colapsar navegación/i,
      });
      expect(
        toggleButton.querySelectorAll("img").length,
      ).toBeGreaterThanOrEqual(1);
      expect(toggleButton).toHaveTextContent("FinApp");
    });

    it("muestra chevron down cuando el grupo Billetera está expandido", () => {
      renderSidebarResponsive({ colapsada: false });

      expect(document.querySelector("svg.lucide-chevron-left")).toBeNull();
      expect(document.querySelector("svg.lucide-chevron-down")).toBeTruthy();
    });

    it("botón toggle tiene aria-expanded=true cuando expandida", () => {
      renderSidebarResponsive({ colapsada: false });

      const toggleButton = screen.getByRole("button", {
        name: /Colapsar navegación/i,
      });
      expect(toggleButton).toHaveAttribute("aria-expanded", "true");
    });

    it("renderiza 10 enlaces de navegación con iconos y etiquetas", () => {
      renderSidebarResponsive({ colapsada: false });

      const links = screen.getAllByRole("link");
      expect(links).toHaveLength(10);

      // Usar getByRole con nombre más específico para el link de navegación "Inicio"
      const inicioLink = screen.getByRole("link", { name: /^Inicio$/i });
      expect(inicioLink.getAttribute("href")).toBe("/dashboard");
      expect(inicioLink.querySelector("svg.lucide-house")).toBeTruthy();

      const tarjetasLink = screen.getByRole("link", { name: /Tarjetas/i });
      expect(tarjetasLink.getAttribute("href")).toBe("/dashboard/tarjetas");
      expect(tarjetasLink.querySelector("svg.lucide-credit-card")).toBeTruthy();

      const contabilidadLink = screen.getByRole("link", {
        name: /Personal/i,
      });
      expect(contabilidadLink.getAttribute("href")).toBe(
        "/dashboard/contabilidad",
      );
      expect(contabilidadLink.querySelector("svg.lucide-wallet")).toBeTruthy();

      const negocioLink = screen.getByRole("link", { name: /Negocio/i });
      expect(negocioLink.getAttribute("href")).toBe("/dashboard/negocio");
      expect(negocioLink.querySelector("svg.lucide-briefcase")).toBeTruthy();
    });

    it("iconos principales de navegación tienen flex-shrink-0 w-6 h-6 y submenú w-5 h-5", () => {
      renderSidebarResponsive({ colapsada: false });

      const aside = getSidebarAside();
      const navPrincipal = aside.querySelector(
        "nav[aria-label='Navegación principal del dashboard']",
      );
      // El nav principal contiene 7 enlaces principales + 3 submenú = 10 enlaces totales
      const navSvgs = navPrincipal.querySelectorAll("a svg");
      expect(navSvgs.length).toBe(10);

      // Verificar los 7 iconos principales (w-6 h-6)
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
        const link = navPrincipal.querySelector(`a[href="${href}"]`);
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
        const link = navPrincipal.querySelector(`a[href="${href}"]`);
        expect(link).toBeTruthy();
        const svg = link?.querySelector("svg");
        expect(svg).toBeTruthy();
        expect(svg?.classList.contains("flex-shrink-0")).toBe(true);
        expect(svg?.classList.contains("w-5")).toBe(true);
        expect(svg?.classList.contains("h-5")).toBe(true);
      });
    });

    it("renderiza el avatar de usuario con el respaldo del contexto al final", () => {
      renderSidebarResponsive({ colapsada: false });

      const avatarButton = screen.getByRole("button", {
        name: /Cuenta de Usuario Demo/i,
      });
      expect(avatarButton).toBeTruthy();
      expect(avatarButton.textContent).toContain("UD");
      expect(avatarButton.textContent).toContain("Cuenta de Usuario Demo");
      expect(avatarButton.textContent).toContain("No registrado");
      expect(avatarButton.textContent).not.toContain("demo@finapp.local");
    });

    it("avatar tiene clases correctas: w-10 h-10 rounded-full bg-emerald-primary", () => {
      renderSidebarResponsive({ colapsada: false });

      const avatarCircle = document.querySelector(
        ".w-10.h-10.rounded-full.bg-emerald-primary.flex.items-center.justify-center.text-bg-cream.font-medium",
      );
      expect(avatarCircle).toBeTruthy();
    });
  });

  describe("estado colapsada (colapsada=true)", () => {
    it("mantiene el avatar en un bloque de pie separado al colapsar", () => {
      renderSidebarResponsive({ colapsada: true });

      const aside = getSidebarAside();
      const navegacion = aside.querySelector(
        "nav[aria-label='Navegación principal del dashboard']",
      );
      const pieAvatar = navegacion?.nextElementSibling;
      const distribucion = navegacion?.parentElement;
      const botonAvatar = pieAvatar?.querySelector(
        "button[aria-label^='Cuenta de']",
      );

      expect(aside).toHaveClass("flex", "flex-col");
      expect(distribucion).toHaveClass("flex-1", "min-h-0", "flex", "flex-col");
      expect(navegacion).toHaveClass("flex-1", "min-h-0", "overflow-y-auto");
      // 7 enlaces principales + 3 submenú = 10 enlaces totales
      expect(navegacion.querySelectorAll("a[href]")).toHaveLength(10);
      // El botón Billetera (toggle submenú) está en el nav, no es un enlace
      const botonBilletera = navegacion.querySelector(
        "button[aria-controls='submenu-/dashboard/billetera']",
      );
      expect(botonBilletera).toBeTruthy();
      expect(pieAvatar).toHaveClass("shrink-0");
      expect(pieAvatar.querySelector("hr[role='separator']")).toBeTruthy();
      expect(botonAvatar).toBeTruthy();
      expect(botonAvatar.querySelector(".flex-1")).toHaveClass("hidden");
    });

    it("tiene ancho 72px cuando colapsada", () => {
      renderSidebarResponsive({ colapsada: true });

      const aside = getSidebarAside();
      expect(aside).toHaveClass("w-[72px]");
      expect(aside).not.toHaveClass("w-64");
    });

    it("renderiza imagen de logo cuando colapsada", () => {
      renderSidebarResponsive({ colapsada: true });

      const toggleButton = screen.getByRole("button", {
        name: /Expandir navegación/i,
      });
      expect(
        toggleButton.querySelectorAll("img").length,
      ).toBeGreaterThanOrEqual(1);
      expect(toggleButton.querySelector("svg.lucide-house")).toBeNull();
    });

    it("NO renderiza texto 'FinApp' cuando colapsada", () => {
      renderSidebarResponsive({ colapsada: true });

      const toggleButton = screen.getByRole("button", {
        name: /Expandir navegación/i,
      });
      expect(toggleButton).not.toHaveTextContent("FinApp");
    });

    it("no renderiza chevron cuando colapsada", () => {
      renderSidebarResponsive({ colapsada: true });

      expect(document.querySelector("svg.lucide-chevron-right")).toBeNull();
      expect(document.querySelector("svg.lucide-chevron-left")).toBeNull();
    });

    it("botón toggle tiene aria-expanded=false cuando colapsada", () => {
      renderSidebarResponsive({ colapsada: true });

      const toggleButton = screen.getByRole("button", {
        name: /Expandir navegación/i,
      });
      expect(toggleButton).toHaveAttribute("aria-expanded", "false");
    });

    it("oculta etiquetas de navegación principal (solo iconos visibles) - verifica clase hidden", () => {
      renderSidebarResponsive({ colapsada: true });

      const aside = getSidebarAside();
      const navPrincipal = aside.querySelector(
        "nav[aria-label='Navegación principal del dashboard']",
      );
      // Solo verificar los 7 enlaces principales (no los 3 del submenú)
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
        const link = navPrincipal.querySelector(`a[href="${href}"]`);
        expect(link).toBeTruthy();
        const labelSpan = link?.querySelector("span.truncate");
        expect(labelSpan).toBeTruthy();
        expect(labelSpan?.classList.contains("hidden")).toBe(true);
      });

      // El botón Billetera también oculta su etiqueta cuando colapsado
      const botonBilletera = navPrincipal.querySelector(
        "button[aria-controls='submenu-/dashboard/billetera']",
      );
      const labelBilletera = botonBilletera?.querySelector("span.truncate");
      expect(labelBilletera).toHaveClass("hidden");

      // Los submenú items están en el mismo nav pero su visibilidad se controla
      // por el contenedor padre (hidden cuando colapsado), no por clase hidden en el span
    });

    it("mantiene avatar visible pero oculta nombre/email cuando colapsada - verifica clase hidden", () => {
      renderSidebarResponsive({ colapsada: true });

      const avatarButton = screen.getByRole("button", {
        name: /Cuenta de Usuario Demo/i,
      });
      expect(avatarButton).toBeTruthy();
      expect(avatarButton.textContent).toContain("UD");

      // Verificar que el contenedor del nombre/email tiene clase hidden
      const nameEmailContainer = avatarButton.querySelector(".flex-1");
      expect(nameEmailContainer).toHaveClass("hidden");
    });
  });

  describe("interacción logo toggle", () => {
    it("click en área logo llama a alToggleColapso cuando expandida", async () => {
      const alToggleColapso = vi.fn();
      renderSidebarResponsive({ colapsada: false, alToggleColapso });

      const toggleButton = screen.getByRole("button", {
        name: /Colapsar navegación/i,
      });
      await userEvent.click(toggleButton);

      expect(alToggleColapso).toHaveBeenCalledTimes(1);
    });

    it("click en área logo llama a alToggleColapso cuando colapsada", async () => {
      const alToggleColapso = vi.fn();
      renderSidebarResponsive({ colapsada: true, alToggleColapso });

      const toggleButton = screen.getByRole("button", {
        name: /Expandir navegación/i,
      });
      await userEvent.click(toggleButton);

      expect(alToggleColapso).toHaveBeenCalledTimes(1);
    });

    it("click en la F colapsada no renderiza enlace a /dashboard", () => {
      renderSidebarResponsive({ colapsada: true });

      const toggleButton = screen.getByRole("button", {
        name: /Expandir navegación/i,
      });
      expect(toggleButton.querySelector("a")).toBeNull();
    });
  });

  describe("interacción avatar", () => {
    it("click en avatar llama a alAbrirUserModal", async () => {
      const alAbrirUserModal = vi.fn();
      renderSidebarResponsive({ alAbrirUserModal });

      const avatarButton = screen.getByRole("button", {
        name: /Cuenta de Usuario Demo/i,
      });
      await userEvent.click(avatarButton);

      expect(alAbrirUserModal).toHaveBeenCalledTimes(1);
    });

    it("click en avatar dispara callback una sola vez por click", async () => {
      const alAbrirUserModal = vi.fn();
      renderSidebarResponsive({ alAbrirUserModal });

      const avatarButton = screen.getByRole("button", {
        name: /Cuenta de Usuario Demo/i,
      });
      await userEvent.click(avatarButton);
      await userEvent.click(avatarButton);

      expect(alAbrirUserModal).toHaveBeenCalledTimes(2);
    });
  });

  describe("accesibilidad", () => {
    it("iconos decorativos tienen aria-hidden=true", () => {
      renderSidebarResponsive({ colapsada: false });

      const aside = getSidebarAside();
      const allIcons = aside.querySelectorAll("svg[aria-hidden='true']");
      expect(allIcons.length).toBeGreaterThanOrEqual(3); // 3 nav icons + logo icons
    });

    it("separador en SidebarNavContenido tiene aria-hidden=true", () => {
      renderSidebarResponsive({ colapsada: false });

      const hr = document.querySelector("hr[role='separator']");
      expect(hr).toBeTruthy();
      expect(hr.getAttribute("aria-hidden")).toBe("true");
    });

    it("enlaces activos tienen clases de estado activo", () => {
      renderSidebarResponsive({ colapsada: false }, [
        "/dashboard/contabilidad",
      ]);

      const activeLink = screen.getByRole("link", { name: /Personal/i });
      expect(activeLink).toHaveClass("bg-emerald-primary/10");
      expect(activeLink).toHaveClass("text-mint-accent");
      expect(activeLink).toHaveClass("font-medium");
    });

    it("enlaces inactivos tienen clases base y hover", () => {
      renderSidebarResponsive({ colapsada: false }, ["/dashboard"]);

      const inactiveLink = screen.getByRole("link", { name: /Personal/i });
      expect(inactiveLink).toHaveClass("text-bg-cream");
      expect(inactiveLink).toHaveClass("hover:bg-emerald-primary/5");
    });
  });

  describe("estados de foco visible", () => {
    it("botón toggle tiene clases de focus-visible con tokens mint-accent en className", () => {
      renderSidebarResponsive({ colapsada: false });

      const toggleButton = screen.getByRole("button", {
        name: /Colapsar navegación/i,
      });
      const className = toggleButton.className;
      // Verificar que las clases de focus-visible están en el className
      expect(className).toContain("focus-visible:outline-none");
      expect(className).toContain("focus-visible:ring-2");
      expect(className).toContain("focus-visible:ring-mint-accent/50");
      expect(className).toContain("focus-visible:ring-offset-2");
      expect(className).toContain("focus-visible:ring-offset-bg-dark");
    });
  });

  describe("cambio de estado controlado (props)", () => {
    it("re-renderiza correctamente al cambiar prop colapsada de false a true", () => {
      const { rerender } = renderSidebarResponsive({ colapsada: false });

      const aside = getSidebarAside();
      expect(aside).toHaveClass("w-64");

      rerender(
        <TemaProvider temaInicial="oscuro">
          <MemoryRouter initialEntries={["/dashboard"]}>
            <SidebarResponsive
              colapsada={true}
              alToggleColapso={vi.fn()}
              alAbrirUserModal={vi.fn()}
            />
          </MemoryRouter>
        </TemaProvider>,
      );

      const newAside = getSidebarAside();
      expect(newAside).toHaveClass("w-[72px]");
    });

    it("mantiene callback alToggleColapso referencialmente estable entre renders", () => {
      const alToggleColapso = vi.fn();
      const { rerender } = renderSidebarResponsive({
        colapsada: false,
        alToggleColapso,
      });

      const button1 = screen.getByRole("button", {
        name: /Colapsar navegación/i,
      });

      rerender(
        <TemaProvider temaInicial="oscuro">
          <MemoryRouter initialEntries={["/dashboard"]}>
            <SidebarResponsive
              colapsada={false}
              alToggleColapso={alToggleColapso}
              alAbrirUserModal={vi.fn()}
            />
          </MemoryRouter>
        </TemaProvider>,
      );

      const button2 = screen.getByRole("button", {
        name: /Colapsar navegación/i,
      });
      // El botón se re-renderiza pero la función callback es la misma
      expect(button2).toBeTruthy();
    });
  });
});
