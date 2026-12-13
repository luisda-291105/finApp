import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MovimientosContablesSection from "./MovimientosContablesSection";

describe("MovimientosContablesSection", () => {
  it("habilita el botón Nuevo movimiento incluso sin bolsillos activos", async () => {
    const user = userEvent.setup();
    const alAbrirMovimiento = vi.fn();

    render(
      <MovimientosContablesSection
        movimientos={[]}
        filtros={[
          { valor: "TODOS", etiqueta: "Todos" },
          { valor: "INGRESO", etiqueta: "Ingresos" },
          { valor: "GASTO", etiqueta: "Gastos" },
          { valor: "BOLSILLO", etiqueta: "Bolsillos" },
        ]}
        filtroActivo="TODOS"
        cargando={false}
        error=""
        hayBolsillosActivos={false}
        alCambiarFiltro={vi.fn()}
        alAbrirMovimiento={alAbrirMovimiento}
        alAbrirDetalle={vi.fn()}
      />,
    );

    const boton = screen.getByRole("button", { name: "Nuevo movimiento" });
    expect(boton).toBeEnabled();

    await user.click(boton);
    expect(alAbrirMovimiento).toHaveBeenCalledTimes(1);
  });

  it("marca el filtro activo con el color de su tipo", () => {
    render(
      <MovimientosContablesSection
        movimientos={[]}
        filtros={[
          { valor: "TODOS", etiqueta: "Todos" },
          { valor: "INGRESO", etiqueta: "Ingresos" },
          { valor: "GASTO", etiqueta: "Gastos" },
          { valor: "BOLSILLO", etiqueta: "Bolsillos" },
        ]}
        filtroActivo="GASTO"
        cargando={false}
        error=""
        hayBolsillosActivos={false}
        alCambiarFiltro={vi.fn()}
        alAbrirMovimiento={vi.fn()}
        alAbrirDetalle={vi.fn()}
      />,
    );

    const gasto = screen.getByRole("button", { name: "Gastos" });
    expect(gasto).toHaveAttribute("aria-pressed", "true");
    expect(gasto).toHaveClass("filtro-movimiento", "bg-cat-expense", "text-slate-text");

    const ingreso = screen.getByRole("button", { name: "Ingresos" });
    expect(ingreso).toHaveAttribute("aria-pressed", "false");
    expect(ingreso).toHaveClass("text-emerald-primary");
  });
});
