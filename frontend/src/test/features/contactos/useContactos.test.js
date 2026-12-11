import { describe, expect, it } from "vitest";

import { extraerListaContactos } from "../../../features/contactos/hooks/useContactos";


describe("extraerListaContactos", () => {
  it("normaliza respuesta FastAPI con datos y campos snake_case", () => {
    const contactos = extraerListaContactos({
      tipo: "ok",
      datos: [
        {
          id_contacto: "contacto-1",
          nombre: "Laura",
          nota: "Compartido",
        },
      ],
    });

    expect(contactos).toEqual([
      {
        id_contacto: "contacto-1",
        idContacto: "contacto-1",
        nombre: "Laura",
        nota: "Compartido",
        notas: "Compartido",
      },
    ]);
  });
});
