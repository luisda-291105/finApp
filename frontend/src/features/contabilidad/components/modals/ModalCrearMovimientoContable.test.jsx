import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ModalCrearMovimientoContable from "./ModalCrearMovimientoContable";

vi.mock("../../services/catalogosService", () => ({
  listarMediosPago: vi.fn().mockResolvedValue({
    tipo: "ok",
    datos: [{ nombre: "Efectivo" }, { nombre: "Nequi" }],
  }),
  crearMedioPago: vi.fn().mockResolvedValue({
    tipo: "ok",
    datos: { nombre: "Nequi" },
  }),
}));

describe("ModalCrearMovimientoContable", () => {
  it("permite crear un movimiento manual con los campos requeridos y opcionales vacíos", async () => {
    const user = userEvent.setup();
    const alGuardar = vi.fn().mockResolvedValue(undefined);
    const alCerrar = vi.fn();

    render(
      <ModalCrearMovimientoContable
        abierto
        modo="crear"
        contactos={[
          { idContacto: "c-1", nombre: "Proveedor Alfa", empresa: "Alfa SAS" },
        ]}
        alCerrar={alCerrar}
        alGuardar={alGuardar}
      />,
    );

    const inputValor = screen.getByLabelText(/Valor \(COP\)/i);
    await user.type(inputValor, "-150000");
    expect(inputValor).toHaveValue("150.000");

    const radioIngreso = screen.getByRole("radio", { name: "Ingreso" });
    const radioGasto = screen.getByRole("radio", { name: "Gasto" });
    const radioPersonal = screen.getByRole("radio", { name: "Personal" });
    const radioNegocio = screen.getByRole("radio", { name: "Negocio" });

    expect(radioIngreso).toHaveAttribute("aria-checked", "false");
    expect(radioNegocio).toHaveAttribute("aria-checked", "false");

    await user.click(radioIngreso);
    expect(radioIngreso).toHaveAttribute("aria-checked", "true");
    expect(radioIngreso).toHaveAttribute("data-selected", "true");
    expect(radioIngreso).toHaveClass("chip-accion", "bg-emerald-primary");
    expect(radioGasto).toHaveAttribute("aria-checked", "false");

    await user.click(radioNegocio);
    expect(radioNegocio).toHaveAttribute("aria-checked", "true");
    expect(radioNegocio).toHaveAttribute("data-selected", "true");
    expect(radioNegocio).toHaveClass("chip-accion", "bg-emerald-primary");
    expect(radioPersonal).toHaveAttribute("aria-checked", "false");

    await user.type(screen.getByLabelText(/Descripción/i), "Venta servicio");

    await user.click(screen.getByRole("button", { name: "Guardar movimiento" }));

    expect(alGuardar).toHaveBeenCalledWith(
      expect.objectContaining({
        fecha: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        valor: 150000,
        tipo: "ingreso",
        ambito: "negocio",
        descripcion: "Venta servicio",
        medio_pago: null,
        categoria: null,
        referencia: null,
        tercero_id: null,
        tarifa_iva: null,
        retencion: null,
        adjunto: null,
        nota: null,
      }),
    );
    expect(alCerrar).toHaveBeenCalledTimes(1);
  });

  it("envía los campos opcionales cuando son diligenciados", async () => {
    const user = userEvent.setup();
    const alGuardar = vi.fn().mockResolvedValue(undefined);

    render(
      <ModalCrearMovimientoContable
        abierto
        modo="crear"
        contactos={[
          { idContacto: "c-1", nombre: "Cliente Beta", empresa: "Beta Ltda" },
        ]}
        alCerrar={vi.fn()}
        alGuardar={alGuardar}
      />,
    );

    await user.click(screen.getByRole("radio", { name: "Bolsillo" }));
    await user.click(screen.getByRole("radio", { name: "Negocio" }));
    await user.type(screen.getByLabelText(/Valor \(COP\)/i), "200000");
    await user.type(screen.getByLabelText(/Descripción/i), "Aporte reserva");
    await user.click(screen.getByLabelText(/Medio de pago/i));
    await user.click(screen.getByRole("button", { name: "Nequi" }));
    await user.selectOptions(screen.getByLabelText(/Categoría/i), "Servicios");
    await user.type(screen.getByLabelText(/Referencia/i), "CUFE-123");
    await user.selectOptions(screen.getByLabelText(/Tercero/i), "c-1");
    await user.type(screen.getByLabelText(/Tarifa IVA/i), "19");
    await user.type(screen.getByLabelText(/Retención/i), "10000");
    await user.type(
      screen.getByLabelText(/Adjunto/i),
      "https://ejemplo.com/soporte.pdf",
    );
    await user.type(screen.getByLabelText(/Nota/i), "Reserva mensual");

    await user.click(screen.getByRole("button", { name: "Guardar movimiento" }));

    expect(alGuardar).toHaveBeenCalledWith(
      expect.objectContaining({
        valor: 200000,
        tipo: "bolsillo",
        ambito: "negocio",
        descripcion: "Aporte reserva",
        medio_pago: "Nequi",
        categoria: "Servicios",
        referencia: "CUFE-123",
        tercero_id: "c-1",
        tarifa_iva: 19,
        retencion: 10000,
        adjunto: "https://ejemplo.com/soporte.pdf",
        nota: "Reserva mensual",
      }),
    );
  });
});
