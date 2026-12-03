/**
 * @uso        Mantiene actualizado el mes local mientras Contabilidad permanece abierta
 * @funciones  useMesActual()
 * @datos      Calcula la clave YYYY-MM con mesActual
 * @eventos    Comprueba el reloj cada minuto y al volver a la pestaña
 * @estados    claveMesActual
 * @usadoPor   useContabilidad, MovimientosBolsilloProvider y modales de detalle
 */
import { useEffect, useState } from "react";
import { mesActual } from "../utils/contabilidadHelpers";

const INTERVALO_ACTUALIZACION_MS = 60_000;

/** Devuelve la clave YYYY-MM actual y la renueva al cruzar el inicio de mes. */
export function useMesActual() {
  const [claveMesActual, setClaveMesActual] = useState(mesActual);

  useEffect(() => {
    let mesVigente = claveMesActual;
    const actualizarMes = () => {
      const mesNuevo = mesActual();
      if (mesNuevo === mesVigente) return;
      mesVigente = mesNuevo;
      setClaveMesActual(mesNuevo);
    };
    const temporizador = window.setInterval(
      actualizarMes,
      INTERVALO_ACTUALIZACION_MS,
    );
    document.addEventListener("visibilitychange", actualizarMes);
    actualizarMes();
    return () => {
      window.clearInterval(temporizador);
      document.removeEventListener("visibilitychange", actualizarMes);
    };
  }, [claveMesActual]);

  return claveMesActual;
}
