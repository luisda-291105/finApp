/**
 * @uso        Catálogo de medios de pago disponibles para el formulario contable
 * @funciones  useCatalogoMediosPago()
 * @datos      Carga los valores activos de catalogo_valores con tipo medio_pago y permite crear uno nuevo
 * @eventos    Carga inicial y registro de un medio personalizado
 * @estados    mediosPago, cargandoMediosPago
 * @usadoPor   ModalCrearMovimientoContable
 */
import { useCallback, useEffect, useState } from "react";
import {
  crearMedioPago,
  listarMediosPago,
} from "../services/catalogosService";

const nombresDe = (respuesta) => {
  const datos = Array.isArray(respuesta)
    ? respuesta
    : (respuesta?.datos ?? respuesta?.data ?? []);
  const lista = Array.isArray(datos) ? datos : [datos];
  return lista.map((medio) => medio?.nombre).filter(Boolean);
};

export default function useCatalogoMediosPago() {
  const [mediosPago, setMediosPago] = useState([]);
  const [cargandoMediosPago, setCargandoMediosPago] = useState(false);

  useEffect(() => {
    let vigente = true;
    setCargandoMediosPago(true);
    listarMediosPago()
      .then((respuesta) => {
        if (vigente) setMediosPago(nombresDe(respuesta));
      })
      .catch(() => {
        if (vigente) setMediosPago([]);
      })
      .finally(() => {
        if (vigente) setCargandoMediosPago(false);
      });
    return () => {
      vigente = false;
    };
  }, []);

  const agregarMedioPago = useCallback(async (nombre) => {
    const respuesta = await crearMedioPago(nombre);
    const nombreCreado = nombresDe(respuesta)[0] || nombre;
    setMediosPago((actuales) =>
      actuales.includes(nombreCreado) ? actuales : [...actuales, nombreCreado],
    );
    return nombreCreado;
  }, []);

  return { mediosPago, cargandoMediosPago, agregarMedioPago };
}
