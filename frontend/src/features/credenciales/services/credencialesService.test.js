import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../services/httpServicio", () => ({
  obtener: vi.fn(),
  crear: vi.fn(),
  actualizar: vi.fn(),
  eliminar: vi.fn(),
}));

import {
  actualizar,
  crear,
  eliminar,
  obtener,
} from "../../../services/httpServicio";
import {
  eliminarCredencial,
  guardarCredencial,
  listarCredenciales,
  listarHistorialContrasenas,
  revelarContrasena,
} from "./credencialesService";

describe("credencialesService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lista todas las credenciales cuando no hay término o busca con query codificada", () => {
    listarCredenciales();
    expect(obtener).toHaveBeenCalledWith("/credencial");

    listarCredenciales("  mi banco  ");
    expect(obtener).toHaveBeenCalledWith("/credencial/buscar?termino=mi%20banco");
  });

  it("crea o actualiza credenciales respetando confirmarDuplicado", () => {
    const datos = { nombre: "GitHub", usuario: "ana" };

    guardarCredencial(datos);
    expect(crear).toHaveBeenCalledWith("/credencial", datos);

    guardarCredencial(datos, undefined, { confirmarDuplicado: true });
    expect(crear).toHaveBeenCalledWith("/credencial?confirmarDuplicado=true", datos);

    guardarCredencial(datos, "cred 1");
    expect(actualizar).toHaveBeenCalledWith("/credencial/id/cred%201", datos);
  });

  it("elimina credencial codificando el identificador", () => {
    eliminarCredencial("cred/1");
    expect(eliminar).toHaveBeenCalledWith("/credencial/id/cred%2F1");
  });

  it("revela contraseña y consulta historial con cache no-store y validando el ID", async () => {
    revelarContrasena("cred-1");
    expect(obtener).toHaveBeenCalledWith("/credencial/cred-1/contrasena", {
      cache: "no-store",
    });

    listarHistorialContrasenas("cred-1");
    expect(obtener).toHaveBeenCalledWith("/credencial/cred-1/historial", {
      cache: "no-store",
    });

    await expect(revelarContrasena("")).rejects.toThrow(
      "La credencial no tiene un identificador válido.",
    );
    await expect(revelarContrasena("undefined")).rejects.toThrow(
      "La credencial no tiene un identificador válido.",
    );
    await expect(listarHistorialContrasenas(null)).rejects.toThrow(
      "La credencial no tiene un identificador válido.",
    );
  });
});
