import { describe, expect, it, vi, afterEach } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DetalleFinancieroModal from "../../../features/contabilidad/components/modals/DetalleFinancieroModal";

vi.mock("../../../features/contabilidad/services/movimientosService", () => ({
  listarMovimientos: vi.fn().mockResolvedValue({ tipo: "ok", datos: [] }),
}));

afterEach(cleanup);

describe("DetalleFinancieroModal", () => {
  it("muestra el icono del encabezado en rojo para gastos", () => {
    render(<DetalleFinancieroModal tipo="GASTO" alCerrar={vi.fn()} />);

    const icono = document.querySelector('[role="dialog"] header span.rounded-xl');
    expect(icono).toHaveClass("text-cat-expense", "bg-cat-expense/10");
  });

  it("muestra el icono del encabezado en verde para ingresos", () => {
    render(<DetalleFinancieroModal tipo="INGRESO" alCerrar={vi.fn()} />);

    const icono = document.querySelector('[role="dialog"] header span.rounded-xl');
    expect(icono).toHaveClass("text-emerald-primary", "bg-emerald-primary/10");
  });
});
