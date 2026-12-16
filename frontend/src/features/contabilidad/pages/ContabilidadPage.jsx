/**
 * @uso        Orquesta bolsillos, movimientos y modales de Contabilidad
 * @funciones  ContabilidadPage()
 * @datos      Coordina useContabilidad y los componentes de encabezado, cards y condiciones
 * @eventos    Crear, consultar, editar y eliminar bolsillos o movimientos
 * @estados    Selecciones de detalle, revisión y refs de foco
 * @usadoPor   App.jsx mediante la API pública de features/contabilidad
 */
import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import ModalDetalleRegistro from "../../../components/domain/modales/ModalDetalleRegistro";
import RespuestaMovimiento from "../components/feedback/RespuestaMovimiento";
import ContabilidadHeader from "../components/headers/ContabilidadHeader";
import BolsillosContablesCondiciones from "../components/conditions/BolsillosContablesCondiciones";
import ModalBolsillo from "../components/modals/ModalBolsillo";
import DetalleBolsilloModal from "../components/modals/DetalleBolsilloModal";
import DetalleBalanceModal from "../components/modals/DetalleBalanceModal";
import DetalleTipoMovimientoModal from "../components/modals/DetalleTipoMovimientoModal";
import DetalleMovimientoModal from "../components/modals/DetalleMovimientoModal";
import ModalCrearMovimientoContable from "../components/modals/ModalCrearMovimientoContable";
import MovimientosContablesSection from "../components/sections/MovimientosContablesSection";
import useContabilidad from "../hooks/useContabilidad";
import { actualizarMovimiento } from "../services/movimientosService";
import { useGmail } from "../../../context/GmailContext";
import {
  agregarSaldoDisponible,
  crearFiltrosMovimiento,
  esBolsilloFijo,
  referenciaGmailMovimiento,
} from "../utils/contabilidadHelpers";
import {
  importarMovimientosGmailPendientes,
  sincronizarOrigenesMovimientosGmail,
} from "../../suscripciones/services/suscripcionesServicio";
import { AlertaGlobal } from "../../../features/error";
import { MovimientosBolsilloProvider } from "../context/MovimientosBolsilloContext";

/** Página de bolsillos persistidos y movimientos contables. */
export default function ContabilidadPage() {
  const [bolsilloDetalle, setBolsilloDetalle] = useState(null);
  const [movimientoDetalle, setMovimientoDetalle] = useState(null);
  const [balanceAbierto, setBalanceAbierto] = useState(false);
  const [tipoMovimientoDetalle, setTipoMovimientoDetalle] = useState(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const {
    navigate,
    usuario,
    movimientos,
    filtroMovimiento,
    setFiltroMovimiento,
    cargandoMovimientos,
    errorMovimientos,
    resumenesBolsillos,
    cargandoResumenes,
    errorResumenes,
    crearMovimientoAbierto,
    setCrearMovimientoAbierto,
    resumenMensual,
    cargandoResumenMensual,
    revisionMovimientos,
    movimientoEditando,
    setMovimientoEditando,
    movimientoEliminando,
    setMovimientoEliminando,
    eliminandoMovimiento,
    errorEliminarMovimiento,
    setErrorEliminarMovimiento,
    requierePermisoGmail,
    setRequierePermisoGmail,
    requiereReconexionGmail,
    setRequiereReconexionGmail,
    respuesta,
    setRespuesta,
    bolsillos,
    tarjetas,
    terceros,
    contactos,
    registrarTercero,
    registrarContacto,
    actualizarTercero,
    eliminarTercero,
    cargandoBolsillos,
    errorBolsillos,
    modalBolsillo,
    setModalBolsillo,
    disparadorBolsilloRef,
    disparadorMovimientoRef,
    abrirModalBolsillo,
    guardarBolsillo,
    borrarBolsillo,
    guardarMovimiento,
    confirmarEliminarMovimiento,
    recuperarMovimiento,
    recargarMovimientos,
  } = useContabilidad();

  const sincronizacionHechaRef = useRef(false);
  const disparadorBalanceRef = useRef(null);
  const disparadorTipoDetalleRef = useRef(null);
  const recargarMovimientosRef = useRef(recargarMovimientos);
  recargarMovimientosRef.current = recargarMovimientos;
  const [sincronizandoApodos, setSincronizandoApodos] = useState(false);
  const [sincronizandoMovimientos, setSincronizandoMovimientos] = useState(false);
  const importacionHechaRef = useRef(false);
  const { gmailConectado, cuentasGmail, conectarGmail } = useGmail();
  const [autorizandoPermisoGmail, setAutorizandoPermisoGmail] = useState(false);
  const [avisoPermisoGmail, setAvisoPermisoGmail] = useState("");
  const gmailMovimientoAEliminar = referenciaGmailMovimiento(movimientoEliminando);

  const autorizarPermisoMovimiento = async () => {
    if (!gmailMovimientoAEliminar?.cuentaId || autorizandoPermisoGmail) return;
    setAutorizandoPermisoGmail(true);
    setAvisoPermisoGmail("");
    setErrorEliminarMovimiento("");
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
      setErrorEliminarMovimiento(
        fallo?.message || "No se pudo autorizar el permiso para modificar tus correos.",
      );
    } finally {
      setAutorizandoPermisoGmail(false);
    }
  };

  const prepararEliminacionMovimiento = (movimiento) => {
    setMotivoAnulacion("");
    setErrorEliminarMovimiento("");
    setRequierePermisoGmail(false);
    setRequiereReconexionGmail(false);
    setAvisoPermisoGmail("");
    setMovimientoEliminando(movimiento);
  };

  useEffect(() => {
    let vigente = true;
    if (sincronizacionHechaRef.current || !usuario?.idUsuario || cargandoMovimientos)
      return () => {
        vigente = false;
      };
    const ejecutar = async () => {
      sincronizacionHechaRef.current = true;
      setSincronizandoApodos(true);
      try {
        const resultado = await sincronizarOrigenesMovimientosGmail();
        if (vigente && resultado.actualizados > 0) {
          setRespuesta({
            tipo: "exito",
            mensaje: `${resultado.actualizados} movimiento(s) actualizado(s) con el apodo de la suscripción como origen.`,
          });
          recargarMovimientosRef.current();
        }
      } catch {
        if (vigente)
          setRespuesta({
            tipo: "error",
            mensaje: "No se pudieron sincronizar los orígenes de las suscripciones.",
          });
      } finally {
        if (vigente) setSincronizandoApodos(false);
      }
    };
    ejecutar();
    return () => {
      vigente = false;
    };
  }, [usuario?.idUsuario, cargandoMovimientos]);

  // Importa los movimientos financieros de Gmail todavía no cargados a Contabilidad.
  useEffect(() => {
    let vigente = true;
    if (!usuario?.idUsuario || !gmailConectado || cuentasGmail.length === 0) return () => { vigente = false; };
    if (importacionHechaRef.current) return () => { vigente = false; };
    const ejecutar = async () => {
      importacionHechaRef.current = true;
      setSincronizandoMovimientos(true);
      try {
        const resultado = await importarMovimientosGmailPendientes(cuentasGmail);
        if (vigente && resultado?.creados > 0) {
          recargarMovimientosRef.current();
        }
      } catch {
        // Importación de Gmails silenciosa en este paso
      } finally {
        if (vigente) setSincronizandoMovimientos(false);
      }
    };
    ejecutar();
    return () => {
      vigente = false;
    };
  }, [usuario?.idUsuario, gmailConectado, cuentasGmail]);

  const bolsillosActivos = bolsillos.filter(
    (bolsillo) => bolsillo.estado !== false,
  );
  /** Devuelve el bolsillo fijo compatible para devolver un movimiento (Ingresos/Gastos según tipo). */
  const bolsilloPorDefecto = (movimiento) => {
    const tipo = String(movimiento?.tipo || "").toUpperCase();
    const esIngreso = tipo === "INGRESO";
    const fijo = bolsillos.find(
      (bolsillo) =>
        esBolsilloFijo(bolsillo) &&
        (esIngreso
          ? String(bolsillo.tipo || "").toUpperCase() === "INGRESO"
          : String(bolsillo.tipo || "").toUpperCase() === "GASTO"),
    );
    return fijo?.idBolsillo ?? null;
  };
  const bolsillosConSaldo = agregarSaldoDisponible(
    bolsillos,
    resumenesBolsillos,
  );
  const bolsillosMovimiento = movimientoEditando
    ? bolsillosConSaldo
    : bolsillosConSaldo.filter((bolsillo) => bolsillo.estado !== false);
  const filtrosMovimiento = crearFiltrosMovimiento(bolsillos);
  const abrirMovimiento = () => {
    if (!usuario?.idUsuario) {
      navigate("/", { replace: true });
      return;
    }
    setRespuesta(null);
    setMovimientoEditando(null);
    setCrearMovimientoAbierto(true);
  };
  const abrirBolsillo = (evento) => {
    if (!usuario?.idUsuario) {
      navigate("/", { replace: true });
      return;
    }
    abrirModalBolsillo("crear", null, evento);
  };
  const abrirDetalleBolsillo = (bolsillo, evento) => {
    if (!bolsillo?.idBolsillo) {
      disparadorTipoDetalleRef.current = evento.currentTarget;
      setTipoMovimientoDetalle(String(bolsillo?.tipo || "").toUpperCase());
      return;
    }
    disparadorBolsilloRef.current = evento.currentTarget;
    setBolsilloDetalle(bolsillo);
  };
  const abrirDetalleMovimiento = (movimiento, evento) => {
    disparadorMovimientoRef.current = evento.currentTarget;
    setMovimientoDetalle(movimiento);
  };
  const abrirDetalleBalance = (evento) => {
    disparadorBalanceRef.current = evento?.currentTarget || null;
    setBalanceAbierto(true);
  };

  return (
    <MovimientosBolsilloProvider bolsillos={bolsillos} revision={revisionMovimientos}>
    <section aria-labelledby="contabilidad-titulo" className="space-y-6 pt-6">
      <ContabilidadHeader
        movimientos={movimientos}
        alImportar={recargarMovimientos}
      />
      <BolsillosContablesCondiciones
        bolsillos={bolsillos}
        cargandoBolsillos={cargandoBolsillos}
        errorBolsillos={errorBolsillos}
        resumenes={resumenesBolsillos}
        resumenMensual={resumenMensual}
        cargandoResumenes={cargandoResumenes}
        cargandoResumenMensual={cargandoResumenMensual}
        errorResumenes={errorResumenes}
        alAbrirDetalle={abrirDetalleBolsillo}
        alAbrirBalance={abrirDetalleBalance}
        alAbrirBolsillo={abrirBolsillo}
        terceros={terceros}
        alCrearTercero={registrarTercero}
        alActualizarTercero={actualizarTercero}
        alEliminarTercero={eliminarTercero}
      />
      <MovimientosContablesSection
        movimientos={movimientos}
        filtros={filtrosMovimiento}
        filtroActivo={filtroMovimiento}
        cargando={cargandoMovimientos}
        error={errorMovimientos}
        hayBolsillosActivos={bolsillosActivos.length > 0}
        disparadorMovimientoRef={disparadorMovimientoRef}
        alCambiarFiltro={setFiltroMovimiento}
        alAbrirMovimiento={abrirMovimiento}
        alAbrirDetalle={abrirDetalleMovimiento}
      />

      <RespuestaMovimiento
        respuesta={respuesta}
        className="fixed right-4 top-20 z-40 w-[min(calc(100vw-2rem),24rem)] border-emerald-700 bg-emerald-700 px-5 py-4 text-base font-semibold text-white shadow-xl"
      />
      <ModalBolsillo
        abierto={modalBolsillo.abierto}
        modo={modalBolsillo.modo}
        bolsillo={modalBolsillo.bolsillo}
        contactos={contactos}
        alCrearContacto={registrarContacto}
        alCrearTercero={registrarTercero}
        terceros={terceros}
        bolsillos={bolsillos}
        movimientos={movimientos}
        triggerRef={disparadorBolsilloRef}
        alCerrar={() =>
          setModalBolsillo({ abierto: false, modo: "crear", bolsillo: null })
        }
        alGuardar={guardarBolsillo}
        alEliminar={borrarBolsillo}
        alAlternarMovimiento={async (movimiento, bolsillo) => {
          if (!bolsillo?.idBolsillo) return;
          const estabaAsignado =
            String(movimiento?.idBolsillo) === String(bolsillo.idBolsillo);
          try {
            const destino = estabaAsignado
              ? bolsilloPorDefecto(movimiento)
              : bolsillo.idBolsillo;
            if (!destino) {
              setRespuesta({
                tipo: "error",
                mensaje: "No hay un bolsillo fijo compatible para devolver este movimiento.",
              });
              return;
            }
            await actualizarMovimiento(movimiento.idMovimiento, {
              idBolsillo: destino,
              tipo: movimiento.tipo,
              fecha: movimiento.fecha,
              monto: movimiento.monto,
              categoria: movimiento.categoria,
              concepto: movimiento.concepto,
              origenTipo: movimiento.origenTipo,
              origenId: movimiento.origenId,
              origenNombre: movimiento.origenNombre,
            });
            recargarMovimientosRef.current?.();
          } catch {
            setRespuesta({
              tipo: "error",
              mensaje: "No se pudo mover el movimiento. Revisa qué bolsillos están disponibles.",
            });
          }
        }}
      />
      <DetalleBolsilloModal
        abierto={Boolean(bolsilloDetalle)}
        bolsillo={bolsilloDetalle}
        triggerRef={disparadorBolsilloRef}
        alCerrar={() => setBolsilloDetalle(null)}
        alEditar={() => {
          setModalBolsillo({
            abierto: true,
            modo: "editar",
            bolsillo: bolsilloDetalle,
          });
          setBolsilloDetalle(null);
        }}
        alEliminar={() => {
          setModalBolsillo({
            abierto: true,
            modo: "eliminar",
            bolsillo: bolsilloDetalle,
          });
          setBolsilloDetalle(null);
        }}
        revision={revisionMovimientos}
        alEditarMovimiento={(movimiento) => {
          setMovimientoEditando(movimiento);
          setCrearMovimientoAbierto(true);
        }}
        alEliminarMovimiento={(movimiento) => {
          prepararEliminacionMovimiento(movimiento);
        }}
      />
      <DetalleBalanceModal
        abierto={balanceAbierto}
        resumenMensual={resumenMensual}
        triggerRef={disparadorBalanceRef}
        alCerrar={() => setBalanceAbierto(false)}
      />
      <DetalleTipoMovimientoModal
        tipo={tipoMovimientoDetalle}
        triggerRef={disparadorTipoDetalleRef}
        alCerrar={() => setTipoMovimientoDetalle(null)}
      />
      <DetalleMovimientoModal
        movimiento={movimientoDetalle}
        triggerRef={disparadorMovimientoRef}
        alCerrar={() => setMovimientoDetalle(null)}
        alRecuperar={async () => {
          const id = movimientoDetalle?.idMovimiento ?? movimientoDetalle?.id;
          if (id && await recuperarMovimiento(id)) setMovimientoDetalle(null);
        }}
        alEditar={() => {
          setMovimientoDetalle(null);
          setMovimientoEditando(movimientoDetalle);
          setCrearMovimientoAbierto(true);
        }}
        alEliminar={() => {
          setMovimientoDetalle(null);
          prepararEliminacionMovimiento(movimientoDetalle);
        }}
      />
      <ModalCrearMovimientoContable
        abierto={crearMovimientoAbierto}
        modo={movimientoEditando ? "editar" : "crear"}
        movimiento={movimientoEditando}
        bolsillos={bolsillosMovimiento}
        resumenesBolsillos={resumenesBolsillos}
        balanceDisponible={resumenMensual?.balanceDisponible}
        tarjetas={tarjetas}
        terceros={terceros}
        alCrearTercero={registrarTercero}
        triggerRef={disparadorMovimientoRef}
        alCerrar={() => {
          setCrearMovimientoAbierto(false);
          setMovimientoEditando(null);
        }}
        alGuardar={guardarMovimiento}
      />
      <ModalDetalleRegistro
        abierto={Boolean(movimientoEliminando)}
        titulo="Anular movimiento"
        triggerRef={disparadorMovimientoRef}
        alCerrar={() => {
          if (eliminandoMovimiento) return;
          setMovimientoEliminando(null);
          setMotivoAnulacion("");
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
          htmlFor="motivo-anulacion-movimiento"
          className="mb-4 block text-sm font-medium text-bg-dark"
        >
          Motivo de anulación <span className="text-red-700">*</span>
          <textarea
            id="motivo-anulacion-movimiento"
            required
            maxLength={1000}
            rows={3}
            value={motivoAnulacion}
            onChange={(evento) => {
              setMotivoAnulacion(evento.target.value);
              setErrorEliminarMovimiento("");
            }}
            placeholder="Escribe por qué se anula este movimiento"
            className="mt-1 w-full resize-y rounded-xl border border-border-line bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
          />
        </label>
        <AlertaGlobal
          tipo="error"
          mensaje={errorEliminarMovimiento}
          idBase="ContabilidadPage-errorEliminarMovimiento"
        />
        {requierePermisoGmail && gmailMovimientoAEliminar?.cuentaId && (
          <button
            type="button"
            onClick={autorizarPermisoMovimiento}
            disabled={autorizandoPermisoGmail}
            className="mb-4 inline-flex min-h-10 items-center rounded-lg bg-amber-600 px-4 text-sm font-medium text-white transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {autorizandoPermisoGmail ? "Autorizando…" : "Autorizar permiso de Gmail"}
          </button>
        )}
        {requiereReconexionGmail && (
          <Link
            to="/dashboard/configuracion"
            className="mb-4 inline-flex min-h-10 items-center rounded-lg border border-amber-400 px-4 text-sm font-medium text-amber-900"
          >
            Reconectar Gmail en Configuración
          </Link>
        )}
        {avisoPermisoGmail && (
          <p role="status" className="mb-4 rounded-xl border border-emerald-primary/30 bg-emerald-primary/5 p-3 text-sm text-emerald-primary">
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
            }}
            className="min-h-10 rounded-xl border border-border-line px-4 text-sm font-medium text-bg-dark hover:bg-bg-cream disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={eliminandoMovimiento || !motivoAnulacion.trim()}
            onClick={async () => {
              const confirmado = await confirmarEliminarMovimiento(motivoAnulacion);
              if (confirmado) {
                setMotivoAnulacion("");
              }
            }}
            className="min-h-10 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
          >
            {eliminandoMovimiento ? "Anulando…" : "Anular movimiento"}
          </button>
        </div>
      </ModalDetalleRegistro>
    </section>
    </MovimientosBolsilloProvider>
  );
}
