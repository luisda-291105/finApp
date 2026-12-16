import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BolsillosContablesCondiciones from "./BolsillosContablesCondiciones";

afterEach(cleanup);

describe("BolsillosContablesCondiciones", () => {
  it("muestra los bolsillos propios solo dentro del modal Bolsillos", async () => {
    const usuario = userEvent.setup();
    render(
      <BolsillosContablesCondiciones
        bolsillos={[{ idBolsillo: 1, nombre: "Préstamo Laura", tipo: "COBRO" }]}
        cargandoBolsillos={false}
        errorBolsillos=""
        resumenes={{}}
        resumenMensual={null}
        cargandoResumenes={false}
        cargandoResumenMensual={false}
        errorResumenes=""
        alAbrirDetalle={vi.fn()}
        alAbrirBalance={vi.fn()}
        alAbrirBolsillo={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /Abrir bolsillo Préstamo Laura/i })).not.toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Bolsillos" }));
    expect(screen.getByRole("button", { name: /Abrir bolsillo Préstamo Laura/i })).toBeInTheDocument();
  });

  it("filtra bolsillos por la búsqueda dentro del modal", async () => {
    const usuario = userEvent.setup();
    render(
      <BolsillosContablesCondiciones
        bolsillos={[
          { idBolsillo: 1, nombre: "Préstamo Laura", tipo: "COBRO", contraparte: "Laura" },
          { idBolsillo: 2, nombre: "Finca", tipo: "AHORRO" },
        ]}
        cargandoBolsillos={false}
        errorBolsillos=""
        resumenes={{}}
        resumenMensual={null}
        cargandoResumenes={false}
        cargandoResumenMensual={false}
        errorResumenes=""
        alAbrirDetalle={vi.fn()}
        alAbrirBalance={vi.fn()}
        alAbrirBolsillo={vi.fn()}
      />,
    );
    await usuario.click(screen.getByRole("button", { name: "Bolsillos" }));
    await usuario.type(screen.getByRole("searchbox", { name: "Buscar bolsillos" }), "Laura");
    expect(screen.getByRole("button", { name: /Abrir bolsillo Préstamo Laura/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Abrir bolsillo Finca/i })).not.toBeInTheDocument();
  });
});
