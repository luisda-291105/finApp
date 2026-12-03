/**
 * @uso        Pruebas unitarias del componente Favicon
 * @funciones  render, respaldo ante error, icono genérico, caché
 * @datos      Dominios de ejemplo
 * @eventos    onLoad y onError de la imagen
 * @estados    Caché de favicons
 * @usadoPor   vitest (npm run test)
 */
import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Favicon } from "../../../components/ui";
import {
  claveCacheFavicon,
  limpiarCacheFavicons,
  obtenerFaviconCache,
} from "../../../utils/favicon";

describe("Favicon", () => {
  beforeEach(() => {
    limpiarCacheFavicons();
  });

  it("muestra el favicon de Google con el dominio normalizado", () => {
    const { container } = render(
      <Favicon url="https://comfama.airavirtual.com/login" tamano={64} />,
    );

    const imagen = container.querySelector("img");
    expect(imagen).toBeTruthy();
    expect(imagen.getAttribute("src")).toBe(
      "https://www.google.com/s2/favicons?domain=comfama.airavirtual.com&sz=64",
    );
    expect(imagen.getAttribute("width")).toBe("64");
    expect(imagen.getAttribute("height")).toBe("64");
    expect(imagen.getAttribute("alt")).toBe(
      "Favicon de comfama.airavirtual.com",
    );
  });

  it("al fallar Google intenta el /favicon.ico del dominio", () => {
    const { container } = render(<Favicon url="comfama.airavirtual.com" />);

    fireEvent.error(container.querySelector("img"));

    const respaldo = container.querySelector("img");
    expect(respaldo.getAttribute("src")).toBe(
      "https://comfama.airavirtual.com/favicon.ico",
    );
  });

  it("muestra un icono genérico si también falla el respaldo", () => {
    const { container } = render(<Favicon url="comfama.airavirtual.com" />);

    fireEvent.error(container.querySelector("img"));
    fireEvent.error(container.querySelector("img"));

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      "Favicon de comfama.airavirtual.com",
    );
  });

  it("muestra un icono genérico sin URL ni dominio", () => {
    render(<Favicon />);

    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      "Icono de sitio",
    );
  });

  it("guarda el resultado correcto en la caché compartida", () => {
    const { container } = render(<Favicon url="google.com" tamano={32} />);
    fireEvent.load(container.querySelector("img"));

    expect(obtenerFaviconCache(claveCacheFavicon("google.com", 32))).toEqual({
      intento: 0,
      url: "https://www.google.com/s2/favicons?domain=google.com&sz=32",
    });
  });
});
