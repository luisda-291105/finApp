import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/credencialesService", () => ({
  listarCredenciales: vi.fn(),
  guardarCredencial: vi.fn(),
  eliminarCredencial: vi.fn(),
  revelarContrasena: vi.fn(),
  listarHistorialContrasenas: vi.fn(),
}));

import {
  eliminarCredencial,
  listarCredenciales,
  revelarContrasena,
} from "../services/credencialesService";
import CredencialesPage from "./CredencialesPage";

describe("CredencialesPage", () => {
  const credencialesMock = [
    {
      id_credencial: "cred-1",
      nombre: "GitHub",
      dominio: "github.com",
      recurso: "github.com",
      usuario_acceso: "ana@ejemplo.com",
      descripcion: "Cuenta de trabajo",
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("muestra estado vacío cuando no hay credenciales guardadas", async () => {
    listarCredenciales.mockResolvedValue({ tipo: "ok", datos: [] });

    render(<CredencialesPage />);

    expect(
      await screen.findByText("Tu bóveda está lista"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Crear primera credencial" }),
    ).toBeInTheDocument();
  });

  it("muestra error y permite reintentar la carga", async () => {
    const user = userEvent.setup();
    listarCredenciales
      .mockRejectedValueOnce(new Error("Fallo de red"))
      .mockResolvedValueOnce({ tipo: "ok", datos: credencialesMock });

    render(<CredencialesPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Fallo de red");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("GitHub")).toBeInTheDocument();
    expect(listarCredenciales).toHaveBeenCalledTimes(2);
  });

  it("busca por término con debounce y permite limpiar la búsqueda", async () => {
    const user = userEvent.setup();
    listarCredenciales.mockResolvedValue({ tipo: "ok", datos: credencialesMock });

    render(<CredencialesPage />);
    await screen.findByText("GitHub");

    const buscador = screen.getByPlaceholderText("Buscar credenciales");
    await user.type(buscador, "github");

    await waitFor(() => {
      expect(listarCredenciales).toHaveBeenCalledWith("github");
    });

    await user.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
    expect(buscador).toHaveValue("");
  });

  it("revela la contraseña al abrir una credencial", async () => {
    const user = userEvent.setup();
    listarCredenciales.mockResolvedValue({ tipo: "ok", datos: credencialesMock });
    revelarContrasena.mockResolvedValue({
      tipo: "ok",
      datos: { id_credencial: "cred-1", contrasena: "SecretoRevelado!2026" },
    });

    render(<CredencialesPage />);
    await screen.findByText("GitHub");

    await user.click(
      screen.getByRole("button", { name: "Abrir credencial GitHub" }),
    );

    await waitFor(() => {
      expect(revelarContrasena).toHaveBeenCalledWith("cred-1");
    });
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
    expect(screen.getByText("SecretoRevelado!2026")).toBeInTheDocument();
  });

  it("elimina una credencial tras confirmar en el diálogo", async () => {
    const user = userEvent.setup();
    listarCredenciales.mockResolvedValue({ tipo: "ok", datos: credencialesMock });
    eliminarCredencial.mockResolvedValue({ tipo: "ok" });

    render(<CredencialesPage />);
    await screen.findByText("GitHub");

    await user.click(screen.getByRole("button", { name: "Eliminar GitHub" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Eliminar credencial" }),
    );

    await waitFor(() => {
      expect(eliminarCredencial).toHaveBeenCalledWith("cred-1");
    });
    expect(screen.queryByText("GitHub")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Se eliminó github.com.",
    );
  });
});
