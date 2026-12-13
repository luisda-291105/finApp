import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SelectorMedioPago } from "../../../components/ui";

afterEach(cleanup);

describe("SelectorMedioPago", () => {
  it("muestra el medio seleccionado y abre la lista debajo del disparador", async () => {
    const usuario = userEvent.setup();
    render(
      <SelectorMedioPago
        id="medio-prueba"
        value="Transferencia"
        onChange={() => {}}
        opciones={["Efectivo", "Nequi"]}
      />,
    );

    const disparador = screen.getByRole("button", { name: "Transferencia" });
    expect(disparador).toHaveAttribute("aria-expanded", "false");

    await usuario.click(disparador);

    expect(
      screen.getByRole("dialog", { name: "Elegir medio de pago" }),
    ).toBeInTheDocument();
    expect(disparador).toHaveAttribute("aria-expanded", "true");
  });

  it("filtra el catálogo por texto sin distinguir acentos", async () => {
    const usuario = userEvent.setup();
    render(
      <SelectorMedioPago
        value=""
        onChange={() => {}}
        opciones={["Efectivo", "Tarjeta débito", "Nequi"]}
      />,
    );

    await usuario.click(screen.getByRole("button", { name: /Selecciona un medio/i }));
    await usuario.type(screen.getByLabelText("Buscar medio de pago"), "debito");

    expect(screen.getByRole("button", { name: "Tarjeta débito" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Efectivo" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Nequi" })).toBeNull();
  });

  it("llama a onChange con la opción elegida y cierra la lista", async () => {
    const usuario = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SelectorMedioPago
        value=""
        onChange={onChange}
        opciones={["Efectivo", "Nequi"]}
      />,
    );

    await usuario.click(screen.getByRole("button", { name: /Selecciona un medio/i }));
    await usuario.click(screen.getByRole("button", { name: "Nequi" }));

    expect(onChange).toHaveBeenCalledWith("Nequi");
    expect(screen.queryByRole("dialog", { name: "Elegir medio de pago" })).toBeNull();
  });

  it("registra un medio nuevo cuando el filtro no encuentra coincidencias", async () => {
    const usuario = userEvent.setup();
    const onChange = vi.fn();
    const alCrear = vi.fn().mockResolvedValue("Daviplata");
    render(
      <SelectorMedioPago
        value=""
        onChange={onChange}
        opciones={["Efectivo", "Nequi"]}
        alCrear={alCrear}
      />,
    );

    await usuario.click(screen.getByRole("button", { name: /Selecciona un medio/i }));
    await usuario.type(screen.getByLabelText("Buscar medio de pago"), "Daviplata");
    await usuario.click(screen.getByRole("button", { name: /Usar «Daviplata»/i }));

    expect(alCrear).toHaveBeenCalledWith("Daviplata");
    expect(onChange).toHaveBeenCalledWith("Daviplata");
    expect(screen.queryByRole("dialog", { name: "Elegir medio de pago" })).toBeNull();
  });

  it("Escape cierra la lista y devuelve el foco al disparador", async () => {
    const usuario = userEvent.setup();
    render(<SelectorMedioPago value="" onChange={() => {}} opciones={["Efectivo"]} />);

    const disparador = screen.getByRole("button", { name: /Selecciona un medio/i });
    await usuario.click(disparador);
    fireEvent.keyDown(screen.getByRole("button", { name: "Sin medio de pago" }), {
      key: "Escape",
    });

    expect(screen.queryByRole("dialog", { name: "Elegir medio de pago" })).toBeNull();
    expect(document.activeElement).toBe(disparador);
  });
});
