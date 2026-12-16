import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ModalBolsillo from "../../../features/contabilidad/components/modals/ModalBolsillo";

afterEach(cleanup);

describe("ModalBolsillo", () => {
  it("ofrece tipos de plantilla y crea un bolsillo AHORRO", async () => {
    const usuario = userEvent.setup();
    const alGuardar = vi.fn().mockResolvedValue(undefined);
    render(<ModalBolsillo abierto modo="crear" alGuardar={alGuardar} alCerrar={vi.fn()} />);

    expect(screen.getByRole("combobox", { name: "Tipo del bolsillo" })).toHaveValue("AHORRO");
    expect(screen.getByRole("option", { name: "COBRO" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "DEUDA" })).toBeInTheDocument();
    await usuario.type(screen.getByLabelText("Nombre del bolsillo"), "Viajes");
    await usuario.click(screen.getByRole("button", { name: "Crear bolsillo" }));

    expect(alGuardar).toHaveBeenCalledWith({
      nombre: "Viajes",
      tipo: "AHORRO",
      meta: 0,
      fechaObjetivo: null,
    });
  });

  it("agrupa el valor de la meta mientras se escriben los dígitos", async () => {
    const usuario = userEvent.setup();
    render(<ModalBolsillo abierto modo="crear" alGuardar={vi.fn()} alCerrar={vi.fn()} />);
    const meta = screen.getByLabelText("Meta (COP, opcional)");
    expect(meta).toHaveValue("");
    await usuario.type(meta, "12000");
    expect(meta).toHaveValue("12.000");
  });

  it("limita la fecha objetivo a una fecha posterior a hoy", () => {
    render(<ModalBolsillo abierto modo="crear" alGuardar={vi.fn()} alCerrar={vi.fn()} />);
    const hoy = new Date();
    const fechaLocal = [
      hoy.getFullYear(),
      String(hoy.getMonth() + 1).padStart(2, "0"),
      String(hoy.getDate()).padStart(2, "0"),
    ].join("-");
    expect(screen.getByLabelText("Fecha objetivo (opcional)")).toHaveAttribute("min", fechaLocal);
  });

  it("crea un COBRO con saldo pendiente y configuración avanzada", async () => {
    const usuario = userEvent.setup();
    const alGuardar = vi.fn().mockResolvedValue(undefined);
    render(<ModalBolsillo abierto modo="crear" alGuardar={alGuardar} alCerrar={vi.fn()} />);

    await usuario.type(screen.getByLabelText("Nombre del bolsillo"), "Préstamo amigo");
    await usuario.selectOptions(screen.getByRole("combobox", { name: "Tipo del bolsillo" }), "COBRO");
    await usuario.type(screen.getByLabelText("Contraparte"), "amigo");
    await usuario.type(screen.getByLabelText("Monto original (COP)"), "200000");
    await usuario.type(screen.getByLabelText("Saldo pendiente (COP)"), "200000");
    await usuario.click(screen.getByRole("button", { name: "Configuración avanzada (opcional)" }));
    await usuario.type(screen.getByLabelText(/Tasa de interés/), "1.5");
    await usuario.type(screen.getByLabelText("Cuotas programadas"), "4");
    await usuario.click(screen.getByRole("button", { name: "Crear bolsillo" }));

    expect(alGuardar).toHaveBeenCalledWith(expect.objectContaining({
      nombre: "Préstamo amigo",
      tipo: "COBRO",
      contraparte: "amigo",
      montoOriginal: 200000,
      saldoPendiente: 200000,
      configuracionAvanzada: { tasaInteres: 1.5, cuotasProgramadas: 4 },
    }));
  });

  it("usa el monto original como saldo pendiente cuando se deja vacío", async () => {
    const usuario = userEvent.setup();
    const alGuardar = vi.fn().mockResolvedValue(undefined);
    render(<ModalBolsillo abierto modo="crear" alGuardar={alGuardar} alCerrar={vi.fn()} />);

    await usuario.type(screen.getByLabelText("Nombre del bolsillo"), "Préstamo amigo");
    await usuario.selectOptions(screen.getByRole("combobox", { name: "Tipo del bolsillo" }), "COBRO");
    await usuario.type(screen.getByLabelText("Contraparte"), "amigo");
    await usuario.type(screen.getByLabelText("Monto original (COP)"), "200000");
    expect(screen.getByLabelText("Monto original (COP)")).toHaveAttribute("placeholder", "Ej. 200.000");
    expect(screen.getByLabelText("Saldo pendiente (COP)")).toHaveAttribute("placeholder", "Igual al monto original");
    await usuario.click(screen.getByRole("button", { name: "Crear bolsillo" }));

    expect(alGuardar).toHaveBeenCalledWith(expect.objectContaining({
      montoOriginal: 200000,
      saldoPendiente: 200000,
    }));
  });

  it("vincula COBRO con un contacto y envía el identificador a FastAPI", async () => {
    const usuario = userEvent.setup();
    const alGuardar = vi.fn().mockResolvedValue(undefined);
    render(
      <ModalBolsillo
        abierto
        modo="crear"
        contactos={[{ idContacto: "contacto-1", nombre: "Amigo" }]}
        alGuardar={alGuardar}
        alCerrar={vi.fn()}
      />,
    );
    await usuario.type(screen.getByLabelText("Nombre del bolsillo"), "Préstamo");
    await usuario.selectOptions(screen.getByRole("combobox", { name: "Tipo del bolsillo" }), "COBRO");
    await usuario.click(screen.getByRole("combobox", { name: "Buscar contacto relacionado" }));
    await usuario.click(screen.getByRole("option", { name: "Amigo" }));
    await usuario.type(screen.getByLabelText("Monto original (COP)"), "200000");
    await usuario.type(screen.getByLabelText("Saldo pendiente (COP)"), "200000");
    await usuario.click(screen.getByRole("button", { name: "Crear bolsillo" }));
    expect(alGuardar).toHaveBeenCalledWith(expect.objectContaining({
      tipo: "COBRO",
      contraparte: "Amigo",
      idContacto: "contacto-1",
    }));
  });

  it("permite buscar y crear un contacto desde el selector del bolsillo", async () => {
    const usuario = userEvent.setup();
    const alCrearContacto = vi.fn().mockResolvedValue({ idContacto: "contacto-nuevo", nombre: "Laura" });
    render(
      <ModalBolsillo
        abierto
        modo="crear"
        alCrearContacto={alCrearContacto}
        alGuardar={vi.fn().mockResolvedValue(undefined)}
        alCerrar={vi.fn()}
      />,
    );
    await usuario.selectOptions(screen.getByRole("combobox", { name: "Tipo del bolsillo" }), "COBRO");
    await usuario.type(screen.getByRole("combobox", { name: "Buscar contacto relacionado" }), "Laura");
    await usuario.click(screen.getByRole("option", { name: "Crear contacto “Laura”" }));

    expect(alCrearContacto).toHaveBeenCalledWith({ nombre: "Laura" });
    expect(screen.getByLabelText("Contraparte")).toHaveValue("Laura");
  });

  it("vincula DEUDA con un proveedor compatible", async () => {
    const usuario = userEvent.setup();
    const alGuardar = vi.fn().mockResolvedValue(undefined);
    render(
      <ModalBolsillo
        abierto
        modo="crear"
        terceros={[
          { idTercero: 15, nombre: "Proveedor Uno", tipo: "proveedor" },
          { idTercero: 16, nombre: "Cliente Uno", tipo: "cliente" },
        ]}
        alGuardar={alGuardar}
        alCerrar={vi.fn()}
      />,
    );
    await usuario.type(screen.getByLabelText("Nombre del bolsillo"), "Factura pendiente");
    await usuario.selectOptions(screen.getByRole("combobox", { name: "Tipo del bolsillo" }), "DEUDA");
    const selectorProveedor = screen.getByRole("combobox", { name: "Buscar proveedor relacionado" });
    expect(screen.queryByRole("option", { name: "Cliente Uno" })).not.toBeInTheDocument();
    await usuario.click(selectorProveedor);
    await usuario.click(screen.getByRole("option", { name: "Proveedor Uno" }));
    await usuario.type(screen.getByLabelText("Monto original (COP)"), "100000");
    await usuario.type(screen.getByLabelText("Saldo pendiente (COP)"), "100000");
    await usuario.click(screen.getByRole("button", { name: "Crear bolsillo" }));
    expect(alGuardar).toHaveBeenCalledWith(expect.objectContaining({
      tipo: "DEUDA",
      acreedor: "Proveedor Uno",
      idTercero: 15,
    }));
  });

  it("normaliza un tipo legado al tipo de plantilla AHORRO", async () => {
    const usuario = userEvent.setup();
    const alGuardar = vi.fn().mockResolvedValue(undefined);
    render(
      <ModalBolsillo
        abierto
        modo="editar"
        bolsillo={{ idBolsillo: "legado", nombre: "Compras", tipo: "GASTO" }}
        alGuardar={alGuardar}
        alCerrar={vi.fn()}
      />,
    );

    expect(screen.getByRole("combobox", { name: "Tipo del bolsillo" })).toHaveValue("AHORRO");
    await usuario.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(alGuardar).toHaveBeenCalledWith(expect.objectContaining({ tipo: "AHORRO" }));
  });
});
