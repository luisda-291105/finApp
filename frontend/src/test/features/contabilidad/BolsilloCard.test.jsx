import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import BolsilloCard from "../../../features/contabilidad/components/cards/BolsilloCard";

afterEach(cleanup);

const BOLSILLO = {
  idBolsillo: "bolsillo-nu",
  nombre: "NU",
  tipo: "AHORRO",
  montoObjetivo: 0,
  descripcion: "Reserva para emergencias.",
  origenes: JSON.stringify(["Nómina"]),
};

function renderTarjeta(props = {}) {
  render(
    <ul>
      <li>
        <BolsilloCard
          bolsillo={BOLSILLO}
          resumen={{ cantidad: 2, ahorros: 200000 }}
          onDetalle={vi.fn()}
          {...props}
        />
      </li>
    </ul>,
  );

  return screen.getByRole("button", {
    name: new RegExp(`Abrir bolsillo ${props.bolsillo?.nombre || BOLSILLO.nombre}`),
  });
}

describe("BolsilloCard", () => {
  it("muestra el total ahorrado, los movimientos y la información del bolsillo", () => {
    const tarjeta = renderTarjeta();

    expect(within(tarjeta).getByText("Total ahorrado")).toBeInTheDocument();
    expect(within(tarjeta).getByText("$ 200.000")).toBeInTheDocument();
    expect(within(tarjeta).getByText("2 movimientos")).toBeInTheDocument();
    expect(tarjeta.querySelector("p.line-clamp-2")).toHaveTextContent(
      "Reserva para emergencias.",
    );
    expect(within(tarjeta).getByText("Fondeos")).toBeInTheDocument();
    expect(within(tarjeta).getByText("Nómina")).toBeInTheDocument();
    expect(within(tarjeta).queryByText("Ver movimientos")).toBeNull();
    expect(tarjeta.getAttribute("aria-label")).toContain(
      "tipo AHORRO, 2 movimientos, sin meta definida",
    );
  });

  it("muestra el progreso y el saldo pendiente de la meta", () => {
    const tarjeta = renderTarjeta({
      bolsillo: { ...BOLSILLO, montoObjetivo: 500000 },
      resumen: { cantidad: 4, ahorros: 250000 },
    });

    expect(within(tarjeta).getByText("4 movimientos")).toBeInTheDocument();
    expect(within(tarjeta).getByText("$ 500.000")).toBeInTheDocument();
    expect(
      within(tarjeta).getByRole("progressbar", {
        name: "Avance de la meta de NU",
      }),
    ).toHaveAttribute("aria-valuenow", "50");
    expect(
      within(tarjeta).getByText("50% completado · Faltan $ 250.000"),
    ).toBeInTheDocument();
  });

  it("muestra dinámicamente saldo pendiente, abonado y avance para COBRO", () => {
    const tarjeta = renderTarjeta({
      bolsillo: {
        idBolsillo: 8,
        nombre: "Préstamo Laura",
        tipo: "COBRO",
        montoOriginal: 200000,
        saldoPendiente: 150000,
      },
      resumen: { cantidad: 1, ingresos: 50000 },
    });

    expect(within(tarjeta).getByText("Saldo pendiente")).toBeInTheDocument();
    expect(within(tarjeta).getByText("$ 150.000")).toBeInTheDocument();
    expect(within(tarjeta).getByText("Monto original")).toBeInTheDocument();
    expect(within(tarjeta).getByText("$ 200.000")).toBeInTheDocument();
    expect(within(tarjeta).getByText("Abonado")).toBeInTheDocument();
    expect(within(tarjeta).getByText("$ 50.000")).toBeInTheDocument();
    expect(within(tarjeta).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
    expect(within(tarjeta).getByText("25% cobrado · Restan $ 150.000")).toBeInTheDocument();
  });

  it("muestra una DEUDA pagada al llegar el saldo pendiente a cero", () => {
    const tarjeta = renderTarjeta({
      bolsillo: {
        idBolsillo: 9,
        nombre: "Deuda proveedor",
        tipo: "DEUDA",
        montoOriginal: 200000,
        saldoPendiente: 0,
      },
      resumen: { cantidad: 4, gastos: 200000 },
    });

    expect(within(tarjeta).getByText("Saldo pendiente")).toBeInTheDocument();
    expect(within(tarjeta).getByText("$ 0")).toBeInTheDocument();
    expect(within(tarjeta).getByText("Pagado")).toBeInTheDocument();
    expect(within(tarjeta).getByText("Deuda pagada · 100%")).toBeInTheDocument();
  });
});
