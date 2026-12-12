import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../services/credencialesService", () => ({
  listarHistorialContrasenas: vi.fn(),
}));

import { listarHistorialContrasenas } from "../../services/credencialesService";
import ContrasenaModal from "./ContrasenaModal";

describe("ContrasenaModal", () => {
  const credencialBase = {
    idCredencial: "cred-1",
    nombre: "GitHub",
    dominio: "github.com",
    usuario: "ana@ejemplo.com",
    descripcion: "Cuenta personal",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
  });

  it("no renderiza nada cuando está cerrada", () => {
    render(
      <ContrasenaModal
        credencial={credencialBase}
        abierta={false}
        cargando={false}
        error=""
        contrasena="secreto"
        alCerrar={vi.fn()}
      />,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("oculta la contraseña inicialmente, permite mostrarla y copiar usuario o contraseña", async () => {
    const user = userEvent.setup();
    render(
      <ContrasenaModal
        credencial={credencialBase}
        abierta
        cargando={false}
        error=""
        contrasena="MiClaveSecreta!2026"
        alCerrar={vi.fn()}
      />,
    );
    const clipboardSpy = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("••••••••")).toBeInTheDocument();
    expect(screen.queryByText("MiClaveSecreta!2026")).not.toBeInTheDocument();

    const botonMostrar = screen.getByRole("button", { name: "Mostrar contraseña" });
    await user.click(botonMostrar);
    expect(screen.getByText("MiClaveSecreta!2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ocultar contraseña" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "Copiar contraseña" }));
    expect(clipboardSpy).toHaveBeenCalledWith("MiClaveSecreta!2026");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Contraseña copiada al portapapeles.",
    );

    await user.click(screen.getByRole("button", { name: "Copiar nombre de usuario" }));
    expect(clipboardSpy).toHaveBeenCalledWith("ana@ejemplo.com");
  });

  it("carga y permite revelar entradas del historial de contraseñas", async () => {
    const user = userEvent.setup();
    listarHistorialContrasenas.mockResolvedValue({
      datos: [
        {
          id_historial: "hist-1",
          usuario_acceso: "ana@ejemplo.com",
          contrasena: "ClaveVieja!99",
          fecha_guardado: "2026-01-10T10:00:00Z",
        },
      ],
    });

    render(
      <ContrasenaModal
        credencial={credencialBase}
        abierta
        cargando={false}
        error=""
        contrasena="ClaveActual!2026"
        alCerrar={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Ver historial" }));

    await waitFor(() => {
      expect(listarHistorialContrasenas).toHaveBeenCalledWith("cred-1");
    });

    expect(screen.queryByText("ClaveVieja!99")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Mostrar contraseña histórica" }),
    );
    expect(screen.getByText("ClaveVieja!99")).toBeInTheDocument();
  });

  it("muestra estado de carga y de error correctamente", () => {
    const { rerender } = render(
      <ContrasenaModal
        credencial={credencialBase}
        abierta
        cargando
        error=""
        contrasena=""
        alCerrar={vi.fn()}
      />,
    );

    expect(screen.getByText("Consultando contraseña…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mostrar contraseña" })).toBeDisabled();

    rerender(
      <ContrasenaModal
        credencial={credencialBase}
        abierta
        cargando={false}
        error="No se pudo consultar esta contraseña."
        contrasena=""
        alCerrar={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se pudo consultar esta contraseña.",
    );
  });
});
