import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TelefonosInput from "../../../features/contactos/components/forms/TelefonosInput";

afterEach(cleanup);

describe("TelefonosInput", () => {
  it("rechaza números colombianos móviles con menos de diez dígitos", async () => {
    const usuario = userEvent.setup();
    const alCambiar = vi.fn();
    render(<TelefonosInput valor="" alCambiar={alCambiar} />);

    await usuario.type(screen.getByPlaceholderText(/300 123 4567/), "300123456");
    await usuario.keyboard("{Enter}");

    expect(alCambiar).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/10 dígitos/);
  });

  it("normaliza celular colombiano de diez dígitos al formato +57", async () => {
    const usuario = userEvent.setup();
    const alCambiar = vi.fn();
    render(<TelefonosInput valor="" alCambiar={alCambiar} />);

    await usuario.type(screen.getByPlaceholderText(/300 123 4567/), "3001234567");
    await usuario.keyboard("{Enter}");

    expect(alCambiar).toHaveBeenCalledWith("+57 300 123 4567");
  });

  it("exige que el número móvil +57 empiece en 3", async () => {
    const usuario = userEvent.setup();
    const alCambiar = vi.fn();
    render(<TelefonosInput valor="" alCambiar={alCambiar} />);

    await usuario.type(screen.getByPlaceholderText(/300 123 4567/), "+57 4001234567");
    await usuario.keyboard("{Enter}");

    expect(alCambiar).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/empezar por 3/i);
  });
});
