/**
 * @uso        Proveedor global de alertas/notificaciones laterales (éxito, advertencia, error)
 * @funciones  AlertasProvider({ children }), useAlertas()
 * @datos      Mantiene una pila de alertas activas con id, tipo y mensaje
 * @eventos    mostrarAlerta, cerrarAlerta y limpiarAlertas; Esc cierra la alerta superior
 * @estados    alertas (lista de notificaciones activas)
 * @usadoPor   App y componentes que deben mostrar errores/notificaciones globales
 */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";
import { registrarNotificacionBandeja } from "../services/notificacionesBandeja";
import {
  NotificacionLateral,
  PilaNotificacionesLaterales,
} from "../features/error";

const alertasNoOp = Object.freeze({
  __sinProveedor: true,
  alertas: [],
  mostrarAlerta: () => null,
  cerrarAlerta: () => {},
  limpiarAlertas: () => {},
});

const AlertasContext = createContext(alertasNoOp);

let contadorId = 0;
const DURACION_POR_TIPO = {
  error: 8000,
  advertencia: 6500,
  exito: 4500,
};

function crearId() {
  contadorId += 1;
  return `alerta-${Date.now()}-${contadorId}`;
}

/** Provee y renderiza la pila global de alertas en el lado derecho superior. */
export function AlertasProvider({ children }) {
  const [alertas, setAlertas] = useState([]);
  const temporizadoresRef = useRef(new Map());

  useEffect(
    () => () => {
      temporizadoresRef.current.forEach((temporizador) =>
        window.clearTimeout(temporizador),
      );
      temporizadoresRef.current.clear();
    },
    [],
  );

  const limpiarTemporizador = useCallback((id) => {
    const temporizador = temporizadoresRef.current.get(id);
    if (temporizador) {
      window.clearTimeout(temporizador);
      temporizadoresRef.current.delete(id);
    }
  }, []);

  const cerrarAlerta = useCallback(
    (id) => {
      limpiarTemporizador(id);
      setAlertas((actuales) => {
        const alerta = actuales.find((item) => item.id === id);
        alerta?.alCerrar?.();
        return actuales.filter((item) => item.id !== id);
      });
    },
    [limpiarTemporizador],
  );

  const mostrarAlerta = useCallback(
    (mensaje, opciones = {}) => {
      const texto =
        typeof mensaje === "string"
          ? mensaje
          : mensaje?.message || String(mensaje || "");
      if (!texto) return null;
      const id = opciones.id || crearId();
      const alerta = {
        id,
        tipo: opciones.tipo || "error",
        mensaje: texto,
        alCerrar: opciones.alCerrar,
      };
      const asuntoPorTipo = {
        error: "Alerta de error",
        advertencia: "Alerta",
        exito: "Operación completada",
      };
      registrarNotificacionBandeja({
        id,
        tipo: alerta.tipo,
        asunto: opciones.asunto || asuntoPorTipo[alerta.tipo] || "Aviso de FinApp",
        mensaje: texto,
        fecha: new Date().toISOString(),
        origen: "aplicacion",
      });
      setAlertas((actuales) => {
        const sinDuplicada = opciones.id
          ? actuales.filter((item) => item.id !== opciones.id)
          : actuales;
        return [...sinDuplicada, alerta];
      });
      limpiarTemporizador(id);
      const duracionMs =
        Number.isFinite(opciones.duracionMs) && opciones.duracionMs > 0
          ? opciones.duracionMs
          : DURACION_POR_TIPO[alerta.tipo] || DURACION_POR_TIPO.advertencia;
      const temporizador = window.setTimeout(
        () => cerrarAlerta(id),
        duracionMs,
      );
      temporizadoresRef.current.set(id, temporizador);
      return id;
    },
    [cerrarAlerta, limpiarTemporizador],
  );

  const limpiarAlertas = useCallback(() => {
    temporizadoresRef.current.forEach((temporizador) =>
      window.clearTimeout(temporizador),
    );
    temporizadoresRef.current.clear();
    setAlertas([]);
  }, []);

  const valor = useMemo(
    () => ({ alertas, mostrarAlerta, cerrarAlerta, limpiarAlertas }),
    [alertas, mostrarAlerta, cerrarAlerta, limpiarAlertas],
  );

  return (
    <AlertasContext.Provider value={valor}>
      {children}
      <PilaNotificacionesLaterales>
        {alertas.map((alerta, indice) => (
          <NotificacionLateral
            key={alerta.id}
            tipo={alerta.tipo}
            mensaje={alerta.mensaje}
            alCerrar={() => cerrarAlerta(alerta.id)}
            cerrarConEsc={indice === alertas.length - 1}
          />
        ))}
      </PilaNotificacionesLaterales>
    </AlertasContext.Provider>
  );
}

/** Hook para mostrar y cerrar alertas globales laterales. */
export function useAlertas() {
  return useContext(AlertasContext);
}
