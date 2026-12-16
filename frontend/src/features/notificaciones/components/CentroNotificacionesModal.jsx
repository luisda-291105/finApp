/**
 * @uso        Centro unificado de notificaciones: alertas de FinApp, correos Gmail, estado de sincronización y movimientos por revisar
 * @funciones  CentroNotificacionesModal({ abierto, alCerrar, triggerRef })
 * @datos      Reúne notificacionesBandeja, estadoCorreos y movimientosPorRevisar desde NotificacionesContext
 * @eventos    Cambiar filtro, marcar leídas, limpiar, abrir detalle, confirmar/editar/anular movimientos por revisar
 * @estados    filtro, idNotificacionSeleccionada, movimientoDetalle, movimientoEditando, movimientoEliminando
 * @usadoPor   DashboardLayout
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, RefreshCw, Trash2, X } from "lucide-react";
import ModalDetalleRegistro from "../../../components/domain/modales/ModalDetalleRegistro";
import { useNotificaciones } from "../../../context/NotificacionesContext";
import { useUsuarioActivo } from "../../../context/UsuarioActivoContext";
import { useGmail } from "../../../context/GmailContext";
import { AlertaGlobal } from "../../error";
import { fechaLegible } from "../../correos/utils/correoHelpers";
import DetalleMovimientoModal from "../../contabilidad/components/modals/DetalleMovimientoModal";
import ModalCrearMovimientoContable from "../../contabilidad/components/modals/ModalCrearMovimientoContable";
import { listarBolsillos } from "../../contabilidad/services/bolsillosService";
import { obtenerTarjetasPorUsuario } from "../../contabilidad/tarjetas/services/tarjetasService";
import {
  crearTercero,
  listarTerceros,
} from "../../contabilidad/services/tercerosService";
import {
  entidadMovimiento,
  esBolsilloClasificable,
  esTipoClasificable,
  fechaMovimiento,
  formatoMoneda,
  nombreMovimiento,
  referenciaGmailMovimiento,
} from "../../contabilidad/utils/contabilidadHelpers";

const listaDe = (respuesta) =>
  Array.isArray(respuesta)
    ? respuesta
    : respuesta?.datos || respuesta?.data || respuesta?.content || [];

function formatearFecha(valor) {
  if (!valor) return "";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "";
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(fecha);
}

function textoOrigen(origen) {
  if (origen === "movimiento-gmail") return "Movimiento Gmail";
  if (origen === "sincronizacion") return "Sincronización";
  if (origen === "aplicacion") return "FinApp";
  return origen || "Notificación";
}

function tipoMovimiento(movimiento) {
  return String(movimiento?.tipo || "")
    .trim()
    .toUpperCase();
}

export default function CentroNotificacionesModal({
  abierto,
  alCerrar,
  triggerRef,
}) {
  const { usuario } = useUsuarioActivo();
  const { conectarGmail } = useGmail();
  const {
    notificaciones,
    noLeidas,
    movimientosPorRevisar,
    cantidadPorRevisar,
    totalNotificaciones,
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
  } = useNotificaciones();

  const [filtro, setFiltro] = useState("TODAS");
  const [idNotificacionSeleccionada, setIdNotificacionSeleccionada] =
    useState(null);
  const [movimientoDetalle, setMovimientoDetalle] = useState(null);
  const [movimientoEditando, setMovimientoEditando] = useState(null);
  const [movimientoEliminando, setMovimientoEliminando] = useState(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [eliminandoMovimiento, setEliminandoMovimiento] = useState(false);
  const [errorAccion, setErrorAccion] = useState("");
  const [ocupadoId, setOcupadoId] = useState("");
  const [requierePermisoGmail, setRequierePermisoGmail] = useState(false);
  const [requiereReconexionGmail, setRequiereReconexionGmail] = useState(false);
  const [autorizandoPermisoGmail, setAutorizandoPermisoGmail] = useState(false);
  const [avisoPermisoGmail, setAvisoPermisoGmail] = useState("");

  const [bolsillos, setBolsillos] = useState([]);
  const [tarjetas, setTarjetas] = useState([]);
  const [terceros, setTerceros] = useState([]);

  const notificacionSeleccionada =
    notificaciones.find((n) => n.id === idNotificacionSeleccionada) || null;
  const submodalAbierto =
    Boolean(notificacionSeleccionada) ||
    Boolean(movimientoDetalle) ||
    Boolean(movimientoEditando) ||
    Boolean(movimientoEliminando);
  const gmailMovimientoAEliminar =
    referenciaGmailMovimiento(movimientoEliminando);

  useEffect(() => {
    if (!abierto || !usuario?.idUsuario) return undefined;
    let vigente = true;
    recargarPorRevisar();
    Promise.allSettled([
      listarBolsillos(),
      obtenerTarjetasPorUsuario(usuario.idUsuario),
      listarTerceros(),
    ]).then(([resBolsillos, resTarjetas, resTerceros]) => {
      if (!vigente) return;
      if (resBolsillos.status === "fulfilled") {
        setBolsillos(listaDe(resBolsillos.value));
      }
      if (resTarjetas.status === "fulfilled") {
        setTarjetas(listaDe(resTarjetas.value));
      }
      if (resTerceros.status === "fulfilled") {
        setTerceros(listaDe(resTerceros.value));
      }
    });
    return () => {
      vigente = false;
    };
  }, [abierto, usuario?.idUsuario, recargarPorRevisar]);

  const cerrarCentro = () => {
    if (ocupadoId || eliminandoMovimiento) return;
    setIdNotificacionSeleccionada(null);
    setMovimientoDetalle(null);
    setMovimientoEditando(null);
    setMovimientoEliminando(null);
    setErrorAccion("");
    alCerrar();
  };

  const registrarTercero = async (datos) => {
    const respuestaTercero = await crearTercero(datos);
    const tercero =
      respuestaTercero?.datos || respuestaTercero?.data || respuestaTercero;
    if (!tercero?.idTercero && !tercero?.id) {
      throw new Error("No se pudo guardar el tercero.");
    }
    const normalizado = {
      ...tercero,
      idTercero: tercero.idTercero ?? tercero.id,
    };
    setTerceros((actuales) => [
      normalizado,
      ...actuales.filter(
        (actual) =>
          String(actual?.idTercero ?? actual?.id) !==
          String(normalizado.idTercero),
      ),
    ]);
    return normalizado;
  };

  const prepararEliminacion = (movimiento) => {
    setMotivoAnulacion("");
    setErrorAccion("");
    setRequierePermisoGmail(false);
    setRequiereReconexionGmail(false);
    setAvisoPermisoGmail("");
    setMovimientoEliminando(movimiento);
  };

  const autorizarPermisoMovimiento = async () => {
    if (!gmailMovimientoAEliminar?.cuentaId || autorizandoPermisoGmail) return;
    setAutorizandoPermisoGmail(true);
    setAvisoPermisoGmail("");
    setErrorAccion("");
    try {
      await conectarGmail({
        incluirModificar: true,
        cuentaEsperadaId: gmailMovimientoAEliminar.cuentaId,
      });
      setRequierePermisoGmail(false);
      setAvisoPermisoGmail(
        "Permiso autorizado. Confirma de nuevo para mover el correo y anular el movimiento.",
      );
    } catch (fallo) {
      setErrorAccion(
        fallo?.message ||
          "No se pudo autorizar el permiso para modificar tus correos.",
      );
    } finally {
      setAutorizandoPermisoGmail(false);
    }
  };

  const confirmarMovimiento = async (movimiento) => {
    const tipo = tipoMovimiento(movimiento);
    if (!esTipoClasificable(tipo)) {
      setMovimientoEditando(movimiento);
      return;
    }
    const compatibles = bolsillos.filter(
      (bolsillo) =>
        bolsillo.estado !== false &&
        String(bolsillo.estado).toLowerCase() !== "false" &&
        esBolsilloClasificable(bolsillo) &&
        tipoMovimiento(bolsillo) === tipo,
    );
    if (
      movimiento.origenTipo === "GMAIL" &&
      ["GASTO", "INGRESO", "TRANSFERENCIA"].includes(tipo)
    ) {
      setOcupadoId(movimiento.idMovimiento);
      setErrorAccion("");
      try {
        await confirmarMovimientoPorRevisar(movimiento);
      } catch (fallo) {
        setErrorAccion(
          fallo?.message || "No se pudo confirmar el movimiento Gmail.",
        );
      } finally {
        setOcupadoId("");
      }
      return;
    }
    if (compatibles.length !== 1) {
      if (compatibles.length > 1) {
        setMovimientoEditando(movimiento);
      } else {
        setErrorAccion(
          "No hay un único bolsillo activo compatible. Edita el movimiento para elegir uno.",
        );
      }
      return;
    }
    setOcupadoId(movimiento.idMovimiento);
    setErrorAccion("");
    try {
      await confirmarMovimientoPorRevisar(movimiento, compatibles[0].idBolsillo);
    } catch (fallo) {
      setErrorAccion(fallo?.message || "No se pudo confirmar el movimiento.");
    } finally {
      setOcupadoId("");
    }
  };

  const guardarEdicionMovimiento = async (datos) => {
    const idMovimiento =
      movimientoEditando?.idMovimiento ?? movimientoEditando?.id;
    if (!idMovimiento) return;
    await guardarMovimientoEditadoPorRevisar(idMovimiento, datos);
  };

  const confirmarAnulacion = async () => {
    if (!movimientoEliminando) return;
    const motivo = String(motivoAnulacion || "").trim();
    if (!motivo) {
      setErrorAccion("Escribe el motivo de anulación.");
      return;
    }
    setEliminandoMovimiento(true);
    setErrorAccion("");
    setRequierePermisoGmail(false);
    setRequiereReconexionGmail(false);
    try {
      await anularMovimientoPorRevisar(movimientoEliminando, motivo);
      setMovimientoEliminando(null);
      setMotivoAnulacion("");
    } catch (fallo) {
      setRequierePermisoGmail(fallo?.requires_scope_authorization === true);
      setRequiereReconexionGmail(fallo?.requires_reconnect === true);
      setErrorAccion(fallo?.message || "No se pudo eliminar el movimiento.");
    } finally {
      setEliminandoMovimiento(false);
    }
  };

  const bolsillosMovimiento = bolsillos.filter(
    (bolsillo) => bolsillo.estado !== false,
  );

  const mostrarPorRevisar =
    filtro === "POR_REVISAR" ||
    (filtro === "TODAS" && (movimientosPorRevisar.length > 0 || cargandoPorRevisar));
  const mostrarAvisos = filtro === "AVISOS" || filtro === "TODAS";
  const sinElementosEnTodas =
    filtro === "TODAS" &&
    !cargandoPorRevisar &&
    movimientosPorRevisar.length === 0 &&
    notificaciones.length === 0;

  return (
    <>
      <ModalDetalleRegistro
        abierto={abierto && !submodalAbierto}
        titulo="Notificaciones"
        alCerrar={cerrarCentro}
        triggerRef={triggerRef}
        ancho="max-w-2xl"
        icono={Bell}
        etiquetaCerrar="Cerrar notificaciones"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Filtrar notificaciones"
              className="inline-flex flex-wrap gap-1 rounded-xl bg-bg-cream/80 p-1"
            >
              {[
                { id: "TODAS", etiqueta: "Todas", conteo: totalNotificaciones },
                {
                  id: "POR_REVISAR",
                  etiqueta: "Por revisar",
                  conteo: cantidadPorRevisar,
                },
                { id: "AVISOS", etiqueta: "Avisos", conteo: noLeidas },
              ].map((tab) => {
                const activo = filtro === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activo}
                    onClick={() => setFiltro(tab.id)}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      activo
                        ? "bg-white text-emerald-primary shadow-sm"
                        : "text-slate-text hover:text-bg-dark"
                    }`}
                  >
                    <span>{tab.etiqueta}</span>
                    {tab.conteo > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                          activo
                            ? "bg-emerald-primary/10 text-emerald-primary"
                            : "bg-border-line/50 text-bg-dark"
                        }`}
                      >
                        {tab.conteo > 99 ? "99+" : tab.conteo}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {mostrarAvisos && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={marcarTodasLeidas}
                  disabled={!notificaciones.some((n) => !n.leida)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-line px-3 text-xs font-medium text-bg-dark hover:border-emerald-primary/50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCheck className="h-4 w-4" aria-hidden="true" />
                  Marcar leídas
                </button>
                <button
                  type="button"
                  onClick={limpiarBandeja}
                  disabled={notificaciones.length === 0}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-line px-3 text-xs font-medium text-bg-dark hover:border-red-300 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Limpiar
                </button>
              </div>
            )}
          </div>

          <AlertaGlobal
            tipo="error"
            mensaje={errorAccion || errorPorRevisar}
            idBase="CentroNotificacionesModal-error"
          />

          {mostrarAvisos && estadoCorreos && (
            <div
              className="rounded-xl border border-border-line/70 bg-bg-cream/60 px-4 py-3"
              aria-live="polite"
            >
              {estadoCorreos.actualizando ? (
                <p
                  role="status"
                  className="flex items-center gap-2 text-sm font-medium text-emerald-primary"
                >
                  <RefreshCw
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Actualizando correos…{" "}
                  {estadoCorreos.enEspera + estadoCorreos.procesando} en espera
                </p>
              ) : estadoCorreos.requiereAtencion ? (
                <p className="text-sm font-medium text-red-700">
                  Atención requerida en la sincronización de Gmail.
                </p>
              ) : (
                <p className="text-sm font-medium text-bg-dark">
                  Correos al día.
                </p>
              )}
              {estadoCorreos.errores > 0 && (
                <div className="mt-2 space-y-2">
                  <ul className="space-y-1 text-sm text-red-700">
                    {(estadoCorreos.cuentasConError || []).map((cuenta) => (
                      <li key={cuenta.cuentaId} className="break-words">
                        <span className="font-medium">{cuenta.correo}:</span>{" "}
                        {cuenta.errores} correo{cuenta.errores === 1 ? "" : "s"}
                        {cuenta.ultimoError ? ` · ${cuenta.ultimoError}` : ""}
                      </li>
                    ))}
                    {(!estadoCorreos.cuentasConError ||
                      estadoCorreos.cuentasConError.length === 0) && (
                      <li>
                        {estadoCorreos.errores} correo
                        {estadoCorreos.errores === 1 ? "" : "s"} con error de
                        sincronización.
                        {estadoCorreos.ultimoError
                          ? ` ${estadoCorreos.ultimoError}`
                          : ""}
                      </li>
                    )}
                  </ul>
                  <button
                    type="button"
                    onClick={reintentarErroresDeSincronizacion}
                    disabled={reintentandoErrores}
                    className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-red-300 px-3 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${reintentandoErrores ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    {reintentandoErrores
                      ? "Reintentando…"
                      : "Reintentar errores"}
                  </button>
                </div>
              )}
              {estadoCorreos.ultimaSincronizacion && (
                <p className="mt-1 text-xs text-slate-text">
                  Última sincronización Gmail:{" "}
                  {fechaLegible(estadoCorreos.ultimaSincronizacion)}
                </p>
              )}
            </div>
          )}

          {mostrarAvisos && sincronizando && (
            <p role="status" className="text-sm text-slate-text">
              Analizando correos financieros…
            </p>
          )}
          {mostrarAvisos && errorSincronizacion && (
            <p
              role="alert"
              className="rounded-xl border border-red-300/40 bg-red-50 p-3 text-sm text-red-700"
            >
              {errorSincronizacion}
            </p>
          )}

          {mostrarPorRevisar && (
            <section aria-label="Movimientos por revisar" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-text">
                  Movimientos por revisar ({cantidadPorRevisar})
                </h3>
              </div>
              {cargandoPorRevisar && (
                <p role="status" className="text-sm text-slate-text">
                  Cargando movimientos pendientes…
                </p>
              )}
              {!cargandoPorRevisar &&
                !errorPorRevisar &&
                movimientosPorRevisar.length === 0 && (
                  <p className="rounded-xl border border-border-line/50 bg-bg-cream/50 p-4 text-sm text-slate-text">
                    No hay movimientos pendientes de revisión.
                  </p>
                )}
              {movimientosPorRevisar.length > 0 && (
                <ul className="max-h-[40vh] space-y-2 overflow-y-auto pr-1">
                  {movimientosPorRevisar.map((movimiento) => {
                    const titulo = nombreMovimiento(movimiento);
                    const contexto = [
                      movimiento.tipo,
                      fechaMovimiento(movimiento.fecha),
                      entidadMovimiento(movimiento),
                    ]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <li
                        key={movimiento.idMovimiento}
                        className="rounded-xl border border-amber-500/30 bg-amber-50/40 p-3.5"
                      >
                        <div className="flex flex-wrap justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setMovimientoDetalle(movimiento)}
                            aria-label={`Ver detalle del movimiento ${titulo}`}
                            className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                          >
                            <p className="font-semibold text-bg-dark">
                              {titulo}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-text">
                              {contexto}
                            </p>
                          </button>
                          <p className="font-semibold tabular-nums text-bg-dark">
                            {formatoMoneda.format(Number(movimiento.monto) || 0)}
                          </p>
                        </div>
                        <div className="mt-3 flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => prepararEliminacion(movimiento)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-line px-3 text-xs font-medium text-bg-dark hover:border-red-300 hover:text-red-700"
                          >
                            Eliminar
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(ocupadoId)}
                            onClick={() => setMovimientoEditando(movimiento)}
                            className="min-h-9 rounded-lg border border-border-line px-3 text-xs font-medium text-bg-dark hover:border-emerald-primary/50"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(ocupadoId)}
                            onClick={() => confirmarMovimiento(movimiento)}
                            className="min-h-9 rounded-lg bg-emerald-primary px-3 text-xs font-semibold text-white hover:bg-emerald-hover disabled:opacity-60"
                          >
                            {ocupadoId === movimiento.idMovimiento
                              ? "Confirmando…"
                              : "Confirmar"}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {mostrarAvisos && !sinElementosEnTodas && (
            <section aria-label="Notificaciones y alertas" className="space-y-2">
              {filtro === "TODAS" && movimientosPorRevisar.length > 0 && (
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-text">
                  Alertas y correos ({notificaciones.length})
                </h3>
              )}
              {notificaciones.length === 0 ? (
                <p className="rounded-xl border border-border-line/50 bg-bg-cream/50 p-4 text-sm text-slate-text">
                  No hay notificaciones guardadas.
                </p>
              ) : (
                <ul
                  className="max-h-[45vh] space-y-2 overflow-y-auto pr-1"
                  aria-label="Notificaciones guardadas"
                >
                  {notificaciones.map((notificacion) => (
                    <li key={notificacion.id}>
                      <div
                        className={`flex items-start gap-2 rounded-xl border p-3 transition-colors hover:border-emerald-primary/40 ${
                          notificacion.leida
                            ? "border-border-line/50 bg-bg-cream/40"
                            : "border-emerald-primary/30 bg-emerald-primary/5"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setIdNotificacionSeleccionada(notificacion.id);
                            marcarComoLeida(notificacion.id);
                          }}
                          className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                          aria-label={`Ver detalle de notificación: ${notificacion.asunto}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p
                              className={`min-w-0 break-words text-sm ${
                                notificacion.leida
                                  ? "text-slate-text"
                                  : "font-medium text-bg-dark"
                              }`}
                            >
                              {notificacion.asunto}
                            </p>
                            {!notificacion.leida && (
                              <span
                                className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-primary"
                                aria-label="No leída"
                              />
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-text">
                            {textoOrigen(notificacion.origen)}
                            {formatearFecha(notificacion.fecha)
                              ? ` · ${formatearFecha(notificacion.fecha)}`
                              : ""}
                            {notificacion.cuentaGmail
                              ? ` · ${notificacion.cuentaGmail}`
                              : ""}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => eliminarNotificacion(notificacion.id)}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-text transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                          aria-label={`Eliminar notificación: ${notificacion.asunto}`}
                          title="Eliminar notificación"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {sinElementosEnTodas && (
            <p className="rounded-xl border border-border-line/50 bg-bg-cream/50 p-4 text-sm text-slate-text">
              No hay notificaciones ni movimientos pendientes.
            </p>
          )}
        </div>
      </ModalDetalleRegistro>

      <ModalDetalleRegistro
        abierto={abierto && Boolean(notificacionSeleccionada)}
        titulo="Detalle de notificación"
        alCerrar={() => setIdNotificacionSeleccionada(null)}
        triggerRef={triggerRef}
        ancho="max-w-lg"
        icono={Bell}
        etiquetaCerrar="Cerrar detalle de notificación"
      >
        {notificacionSeleccionada && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-text">
                Asunto
              </p>
              <p className="mt-1 break-words text-sm font-medium text-bg-dark">
                {notificacionSeleccionada.asunto}
              </p>
            </div>
            {notificacionSeleccionada.mensaje ? (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-text">
                  Mensaje
                </p>
                <p className="mt-1 break-words text-sm text-bg-dark">
                  {notificacionSeleccionada.mensaje}
                </p>
              </div>
            ) : null}
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-text">
                  Fecha
                </dt>
                <dd className="mt-1 text-sm text-bg-dark">
                  {formatearFecha(notificacionSeleccionada.fecha) || "Sin fecha"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-text">
                  Estado
                </dt>
                <dd className="mt-1 text-sm text-bg-dark">
                  {notificacionSeleccionada.leida ? "Leída" : "No leída"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-text">
                  Origen
                </dt>
                <dd className="mt-1 text-sm text-bg-dark">
                  {textoOrigen(notificacionSeleccionada.origen)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-text">
                  Página
                </dt>
                <dd className="mt-1 break-all text-sm text-bg-dark">
                  {notificacionSeleccionada.pagina || "No disponible"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-text">
                  Cuenta
                </dt>
                <dd className="mt-1 break-all text-sm text-bg-dark">
                  {notificacionSeleccionada.cuentaGmail || "No disponible"}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </ModalDetalleRegistro>

      <DetalleMovimientoModal
        movimiento={abierto ? movimientoDetalle : null}
        triggerRef={triggerRef}
        alCerrar={() => setMovimientoDetalle(null)}
        alEditar={() => {
          const objetivo = movimientoDetalle;
          setMovimientoDetalle(null);
          setMovimientoEditando(objetivo);
        }}
        alEliminar={() => {
          const objetivo = movimientoDetalle;
          setMovimientoDetalle(null);
          prepararEliminacion(objetivo);
        }}
      />

      <ModalCrearMovimientoContable
        abierto={abierto && Boolean(movimientoEditando)}
        modo="editar"
        movimiento={movimientoEditando}
        bolsillos={bolsillosMovimiento}
        tarjetas={tarjetas}
        terceros={terceros}
        alCrearTercero={registrarTercero}
        triggerRef={triggerRef}
        alCerrar={() => setMovimientoEditando(null)}
        alGuardar={guardarEdicionMovimiento}
      />

      <ModalDetalleRegistro
        abierto={abierto && Boolean(movimientoEliminando)}
        titulo="Anular movimiento"
        triggerRef={triggerRef}
        alCerrar={() => {
          if (eliminandoMovimiento) return;
          setMovimientoEliminando(null);
          setMotivoAnulacion("");
          setErrorAccion("");
        }}
        ancho="max-w-md"
      >
        <p className="mb-4 text-sm text-slate-text">
          ¿Anular el movimiento{" "}
          <strong className="text-bg-dark">
            {movimientoEliminando?.descripcion ||
              movimientoEliminando?.concepto ||
              movimientoEliminando?.categoria}
          </strong>
          ?{" "}
          {referenciaGmailMovimiento(movimientoEliminando)
            ? "El correo asociado se moverá a la papelera de Gmail y el movimiento quedará anulado en el historial."
            : "El movimiento se conservará en el historial como anulado."}
        </p>
        <label
          htmlFor="notificaciones-motivo-anulacion"
          className="mb-4 block text-sm font-medium text-bg-dark"
        >
          Motivo de anulación <span className="text-red-700">*</span>
          <textarea
            id="notificaciones-motivo-anulacion"
            required
            maxLength={1000}
            rows={3}
            value={motivoAnulacion}
            onChange={(evento) => {
              setMotivoAnulacion(evento.target.value);
              setErrorAccion("");
            }}
            placeholder="Escribe por qué se anula este movimiento"
            className="mt-1 w-full resize-y rounded-xl border border-border-line bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
          />
        </label>
        <AlertaGlobal
          tipo="error"
          mensaje={errorAccion}
          idBase="CentroNotificacionesModal-errorAnular"
        />
        {requierePermisoGmail && gmailMovimientoAEliminar?.cuentaId && (
          <button
            type="button"
            onClick={autorizarPermisoMovimiento}
            disabled={autorizandoPermisoGmail}
            className="mb-4 inline-flex min-h-10 items-center rounded-lg bg-amber-600 px-4 text-sm font-medium text-white transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {autorizandoPermisoGmail
              ? "Autorizando…"
              : "Autorizar permiso de Gmail"}
          </button>
        )}
        {requiereReconexionGmail && (
          <Link
            to="/dashboard/configuracion"
            onClick={cerrarCentro}
            className="mb-4 inline-flex min-h-10 items-center rounded-lg border border-amber-400 px-4 text-sm font-medium text-amber-900"
          >
            Reconectar Gmail en Configuración
          </Link>
        )}
        {avisoPermisoGmail && (
          <p
            role="status"
            className="mb-4 rounded-xl border border-emerald-primary/30 bg-emerald-primary/5 p-3 text-sm text-emerald-primary"
          >
            {avisoPermisoGmail}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={eliminandoMovimiento}
            onClick={() => {
              setMovimientoEliminando(null);
              setMotivoAnulacion("");
              setErrorAccion("");
            }}
            className="min-h-10 rounded-xl border border-border-line px-4 text-sm font-medium text-bg-dark hover:bg-bg-cream disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={eliminandoMovimiento || !motivoAnulacion.trim()}
            onClick={confirmarAnulacion}
            className="min-h-10 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
          >
            {eliminandoMovimiento ? "Anulando…" : "Anular movimiento"}
          </button>
        </div>
      </ModalDetalleRegistro>
    </>
  );
}
