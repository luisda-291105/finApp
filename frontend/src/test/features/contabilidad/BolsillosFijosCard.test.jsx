import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import BolsillosFijosCard from "../../../features/contabilidad/components/cards/BolsillosFijosCard";

const fijos = [
  { idBolsillo: "ingresos", nombre: "Ingresos" },
  { idBolsillo: "gastos", nombre: "Gastos" },
];

describe("BolsillosFijosCard", () => {
  it("colorea ingresos en verde y gastos en rojo", () => {
    render(
      <BolsillosFijosCard
        fijos={fijos}
        resumenMensual={{ ingresos: 315000, gastos: 259000 }}
      />,
    );

    expect(
      screen.getByLabelText("Ver detalles de Ingresos").querySelector(".resumen-valor"),
    ).toHaveClass("text-emerald-primary");
    expect(
      screen.getByLabelText("Ver detalles de Gastos").querySelector(".resumen-valor"),
    ).toHaveClass("text-cat-expense");
  });

  it("colorea los iconos de ingresos y gastos", () => {
    render(
      <BolsillosFijosCard
        fijos={fijos}
        resumenMensual={{ ingresos: 315000, gastos: 259000 }}
      />,
    );

    const iconoIngresos = screen
      .getByLabelText("Ver detalles de Ingresos")
      .querySelector("span.resumen-valor");
    const iconoGastos = screen
      .getByLabelText("Ver detalles de Gastos")
      .querySelector("span.resumen-valor");

    expect(iconoIngresos).toHaveClass("text-emerald-primary");
    expect(iconoIngresos.querySelector("svg")).toHaveClass("resumen-valor");
    expect(iconoGastos).toHaveClass("text-cat-expense");
    expect(iconoGastos.querySelector("svg")).toHaveClass("resumen-valor");
  });

  it("muestra el balance en blanco cuando es cero", () => {
    render(
      <BolsillosFijosCard
        fijos={fijos}
        resumenMensual={{ ingresos: 100, gastos: 100 }}
      />,
    );

    expect(screen.getByTestId("balance-mes")).toHaveClass("text-white");
  });

  it("muestra el balance en rojo cuando es negativo y en verde cuando es positivo", () => {
    const { rerender } = render(
      <BolsillosFijosCard
        fijos={fijos}
        resumenMensual={{ ingresos: 100, gastos: 200 }}
      />,
    );
    const balanceNegativo = screen.getByTestId("balance-mes");
    expect(balanceNegativo).toHaveClass("text-cat-expense");
    expect(balanceNegativo.textContent).not.toContain("-");

    rerender(
      <BolsillosFijosCard
        fijos={fijos}
        resumenMensual={{ ingresos: 300, gastos: 200 }}
      />,
    );
    expect(screen.getByTestId("balance-mes")).toHaveClass("text-emerald-primary");
  });
});
