import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CredencialCard from "./CredencialCard";

describe("CredencialCard", () => {
  it("muestra nombre, dominio y usuario manteniendo oculta la contraseña", () => {
    render(
      <CredencialCard
        credencial={{
          idCredencial: "cred-1",
          nombre: "GitHub",
          dominio: "github.com",
          usuario: "ana@ejemplo.com",
          contrasena: "NoDebeRenderizarse!",
        }}
        alRevelar={vi.fn()}
        alEditar={vi.fn()}
        alEliminar={vi.fn()}
      />,
    );

    expect(screen.getByText("GitHub")).toBeInTheDocument();
    expect(screen.getByText("github.com")).toBeInTheDocument();
    expect(screen.getByText("Usuario: ana@ejemplo.com")).toBeInTheDocument();
    expect(screen.getByLabelText("Contraseña oculta")).toHaveTextContent("••••••••");
    expect(screen.queryByText("NoDebeRenderizarse!")).not.toBeInTheDocument();
  });

  it("muestra respaldo cuando no hay usuario y dispara acciones de revelar, editar y eliminar", async () => {
    const user = userEvent.setup();
    const alRevelar = vi.fn();
    const alEditar = vi.fn();
    const alEliminar = vi.fn();

    render(
      <CredencialCard
        credencial={{
          idCredencial: "cred-2",
          recurso: "Banco",
          usuario: "",
        }}
        alRevelar={alRevelar}
        alEditar={alEditar}
        alEliminar={alEliminar}
      />,
    );

    expect(screen.getByText("Usuario: Sin usuario asociado")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Abrir credencial Banco" }));
    await user.click(screen.getByRole("button", { name: "Editar Banco" }));
    await user.click(screen.getByRole("button", { name: "Eliminar Banco" }));

    expect(alRevelar).toHaveBeenCalledTimes(1);
    expect(alEditar).toHaveBeenCalledTimes(1);
    expect(alEliminar).toHaveBeenCalledTimes(1);
  });
});
