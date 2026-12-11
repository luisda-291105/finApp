import { afterEach, describe, expect, it, vi } from "vitest";

import { revelarContrasena } from "../../../features/credenciales/services/credencialesService";

describe("revelarContrasena", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rechaza idCredencial indefinido sin llamar a la API", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await expect(revelarContrasena(undefined)).rejects.toThrow(
      "identificador válido",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
