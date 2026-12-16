/**
 * @uso        Estado de consulta y persistencia de instrumentos financieros
 * @funciones  useInstrumentos()
 * @datos      Carga productos y totales agregados para la vista unificada
 * @eventos    Recarga después de cambios y expone errores de transporte
 * @estados    instrumentos, resumen, cargando y error
 * @usadoPor   InstrumentosPage
 */
import { useCallback, useEffect, useState } from "react";
import {
  actualizarInstrumento,
  crearInstrumento,
  eliminarInstrumento,
  listarInstrumentos,
} from "../services/instrumentsService";

export function useInstrumentos() {
  const [instrumentos, setInstrumentos] = useState([]);
  const [resumen, setResumen] = useState({ available_balance: 0, total_debt: 0, available_credit: 0 });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      const resultado = await listarInstrumentos();
      setInstrumentos(resultado?.items || []);
      setResumen(resultado?.summary || { available_balance: 0, total_debt: 0, available_credit: 0 });
    } catch (fallo) {
      setError(fallo?.message || "No se pudieron cargar los instrumentos.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const guardar = useCallback(async (id, datos) => {
    const guardado = id
      ? await actualizarInstrumento(id, datos)
      : await crearInstrumento(datos);
    await cargar();
    return guardado;
  }, [cargar]);

  const eliminar = useCallback(async (id) => {
    await eliminarInstrumento(id);
    await cargar();
  }, [cargar]);

  return { instrumentos, resumen, cargando, error, cargar, guardar, eliminar };
}
