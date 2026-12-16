import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUsuarioActivo } from "../../../context/UsuarioActivoContext";
import {
  actualizarBolsillo,
  crearBolsillo,
  eliminarBolsillo,
  listarBolsillos,
} from "../services/bolsillosService";
import {
  actualizarMovimiento,
  crearMovimiento,
  eliminarMovimiento,
  listarMovimientos,
  obtenerResumenGlobal,
  obtenerResumenesBolsillos,
  recuperarMovimiento as recuperarMovimientoService,
} from "../services/movimientosService";
import { obtenerTarjetasPorUsuario } from "../tarjetas/services/tarjetasService";
import { crearContacto as crearContactoService, obtenerContactosPorUsuario } from "../../contactos/services/contactosService";
import {
  actualizarTercero as actualizarTerceroService,
  crearTercero,
  eliminarTercero as eliminarTerceroService,
  listarTerceros,
} from "../services/tercerosService";
import { moverCorreoAPapelera } from "../../correos/services/papeleraService";
import { referenciaGmailMovimiento } from "../utils/contabilidadHelpers";
import { useMesActual } from "./useMesActual";

const listaDe = (respuesta) =>
  Array.isArray(respuesta)
    ? respuesta
    : respuesta?.datos || respuesta?.data || respuesta?.content || [];

export default function useContabilidad() {
  const navigate = useNavigate();
  const { usuario } = useUsuarioActivo();
  const claveMesActual = useMesActual();
  const [movimientos, setMovimientos] = useState([]);
  const [filtroMovimiento, setFiltroMovimiento] = useState("TODOS");
  const [cargandoMovimientos, setCargandoMovimientos] = useState(false);
  const [errorMovimientos, setErrorMovimientos] = useState("");
  const [revisionMovimientos, setRevisionMovimientos] = useState(0);
  const [resumenesBolsillos, setResumenesBolsillos] = useState({});
  const [cargandoResumenes, setCargandoResumenes] = useState(false);
  const [errorResumenes, setErrorResumenes] = useState("");
  const [resumenMensual, setResumenMensual] = useState(null);
  const [cargandoResumenMensual, setCargandoResumenMensual] = useState(false);
  const [crearMovimientoAbierto, setCrearMovimientoAbierto] = useState(false);
  const [movimientoEditando, setMovimientoEditando] = useState(null);
  const [movimientoEliminando, setMovimientoEliminando] = useState(null);
  const [eliminandoMovimiento, setEliminandoMovimiento] = useState(false);
  const [errorEliminarMovimiento, setErrorEliminarMovimiento] = useState("");
  const [requierePermisoGmail, setRequierePermisoGmail] = useState(false);
  const [requiereReconexionGmail, setRequiereReconexionGmail] = useState(false);
  const [respuesta, setRespuesta] = useState(null);
  const [bolsillos, setBolsillos] = useState([]);
  const [tarjetas, setTarjetas] = useState([]);
  const [terceros, setTerceros] = useState([]);
  const [contactos, setContactos] = useState([]);
  const [cargandoBolsillos, setCargandoBolsillos] = useState(true);
  const [errorBolsillos, setErrorBolsillos] = useState("");
  const [modalBolsillo, setModalBolsillo] = useState({
    abierto: false,
    modo: "crear",
    bolsillo: null,
  });
  const disparadorBolsilloRef = useRef(null);
  const disparadorMovimientoRef = useRef(null);

  const registrarTercero = async (datos) => {
    const respuestaTercero = await crearTercero(datos);
    const tercero = respuestaTercero?.datos || respuestaTercero?.data || respuestaTercero;
    if (!tercero?.idTercero && !tercero?.id) {
      throw new Error("No se pudo guardar el tercero.");
    }
    const terceroNormalizado = {
      ...tercero,
      idTercero: tercero.idTercero ?? tercero.id,
    };
    setTerceros((actuales) => [
      terceroNormalizado,
      ...actuales.filter(
        (actual) =>
          String(actual?.idTercero ?? actual?.id) !==
          String(terceroNormalizado.idTercero),
      ),
    ]);
    return terceroNormalizado;
  };

  const registrarContacto = async (datos) => {
    const respuestaContacto = await crearContactoService(datos);
    const contacto = respuestaContacto?.datos || respuestaContacto?.data || respuestaContacto;
    if (!contacto?.idContacto && !contacto?.id_contacto && !contacto?.id) {
      throw new Error("No se pudo guardar el contacto.");
    }
    const normalizado = {
      ...contacto,
      idContacto: String(contacto.idContacto ?? contacto.id_contacto ?? contacto.id),
    };
    setContactos((actuales) => [normalizado, ...actuales]);
    return normalizado;
  };

  const actualizarTercero = async (idTercero, datos) => {
    const respuesta = await actualizarTerceroService(idTercero, datos);
    const tercero = respuesta?.datos || respuesta?.data || respuesta;
    if (!tercero?.idTercero && !tercero?.id) {
      throw new Error("No se pudo actualizar el tercero.");
    }
    const normalizado = {
      ...tercero,
      idTercero: tercero.idTercero ?? tercero.id,
    };
    setTerceros((actuales) => actuales.map((actual) =>
      String(actual?.idTercero ?? actual?.id) === String(idTercero)
        ? normalizado
        : actual,
    ));
    return normalizado;
  };

  const eliminarTercero = async (idTercero) => {
    await eliminarTerceroService(idTercero);
    setTerceros((actuales) => actuales.filter(
      (tercero) => String(tercero?.idTercero ?? tercero?.id) !== String(idTercero),
    ));
  };

  useEffect(() => {
    let vigente = true;
    if (!usuario?.idUsuario) {
      setBolsillos([]);
      setCargandoBolsillos(false);
      return () => {
        vigente = false;
      };
    }
    setCargandoBolsillos(true);
    listarBolsillos()
      .then((data) => {
        if (vigente) {
          setBolsillos(listaDe(data));
          setErrorBolsillos("");
        }
      })
      .catch((fallo) => {
        if (vigente) {
          setBolsillos([]);
          setErrorBolsillos(
            fallo?.message || "No se pudieron cargar los bolsillos.",
          );
        }
      })
      .finally(() => {
        if (vigente) setCargandoBolsillos(false);
      });
    return () => {
      vigente = false;
    };
  }, [usuario?.idUsuario, revisionMovimientos]);

  useEffect(() => {
    let vigente = true;
    if (!usuario?.idUsuario) {
      setContactos([]);
      return () => { vigente = false; };
    }
    obtenerContactosPorUsuario(usuario.idUsuario)
      .then((respuestaContactos) => {
        if (!vigente) return;
        const lista = listaDe(respuestaContactos);
        setContactos(lista.map((contacto) => ({
          ...contacto,
          idContacto: String(contacto?.idContacto ?? contacto?.id_contacto ?? ""),
        })));
      })
      .catch(() => { if (vigente) setContactos([]); });
    return () => { vigente = false; };
  }, [usuario?.idUsuario]);

  useEffect(() => {
    let vigente = true;
    if (!usuario?.idUsuario) {
      setTarjetas([]);
      return () => {
        vigente = false;
      };
    }
    obtenerTarjetasPorUsuario(usuario.idUsuario)
      .then((data) => {
        if (vigente) setTarjetas(listaDe(data));
      })
      .catch(() => {
        if (vigente) setTarjetas([]);
      });
    return () => {
      vigente = false;
    };
  }, [usuario?.idUsuario]);

  useEffect(() => {
    let vigente = true;
    if (!usuario?.idUsuario) {
      setTerceros([]);
      return () => {
        vigente = false;
      };
    }
    listarTerceros()
      .then((data) => {
        if (vigente) setTerceros(listaDe(data));
      })
      .catch(() => {
        if (vigente) setTerceros([]);
      });
    return () => {
      vigente = false;
    };
  }, [usuario?.idUsuario]);

  useEffect(() => {
    let vigente = true;
    if (!usuario?.idUsuario || cargandoBolsillos) {
      setMovimientos([]);
      setCargandoMovimientos(Boolean(usuario?.idUsuario && cargandoBolsillos));
      return () => {
        vigente = false;
      };
    }
    setCargandoMovimientos(true);
    // «Gastos» incluye las transferencias (mismo criterio que el bolsillo Gastos):
    // se trae la lista completa y se filtra en cliente para no tocar otros consumidores del API.
    const filtroServidor = ["GASTO", "BOLSILLO"].includes(filtroMovimiento)
      ? "TODOS"
      : filtroMovimiento;
    listarMovimientos(null, filtroServidor)
      .then((data) => {
        if (vigente) {
          // "Por revisar" va a su propia bandeja; nunca se incluye en las pestañas normales
          const confirmados = listaDe(data).filter(
            (item) =>
              String(item?.estadoRevision ?? "").toUpperCase() !==
              "POR_REVISAR",
          );
          const gastosCompleto = (item) =>
            ["GASTO", "TRANSFERENCIA"].includes(
              String(item?.tipo ?? "").trim().toUpperCase(),
            );
          const perteneceABolsillo = (item) =>
            item?.idBolsillo != null ||
            item?.id_bolsillo != null ||
            String(item?.tipo ?? "").trim().toUpperCase() === "BOLSILLO";
          const porFechaDescendente = (a, b) =>
            String(b?.fecha ?? "").localeCompare(String(a?.fecha ?? "")) ||
            Number(b?.idMovimiento ?? b?.id ?? 0) - Number(a?.idMovimiento ?? a?.id ?? 0);
          setMovimientos(
            filtroMovimiento === "GASTO"
              ? confirmados.filter(gastosCompleto)
              : filtroMovimiento === "BOLSILLO"
                ? confirmados.filter(perteneceABolsillo).sort(porFechaDescendente)
                : confirmados,
          );
          setErrorMovimientos("");
        }
      })
      .catch((fallo) => {
        if (vigente) {
          setMovimientos([]);
          setErrorMovimientos(
            fallo?.message || "No se pudieron cargar los movimientos.",
          );
        }
      })
      .finally(() => {
        if (vigente) setCargandoMovimientos(false);
      });
    return () => {
      vigente = false;
    };
  }, [
    usuario?.idUsuario,
    cargandoBolsillos,
    filtroMovimiento,
    revisionMovimientos,
  ]);

  useEffect(() => {
    let vigente = true;
    if (!usuario?.idUsuario || bolsillos.length === 0) {
      setResumenesBolsillos({});
      setErrorResumenes("");
      setCargandoResumenes(false);
      return () => {
        vigente = false;
      };
    }
    setCargandoResumenes(true);
    obtenerResumenesBolsillos()
      .then((data) => {
        if (vigente) {
          setResumenesBolsillos(
            Object.fromEntries(
              listaDe(data).map((resumen) => [resumen.idBolsillo, resumen]),
            ),
          );
          setErrorResumenes("");
        }
      })
      .catch(() => {
        if (vigente) {
          setResumenesBolsillos({});
          setErrorResumenes(
            "No se pudieron cargar las métricas de este bolsillo.",
          );
        }
      })
      .finally(() => {
        if (vigente) setCargandoResumenes(false);
      });
    return () => {
      vigente = false;
    };
  }, [usuario?.idUsuario, bolsillos, revisionMovimientos]);

  useEffect(() => {
    let vigente = true;
    if (!usuario?.idUsuario) {
      setResumenMensual(null);
      setCargandoResumenMensual(false);
      return () => {
        vigente = false;
      };
    }
    setCargandoResumenMensual(true);
    obtenerResumenGlobal(claveMesActual)
      .then((data) => {
        if (vigente) setResumenMensual(data?.datos || data?.data || data);
      })
      .catch(() => {
        if (vigente) setResumenMensual(null);
      })
      .finally(() => {
        if (vigente) setCargandoResumenMensual(false);
      });
    return () => {
      vigente = false;
    };
  }, [usuario?.idUsuario, revisionMovimientos, claveMesActual]);

  useEffect(() => {
    if (respuesta?.tipo !== "exito") return undefined;
    const temporizador = window.setTimeout(() => setRespuesta(null), 4000);
    return () => window.clearTimeout(temporizador);
  }, [respuesta]);

  const abrirModalBolsillo = (modo, bolsillo, evento) => {
    if (evento?.currentTarget)
      disparadorBolsilloRef.current = evento.currentTarget;
    setErrorBolsillos("");
    setModalBolsillo({ abierto: true, modo, bolsillo });
  };
  const guardarBolsillo = async (datos) => {
    if (modalBolsillo.modo === "crear") {
      const creado = await crearBolsillo(datos);
      setBolsillos((actuales) => [creado?.data || creado, ...actuales]);
    } else {
      const actualizado = await actualizarBolsillo(
        modalBolsillo.bolsillo.idBolsillo,
        datos,
      );
      const bolsillo = actualizado?.data ||
        actualizado || { ...modalBolsillo.bolsillo, ...datos };
      setBolsillos((actuales) =>
        actuales.map((item) =>
          item.idBolsillo === bolsillo.idBolsillo
            ? { ...item, ...bolsillo }
            : item,
        ),
      );
    }
  };
  const borrarBolsillo = async (idBolsillo) => {
    await eliminarBolsillo(idBolsillo);
    setBolsillos((actuales) =>
      actuales.filter((item) => item.idBolsillo !== idBolsillo),
    );
  };
  const guardarMovimiento = async (movimiento) => {
    if (!usuario?.idUsuario) {
      navigate("/", { replace: true });
      return;
    }
    if (movimientoEditando)
      await actualizarMovimiento(
        movimientoEditando.idMovimiento ?? movimientoEditando.id,
        movimiento,
      );
    else await crearMovimiento(movimiento);
    setRespuesta({
      tipo: "exito",
      mensaje: movimientoEditando
        ? "Movimiento actualizado correctamente."
        : "Movimiento guardado correctamente.",
    });
    setRevisionMovimientos((revision) => revision + 1);
  };
  const recargarMovimientos = () =>
    setRevisionMovimientos((revision) => revision + 1);
  const editarMovimiento = (movimiento, evento) => {
    disparadorMovimientoRef.current = evento.currentTarget;
    setMovimientoEditando(movimiento);
    setCrearMovimientoAbierto(true);
  };
  const confirmarEliminarMovimiento = async (motivoAnulacion) => {
    if (!movimientoEliminando) return false;
    const motivo = String(motivoAnulacion || "").trim();
    if (!motivo) {
      setErrorEliminarMovimiento("Escribe el motivo de anulación.");
      return false;
    }
    setEliminandoMovimiento(true);
    setErrorEliminarMovimiento("");
    setRequierePermisoGmail(false);
    setRequiereReconexionGmail(false);
    try {
      const gmail = referenciaGmailMovimiento(movimientoEliminando);
      if (gmail) {
        // Primero la papelera: si falla, el movimiento pendiente sigue disponible para reintentar.
        await moverCorreoAPapelera(gmail.cuentaId, gmail.mensajeId);
      }
      await eliminarMovimiento(
        movimientoEliminando.idMovimiento ?? movimientoEliminando.id,
        motivo,
      );
      setRespuesta({
        tipo: "exito",
        mensaje: gmail
          ? "Correo movido a la papelera y movimiento anulado."
          : "Movimiento anulado y conservado en el historial.",
      });
      setMovimientoEliminando(null);
      setRevisionMovimientos((revision) => revision + 1);
      return true;
    } catch (fallo) {
      setRequierePermisoGmail(fallo?.requires_scope_authorization === true);
      setRequiereReconexionGmail(fallo?.requires_reconnect === true);
      setErrorEliminarMovimiento(
        fallo?.message || "No se pudo eliminar el movimiento.",
      );
      return false;
    } finally {
      setEliminandoMovimiento(false);
    }
  };

  const recuperarMovimiento = async (idMovimiento) => {
    try {
      const resultado = await recuperarMovimientoService(idMovimiento);
      setRespuesta({ tipo: "exito", mensaje: resultado?.mensaje || "Movimiento recuperado correctamente." });
      setRevisionMovimientos((revision) => revision + 1);
      return true;
    } catch (fallo) {
      setRespuesta({ tipo: "error", mensaje: fallo?.message || "No se pudo recuperar el movimiento." });
      return false;
    }
  };

  return {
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
    editarMovimiento,
    confirmarEliminarMovimiento,
    recuperarMovimiento,
    recargarMovimientos,
  };
}
