/**
 * @uso        Proveedor global unificado de notificaciones, alertas, sincronización Gmail y movimientos por revisar
 * @funciones  NotificacionesProvider({ children }), useNotificaciones()
 * @datos      Reúne bandeja localStorage, alertas de la app, notificaciones Gmail, estado de cola y movimientos POR_REVISAR
 * @eventos    Polling Gmail, análisis de mensajes financieros, escucha EVENTO_BANDEJA y finapp:movimientos-actualizados
 * @estados    notificaciones, movimientosPorRevisar, toast, estadoCorreos, sincronizando, cargandoPorRevisar
 * @usadoPor   App.jsx, DashboardLayout, SidebarNavContenido, CorreosPage, CentroNotificacionesModal
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useUsuarioActivo } from "./UsuarioActivoContext";
import { useGmail } from "./GmailContext";
import {
  EVENTO_BANDEJA,
  guardarNotificacionesBandeja,
  leerNotificacionesBandeja,
} from "../services/notificacionesBandeja";
import {
  confirmarNotificacionesMovimientosGmail,
  listarNotificacionesMovimientosGmail,
  obtenerContenidoCorreosFinancierosGmail,
  obtenerEstadoCorreosGmail,
  reintentarErroresGmail,
} from "../services/gmailServicio";
import {
  actualizarMovimiento,
  confirmarMovimientoGmailGlobal,
  eliminarMovimiento,
  guardarCorreoPorRevisar,
  listarCorreosImportados,
  listarMovimientos,
} from "../features/contabilidad/services/movimientosService";
import { moverCorreoAPapelera } from "../features/correos/services/papeleraService";
import {
  correoEnPapelera,
  esCandidatoFinanciero,
  extraerMovimientoSugerido,
} from "../features/correos/utils/correoFinancieroHelpers";
import { referenciaGmailMovimiento } from "../features/contabilidad/utils/contabilidadHelpers";

export const EVENTO_MOVIMIENTOS_ACTUALIZADOS = "finapp:movimientos-actualizados";

const INTERVALO_NOTIFICACIONES_MS = 30_000;
const INTERVALO_ESTADO_CORREOS_MS = 30_000;

const listaDe = (respuesta) =>
  Array.isArray(respuesta)
    ? respuesta
    : respuesta?.datos || respuesta?.data || respuesta?.content || [];

export function emitirMovimientosActualizados() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new window.Event(EVENTO_MOVIMIENTOS_ACTUALIZADOS));
}

function resumirEstadoCorreos(estadosCuenta = {}) {
  const valores = Object.values(estadosCuenta).filter(Boolean);
  if (valores.length === 0) return null;
  const enEspera = valores.reduce(
    (total, actual) => total + (Number(actual.en_espera) || 0),
    0,
  );
  const procesando = valores.reduce(
    (total, actual) => total + (Number(actual.procesando) || 0),
    0,
  );
  const errores = valores.reduce(
    (total, actual) => total + (Number(actual.errores) || 0),
    0,
  );
  const actualizando =
    valores.some((actual) => actual.estado_sincronizacion === "SINCRONIZANDO") ||
    enEspera + procesando > 0;
  const ultimaSincronizacion =
    valores
      .map((actual) => actual.ultima_sincronizacion)
      .filter(Boolean)
      .sort()
      .pop() || "";
  const ultimoError =
    valores
      .map((actual) => actual.ultimo_error)
      .filter(Boolean)
      .pop() || "";
  const cuentasConError = Object.entries(estadosCuenta)
    .filter(([, actual]) => Number(actual?.errores) > 0)
    .map(([cuentaId, actual]) => ({
      cuentaId,
      correo: actual.correo || "Cuenta Gmail",
      errores: Number(actual.errores) || 0,
      ultimoError: actual.ultimo_error || "",
    }));
  return {
    enEspera,
    procesando,
    errores,
    actualizando,
    requiereAtencion: errores > 0,
    ultimaSincronizacion,
    ultimoError,
    cuentasConError,
  };
}

const notificacionesNoOp = Object.freeze({
  notificaciones: [],
  noLeidas: 0,
  movimientosPorRevisar: [],
  cantidadPorRevisar: 0,
  totalNotificaciones: 0,
  toast: null,
  cerrarToast: () => {},
  marcarTodasLeidas: async () => {},
  marcarComoLeida: () => {},
  limpiarBandeja: () => {},
  eliminarNotificacion: () => {},
  sincronizando: false,
  errorSincronizacion: "",
  estadoCorreos: null,
  reintentandoErrores: false,
  reintentarErroresDeSincronizacion: async () => {},
  cargandoPorRevisar: false,
  errorPorRevisar: "",
  recargarPorRevisar: async () => [],
  confirmarMovimientoPorRevisar: async () => {},
  guardarMovimientoEditadoPorRevisar: async () => {},
  anularMovimientoPorRevisar: async () => {},
  sincronizarMensajesFinancieros: () => {},
  actualizarEstadoCorreosExterno: () => {},
});

const NotificacionesContext = createContext(notificacionesNoOp);

/** Provee un centro unificado de notificaciones para toda la sesión del dashboard. */
export function NotificacionesProvider({ children }) {
  const { usuario } = useUsuarioActivo();
  const { gmailConectado, cuentasGmail } = useGmail();
  const usuarioId = usuario?.idUsuario || null;

  const [notificaciones, setNotificaciones] = useState(() =>
    leerNotificacionesBandeja(),
  );
  const [toast, setToast] = useState(null);
  const [sincronizando, setSincronizando] = useState(false);
  const [errorSincronizacion, setErrorSincronizacion] = useState("");
  const [mensajesFinancieros, setMensajesFinancieros] = useState([]);

  const [movimientosPorRevisar, setMovimientosPorRevisar] = useState([]);
  const [cargandoPorRevisar, setCargandoPorRevisar] = useState(false);
  const [errorPorRevisar, setErrorPorRevisar] = useState("");

  const [estadosCuentaInternos, setEstadosCuentaInternos] = useState({});
  const [reintentandoInterno, setReintentandoInterno] = useState(false);
  const [estadoCorreosExterno, setEstadoCorreosExterno] = useState(null);

  const idsConocidosRef = useRef(
    new Set(leerNotificacionesBandeja().map((n) => n.id)),
  );
  const toastTimerRef = useRef(null);
  const firmaMensajesProcesadosRef = useRef("");

  const agregarNotificaciones = useCallback(
    (nuevas, origen = "gmail", cuentaGmailNotificacion = "") => {
      if (!nuevas.length) return;
      setNotificaciones((actuales) => {
        const existentes = new Set(actuales.map((n) => n.id));
        const entrantes = nuevas
          .filter((n) => n && n.id && !existentes.has(n.id))
          .map((n) => ({
            id: n.id,
            asunto: n.asunto || n.mensaje || "Notificación Gmail",
            mensaje: n.mensaje || "",
            fecha: n.fecha || new Date().toISOString(),
            leida: false,
            origen,
            cuentaGmail: cuentaGmailNotificacion || "",
          }));
        if (!entrantes.length) return actuales;
        entrantes.forEach((n) => idsConocidosRef.current.add(n.id));
        const actualizadas = [...entrantes, ...actuales];
        guardarNotificacionesBandeja(actualizadas);
        const textoToast =
          entrantes.length === 1
            ? entrantes[0].asunto
            : `${entrantes.length} nuevas notificaciones de movimientos Gmail`;
        window.clearTimeout(toastTimerRef.current);
        setToast({ mensaje: textoToast, cantidad: entrantes.length });
        toastTimerRef.current = window.setTimeout(() => setToast(null), 5000);
        return actualizadas;
      });
    },
    [],
  );

  const cerrarToast = useCallback(() => {
    window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  // Sincronización con localStorage (incluye alertas enviadas por AlertasContext)
  useEffect(() => {
    const sincronizarBandeja = () => {
      const actualizadas = leerNotificacionesBandeja();
      idsConocidosRef.current = new Set(actualizadas.map((n) => n.id));
      setNotificaciones(actualizadas);
    };
    window.addEventListener(EVENTO_BANDEJA, sincronizarBandeja);
    window.addEventListener("storage", sincronizarBandeja);
    return () => {
      window.removeEventListener(EVENTO_BANDEJA, sincronizarBandeja);
      window.removeEventListener("storage", sincronizarBandeja);
    };
  }, []);

  const recargarPorRevisar = useCallback(async () => {
    if (!usuarioId) {
      setMovimientosPorRevisar([]);
      setErrorPorRevisar("");
      setCargandoPorRevisar(false);
      return [];
    }
    setCargandoPorRevisar(true);
    setErrorPorRevisar("");
    try {
      const pendientesEstado = await listarMovimientos(
        null,
        "TODOS",
        "POR_REVISAR",
      );
      let combinado = [...listaDe(pendientesEstado)];
      try {
        const pendientesTipo = await listarMovimientos(null, "POR_REVISAR");
        combinado = combinado.concat(listaDe(pendientesTipo));
      } catch {
        // Sin tipo POR_REVISAR adicional; se conservan los de estadoRevision.
      }
      const porId = new Map();
      for (const movimiento of combinado) {
        if (movimiento?.idMovimiento && !porId.has(movimiento.idMovimiento)) {
          porId.set(movimiento.idMovimiento, movimiento);
        }
      }
      const lista = [...porId.values()];
      setMovimientosPorRevisar(lista);
      return lista;
    } catch (fallo) {
      setErrorPorRevisar(
        fallo?.message || "No se pudieron cargar los movimientos pendientes.",
      );
      return [];
    } finally {
      setCargandoPorRevisar(false);
    }
  }, [usuarioId]);

  useEffect(() => {
    recargarPorRevisar();
  }, [recargarPorRevisar]);

  useEffect(() => {
    if (!usuarioId) return undefined;
    const alActualizar = () => {
      recargarPorRevisar();
    };
    window.addEventListener(EVENTO_MOVIMIENTOS_ACTUALIZADOS, alActualizar);
    return () => {
      window.removeEventListener(EVENTO_MOVIMIENTOS_ACTUALIZADOS, alActualizar);
    };
  }, [usuarioId, recargarPorRevisar]);

  // Polling global de notificaciones de movimientos Gmail
  useEffect(() => {
    if (!usuarioId || !gmailConectado) return undefined;
    let vigente = true;
    const consultarAlertas = async () => {
      try {
        const respuesta = await listarNotificacionesMovimientosGmail();
        if (!vigente) return;
        const alertas = Array.isArray(respuesta) ? respuesta : [];
        const nuevas = alertas.filter(
          (a) => a?.id && !idsConocidosRef.current.has(a.id),
        );
        if (nuevas.length) {
          agregarNotificaciones(nuevas, "movimiento-gmail");
          recargarPorRevisar();
        }
      } catch {
        // Error silencioso en polling; la bandeja conserva lo ya guardado.
      }
    };
    consultarAlertas();
    const temporizador = window.setInterval(
      consultarAlertas,
      INTERVALO_NOTIFICACIONES_MS,
    );
    return () => {
      vigente = false;
      window.clearInterval(temporizador);
    };
  }, [usuarioId, gmailConectado, agregarNotificaciones, recargarPorRevisar]);

  // Polling global del estado de sincronización de Gmail cuando CorreosPage no está montada
  const consultarEstadosInterno = useCallback(async () => {
    if (!usuarioId || !gmailConectado || cuentasGmail.length === 0) {
      setEstadosCuentaInternos({});
      return;
    }
    const pares = await Promise.all(
      cuentasGmail.map(async (cuenta) => {
        if (!cuenta?.id) return null;
        try {
          return [cuenta.id, await obtenerEstadoCorreosGmail(cuenta.id)];
        } catch {
          return null;
        }
      }),
    );
    setEstadosCuentaInternos(Object.fromEntries(pares.filter(Boolean)));
  }, [usuarioId, gmailConectado, cuentasGmail]);

  useEffect(() => {
    if (
      estadoCorreosExterno !== null ||
      !usuarioId ||
      !gmailConectado ||
      cuentasGmail.length === 0
    ) {
      if (!usuarioId || !gmailConectado) setEstadosCuentaInternos({});
      return undefined;
    }
    consultarEstadosInterno();
    const temporizador = window.setInterval(
      consultarEstadosInterno,
      INTERVALO_ESTADO_CORREOS_MS,
    );
    return () => window.clearInterval(temporizador);
  }, [
    estadoCorreosExterno,
    usuarioId,
    gmailConectado,
    cuentasGmail,
    consultarEstadosInterno,
  ]);

  // Sincronización de sugerencias financieras para todas las cuentas desde los mensajes cargados
  useEffect(() => {
    if (
      !usuarioId ||
      !gmailConectado ||
      cuentasGmail.length === 0 ||
      mensajesFinancieros.length === 0
    ) {
      return undefined;
    }
    const firma = mensajesFinancieros
      .map((m) => m?.id || "")
      .filter(Boolean)
      .sort()
      .join(",");
    if (!firma || firma === firmaMensajesProcesadosRef.current) return undefined;
    firmaMensajesProcesadosRef.current = firma;

    let vigente = true;
    const sincronizar = async () => {
      setSincronizando(true);
      setErrorSincronizacion("");
      try {
        const cuentasIds = cuentasGmail.map((c) => c.id).filter(Boolean);
        let totalGuardados = 0;
        for (const cuentaId of cuentasIds) {
          const cuenta = cuentasGmail.find(
            (c) => String(c.id) === String(cuentaId),
          );
          const candidatosCuenta = mensajesFinancieros
            .filter(
              (correo) =>
                String(correo.cuentaGmailId || "") === String(cuentaId),
            )
            .filter((correo) => !correoEnPapelera(correo))
            .filter(esCandidatoFinanciero)
            .slice(0, 5)
            .map((correo) => ({ ...correo, cuentaGmailId: cuentaId }));
          if (candidatosCuenta.length === 0) continue;

          const respuestaCorreos =
            await obtenerContenidoCorreosFinancierosGmail(
              cuentaId,
              candidatosCuenta,
            );
          if (!vigente) return;
          const cuentasMap = new Map(
            (respuestaCorreos || []).map((correo) => [
              correo.id,
              { ...correo, cuentaGmailId: cuentaId },
            ]),
          );
          const candidatas = [...cuentasMap.values()]
            .map(extraerMovimientoSugerido)
            .filter(Boolean);
          if (!candidatas.length) continue;
          const importados = await listarCorreosImportados(
            candidatas.map((item) => item.origenId),
          );
          const origenesImportados = new Set(
            Array.isArray(importados) ? importados : importados?.data || [],
          );
          let guardados = 0;
          for (const item of candidatas.filter(
            (candidata) => !origenesImportados.has(candidata.origenId),
          )) {
            try {
              await guardarCorreoPorRevisar({
                idBolsillo: null,
                tipo: item.tipo,
                fecha: item.fecha,
                monto: item.monto,
                categoria: item.categoria,
                concepto: item.concepto,
                banco: item.banco || null,
                operacion: item.operacion || null,
                cuentaOrigen: item.cuentaOrigen || null,
                cuentaDestino: item.cuentaDestino || null,
                hora: item.hora || null,
                encabezado: item.encabezado || null,
                origenTipo: "GMAIL",
                origenId: item.origenId,
                origenNombre: item.remitente,
              });
              guardados += 1;
            } catch {
              // Continúa con el resto de candidatos.
            }
          }
          totalGuardados += guardados;
          if (vigente && guardados > 0) {
            agregarNotificaciones(
              [
                {
                  id: `sync-${cuentaId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  asunto: `${guardados} movimiento${guardados === 1 ? "" : "s"} enviado${guardados === 1 ? "" : "s"} a Contabilidad · Por revisar`,
                  fecha: new Date().toISOString(),
                },
              ],
              "sincronizacion",
              cuenta?.email || "",
            );
          }
        }
        if (vigente && totalGuardados > 0) {
          recargarPorRevisar();
        }
      } catch (fallo) {
        if (vigente) {
          setErrorSincronizacion(
            fallo?.message || "No se pudo analizar Gmail.",
          );
        }
      } finally {
        if (vigente) setSincronizando(false);
      }
    };
    sincronizar();
    return () => {
      vigente = false;
    };
  }, [
    usuarioId,
    gmailConectado,
    cuentasGmail,
    mensajesFinancieros,
    agregarNotificaciones,
    recargarPorRevisar,
  ]);

  const marcarTodasLeidas = useCallback(async () => {
    const idsGmail = notificaciones
      .filter(
        (n) =>
          !n.leida &&
          n.origen === "movimiento-gmail" &&
          !String(n.id).startsWith("sync-"),
      )
      .map((n) => n.id);
    if (idsGmail.length) {
      try {
        await confirmarNotificacionesMovimientosGmail(idsGmail);
      } catch {
        // Se marca localmente aunque falle la confirmación remota.
      }
    }
    setNotificaciones((actuales) => {
      const actualizadas = actuales.map((n) => ({ ...n, leida: true }));
      guardarNotificacionesBandeja(actualizadas);
      return actualizadas;
    });
  }, [notificaciones]);

  const marcarComoLeida = useCallback(
    (id) => {
      const objetivo = notificaciones.find((n) => n.id === id);
      if (!objetivo || objetivo.leida) return;
      setNotificaciones((actuales) => {
        const actualizadas = actuales.map((n) =>
          n.id === id ? { ...n, leida: true } : n,
        );
        guardarNotificacionesBandeja(actualizadas);
        return actualizadas;
      });
      if (
        objetivo.origen === "movimiento-gmail" &&
        !String(objetivo.id).startsWith("sync-")
      ) {
        confirmarNotificacionesMovimientosGmail([id]).catch(() => {
          // Se conserva el marcado local aunque falle la confirmación remota.
        });
      }
    },
    [notificaciones],
  );

  const limpiarBandeja = useCallback(() => {
    setNotificaciones([]);
    guardarNotificacionesBandeja([]);
  }, []);

  const eliminarNotificacion = useCallback(
    (id) => {
      const objetivo = notificaciones.find((n) => n.id === id);
      setNotificaciones((actuales) => {
        const actualizadas = actuales.filter((n) => n.id !== id);
        guardarNotificacionesBandeja(actualizadas);
        return actualizadas;
      });
      if (
        objetivo &&
        !objetivo.leida &&
        objetivo.origen === "movimiento-gmail" &&
        !String(objetivo.id).startsWith("sync-")
      ) {
        confirmarNotificacionesMovimientosGmail([id]).catch(() => {
          // Se conserva la eliminación local aunque falle la confirmación remota.
        });
      }
    },
    [notificaciones],
  );

  const confirmarMovimientoPorRevisar = useCallback(
    async (movimiento, idBolsillo = null) => {
      if (!movimiento?.idMovimiento) return;
      const tipo = String(movimiento.tipo || "")
        .trim()
        .toUpperCase();
      if (
        movimiento.origenTipo === "GMAIL" &&
        ["GASTO", "INGRESO", "TRANSFERENCIA"].includes(tipo)
      ) {
        await confirmarMovimientoGmailGlobal(movimiento.idMovimiento);
      } else if (idBolsillo) {
        await actualizarMovimiento(movimiento.idMovimiento, {
          idBolsillo,
          tipo: movimiento.tipo,
          fecha: movimiento.fecha,
          monto: movimiento.monto,
          categoria: movimiento.categoria,
          concepto: movimiento.concepto,
          origenTipo: movimiento.origenTipo,
          origenId: movimiento.origenId,
          origenNombre: movimiento.origenNombre,
        });
      }
      setMovimientosPorRevisar((actuales) =>
        actuales.filter(
          (item) => item.idMovimiento !== movimiento.idMovimiento,
        ),
      );
      emitirMovimientosActualizados();
    },
    [],
  );

  const guardarMovimientoEditadoPorRevisar = useCallback(
    async (idMovimiento, datos) => {
      await actualizarMovimiento(idMovimiento, datos);
      setMovimientosPorRevisar((actuales) =>
        actuales.filter((item) => item.idMovimiento !== idMovimiento),
      );
      emitirMovimientosActualizados();
    },
    [],
  );

  const anularMovimientoPorRevisar = useCallback(
    async (movimiento, motivoAnulacion) => {
      const idMovimiento = movimiento?.idMovimiento ?? movimiento?.id;
      if (!idMovimiento) return;
      const gmail = referenciaGmailMovimiento(movimiento);
      if (gmail) {
        await moverCorreoAPapelera(gmail.cuentaId, gmail.mensajeId);
      }
      await eliminarMovimiento(idMovimiento, motivoAnulacion);
      setMovimientosPorRevisar((actuales) =>
        actuales.filter((item) => item.idMovimiento !== idMovimiento),
      );
      emitirMovimientosActualizados();
    },
    [],
  );

  const reintentarErroresInterno = useCallback(async () => {
    const cuentasConErrores = Object.entries(estadosCuentaInternos)
      .filter(([, estado]) => Number(estado?.errores) > 0)
      .map(([cuentaId]) => cuentaId);
    if (cuentasConErrores.length === 0 || reintentandoInterno) return;
    setReintentandoInterno(true);
    try {
      await Promise.all(
        cuentasConErrores.map((cuentaId) => reintentarErroresGmail(cuentaId)),
      );
      await consultarEstadosInterno();
    } finally {
      setReintentandoInterno(false);
    }
  }, [estadosCuentaInternos, reintentandoInterno, consultarEstadosInterno]);

  const estadoCorreosInterno = useMemo(
    () => (gmailConectado ? resumirEstadoCorreos(estadosCuentaInternos) : null),
    [gmailConectado, estadosCuentaInternos],
  );

  const estadoCorreos = estadoCorreosExterno
    ? estadoCorreosExterno.estadoCorreos
    : estadoCorreosInterno;
  const reintentandoErrores = estadoCorreosExterno
    ? estadoCorreosExterno.reintentandoErrores
    : reintentandoInterno;
  const reintentarErroresDeSincronizacion = estadoCorreosExterno
    ? estadoCorreosExterno.alReintentarErrores
    : reintentarErroresInterno;

  const sincronizarMensajesFinancieros = useCallback((mensajes) => {
    setMensajesFinancieros(Array.isArray(mensajes) ? mensajes : []);
  }, []);

  const actualizarEstadoCorreosExterno = useCallback((datos) => {
    setEstadoCorreosExterno(datos || null);
  }, []);

  const noLeidas = useMemo(
    () => notificaciones.filter((n) => !n.leida).length,
    [notificaciones],
  );
  const cantidadPorRevisar = movimientosPorRevisar.length;
  const totalNotificaciones = noLeidas + cantidadPorRevisar;

  const valor = useMemo(
    () => ({
      notificaciones,
      noLeidas,
      movimientosPorRevisar,
      cantidadPorRevisar,
      totalNotificaciones,
      toast,
      cerrarToast,
      marcarTodasLeidas,
      marcarComoLeida,
      limpiarBandeja,
      eliminarNotificacion,
      sincronizando,
      errorSincronizacion,
      estadoCorreos,
      reintentandoErrores,
      reintentarErroresDeSincronizacion,
      cargandoPorRevisar,
      errorPorRevisar,
      recargarPorRevisar,
      confirmarMovimientoPorRevisar,
      guardarMovimientoEditadoPorRevisar,
      anularMovimientoPorRevisar,
      sincronizarMensajesFinancieros,
      actualizarEstadoCorreosExterno,
    }),
    [
      notificaciones,
      noLeidas,
      movimientosPorRevisar,
      cantidadPorRevisar,
      totalNotificaciones,
      toast,
      cerrarToast,
      marcarTodasLeidas,
      marcarComoLeida,
      limpiarBandeja,
      eliminarNotificacion,
      sincronizando,
      errorSincronizacion,
      estadoCorreos,
      reintentandoErrores,
      reintentarErroresDeSincronizacion,
      cargandoPorRevisar,
      errorPorRevisar,
      recargarPorRevisar,
      confirmarMovimientoPorRevisar,
      guardarMovimientoEditadoPorRevisar,
      anularMovimientoPorRevisar,
      sincronizarMensajesFinancieros,
      actualizarEstadoCorreosExterno,
    ],
  );

  return (
    <NotificacionesContext.Provider value={valor}>
      {children}
    </NotificacionesContext.Provider>
  );
}

/** Hook para acceder al centro unificado de notificaciones. */
export function useNotificaciones() {
  return useContext(NotificacionesContext);
}
