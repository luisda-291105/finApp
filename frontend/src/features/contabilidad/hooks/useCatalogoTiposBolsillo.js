import { useCallback, useEffect, useState } from "react";
import { crearTipoBolsillo, listarTiposBolsillo } from "../services/catalogosService";

const TIPOS_INICIALES = ["AHORRO", "GASTO", "INGRESO"];
const nombresDe = (respuesta) => {
  const datos = Array.isArray(respuesta) ? respuesta : (respuesta?.datos ?? respuesta?.data ?? []);
  const lista = Array.isArray(datos) ? datos : [datos];
  return lista.map((tipo) => tipo?.nombre).filter(Boolean);
};

export default function useCatalogoTiposBolsillo() {
  const [tiposBolsillo, setTiposBolsillo] = useState(TIPOS_INICIALES);
  const [cargandoTiposBolsillo, setCargandoTiposBolsillo] = useState(false);

  useEffect(() => {
    let vigente = true;
    setCargandoTiposBolsillo(true);
    listarTiposBolsillo()
      .then((respuesta) => {
        if (!vigente) return;
        const nombres = nombresDe(respuesta);
        setTiposBolsillo([...TIPOS_INICIALES, ...nombres.filter((nombre) =>
          !TIPOS_INICIALES.some((inicial) => inicial.toLocaleLowerCase("es") === nombre.toLocaleLowerCase("es")),
        )]);
      })
      .catch(() => {})
      .finally(() => {
        if (vigente) setCargandoTiposBolsillo(false);
      });
    return () => { vigente = false; };
  }, []);

  const agregarTipoBolsillo = useCallback(async (nombre) => {
    const respuesta = await crearTipoBolsillo(nombre);
    const creado = nombresDe(respuesta)[0] || nombre;
    setTiposBolsillo((actuales) => actuales.some((tipo) => tipo.toLocaleLowerCase("es") === creado.toLocaleLowerCase("es"))
      ? actuales
      : [...actuales, creado]);
    return creado;
  }, []);

  return { tiposBolsillo, cargandoTiposBolsillo, agregarTipoBolsillo };
}
