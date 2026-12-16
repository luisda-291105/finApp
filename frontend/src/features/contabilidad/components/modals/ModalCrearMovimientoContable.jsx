/**
 * @uso        Modal para registrar o editar un movimiento contable manualmente
 * @funciones  ModalCrearMovimientoContable({ abierto, modo, movimiento, bolsillos, tarjetas, terceros, triggerRef, alCerrar, alGuardar })
 * @datos      Fecha, valor sin signo, tipo (ingreso/gasto/ahorro), ámbito, descripción y campos opcionales
 * @eventos    Submit del formulario y cierre por Escape, botón, clic exterior o deslizar
 * @estados    valores, respuesta, ocupado, categoriaPersonalizada
 * @usadoPor   ContabilidadPage, TarjetasPage
 */
import { useEffect, useMemo, useRef, useState } from "react";
import FocusTrap from "focus-trap-react";
import { Check } from "lucide-react";
import {
  BotonCerrar,
  SelectorFecha,
  SelectorMedioPago,
} from "../../../../components/ui";
import RespuestaMovimiento from "../feedback/RespuestaMovimiento";
import { useCierreConEsc } from "../../../../hooks/useCierreConEsc";
import { useDeslizarParaCerrar } from "../../../../hooks/useDeslizarParaCerrar";
import { useRetornoDeFoco } from "../../../../hooks/useRetornoDeFoco";
import useCatalogoMediosPago from "../../hooks/useCatalogoMediosPago";
import { formatoMoneda } from "../../utils/contabilidadHelpers";

const TIPOS_MOVIMIENTO = [
  { valor: "ingreso", etiqueta: "Ingreso" },
  { valor: "gasto", etiqueta: "Gasto" },
  { valor: "ahorro", etiqueta: "Ahorro" },
];

const AMBITOS_MOVIMIENTO = [
  { valor: "personal", etiqueta: "Personal" },
  { valor: "negocio", etiqueta: "Negocio" },
];

const CATEGORIAS_MOVIMIENTO = [
  "Alimentación",
  "Comunicación",
  "Entretenimiento",
  "Servicios",
  "Transporte",
  "Salud",
  "Educación",
  "Hogar",
  "Nómina",
  "Ventas",
  "Impuestos",
  "Proveedores",
];

const CATEGORIA_PERSONALIZADA = "__PERSONALIZADA__";
const CLAVE_CATEGORIAS_PERSONALIZADAS = "finapp.contabilidad.categorias-personalizadas";

function leerCategoriasPersonalizadas() {
  try {
    const guardadas = JSON.parse(
      window.localStorage.getItem(CLAVE_CATEGORIAS_PERSONALIZADAS) || "[]",
    );
    return Array.isArray(guardadas)
      ? guardadas.filter((categoria) => typeof categoria === "string" && categoria.trim())
      : [];
  } catch {
    return [];
  }
}

function fechaLocal() {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
}

/** Mantiene solo dígitos positivos sin signo y agrupa miles con punto. */
function agruparEnteroSinSigno(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  if (!digitos) return "";
  const sinCeros = digitos.replace(/^0+(?=\d)/, "");
  return sinCeros.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Convierte texto agrupado (ej. «120.000») a entero positivo o null. */
function parsearEnteroSinSigno(valor) {
  const texto = String(valor ?? "").trim();
  if (!texto || /[+-]/.test(texto)) return null;
  const digitos = texto.replace(/\./g, "").replace(/\s/g, "");
  if (!/^\d+$/.test(digitos)) return null;
  const numero = Number(digitos);
  return Number.isSafeInteger(numero) ? numero : null;
}

function normalizarTipoInicial(tipo) {
  const limpio = String(tipo ?? "").trim().toLowerCase();
  if (["ingreso", "gasto", "ahorro"].includes(limpio)) {
    return limpio;
  }
  if (limpio === "transferencia") return "gasto";
  return "";
}

function normalizarAmbitoInicial(ambito) {
  const limpio = String(ambito ?? "").trim().toLowerCase();
  if (limpio === "personal" || limpio === "negocio") return limpio;
  return "";
}

function valoresIniciales() {
  return {
    fecha: fechaLocal(),
    valor: "",
    tipo: "",
    ambito: "",
    descripcion: "",
    medio_pago: "",
    id_bolsillo: "",
    categoria: "",
    referencia: "",
    tercero_id: "",
    tarifa_iva: "",
    retencion: "",
    adjunto: "",
    nota: "",
  };
}

function valoresDesdeMovimiento(movimiento) {
  const valorBase = movimiento?.valor ?? movimiento?.monto ?? "";
  const valorEntero =
    valorBase === "" || valorBase === null || valorBase === undefined
      ? ""
      : agruparEnteroSinSigno(Math.round(Math.abs(Number(valorBase) || 0)));
  const retencionBase = movimiento?.retencion;
  const retencionTexto =
    retencionBase === null || retencionBase === undefined || retencionBase === ""
      ? ""
      : agruparEnteroSinSigno(Math.round(Math.abs(Number(retencionBase) || 0)));

  return {
    fecha: movimiento?.fecha || fechaLocal(),
    valor: valorEntero,
    tipo: normalizarTipoInicial(movimiento?.tipo),
    ambito: normalizarAmbitoInicial(movimiento?.ambito),
    descripcion: movimiento?.descripcion ?? movimiento?.concepto ?? "",
    medio_pago: movimiento?.medio_pago ?? movimiento?.origenNombre ?? "",
    id_bolsillo: movimiento?.id_bolsillo ?? movimiento?.idBolsillo ?? "",
    categoria: movimiento?.categoria ?? "",
    referencia: movimiento?.referencia ?? "",
    tercero_id: movimiento?.tercero_id ?? "",
    tarifa_iva:
      movimiento?.tarifa_iva !== null && movimiento?.tarifa_iva !== undefined
        ? String(movimiento.tarifa_iva)
        : "",
    retencion: retencionTexto,
    adjunto: movimiento?.adjunto ?? "",
    nota: movimiento?.nota ?? "",
  };
}

const opcionesTrampa = (ref) => ({
  allowOutsideClick: true,
  escapeDeactivates: false,
  initialFocus: () => ref.current,
  returnFocusOnDeactivate: false,
});

/** Permite registrar manualmente movimientos contables con campos personales o de negocio. */
export default function ModalCrearMovimientoContable({
  abierto,
  modo = "crear",
  movimiento = null,
  valoresPredeterminados = null,
  bolsillos = [],
  resumenesBolsillos = {},
  balanceDisponible = null,
  tarjetas = [],
  terceros = [],
  contactos = [],
  alCrearTercero,
  triggerRef,
  alCerrar,
  alGuardar,
}) {
  const panelRef = useRef(null);
  const [valores, setValores] = useState(() => valoresIniciales());
  const [respuesta, setRespuesta] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [busquedaTercero, setBusquedaTercero] = useState("");
  const [listaTercerosAbierta, setListaTercerosAbierta] = useState(false);
  const [registroTerceroAbierto, setRegistroTerceroAbierto] = useState(false);
  const [guardandoTercero, setGuardandoTercero] = useState(false);
  const [errorTercero, setErrorTercero] = useState("");
  const [terceroNuevo, setTerceroNuevo] = useState({
    nombre: "",
    tipo_documento: "",
    numero_documento: "",
    digito_verificacion: "",
    tipo: "",
    correo: "",
    telefono: "",
    direccion: "",
  });
  const [categoriaPersonalizada, setCategoriaPersonalizada] = useState(false);
  const [busquedaBolsillo, setBusquedaBolsillo] = useState("");
  const [categoriasPersonalizadas, setCategoriasPersonalizadas] = useState(
    leerCategoriasPersonalizadas,
  );
  const { mediosPago, agregarMedioPago } = useCatalogoMediosPago();

  useEffect(() => {
    if (!abierto) return;
    const iniciales =
      modo === "editar" && movimiento
        ? valoresDesdeMovimiento(movimiento)
        : { ...valoresIniciales(), ...(valoresPredeterminados || {}) };
    setValores(iniciales);
    const categoriaActual = iniciales.categoria || "";
    setCategoriaPersonalizada(
      Boolean(categoriaActual) &&
        !CATEGORIAS_MOVIMIENTO.includes(categoriaActual) &&
        !categoriasPersonalizadas.includes(categoriaActual),
    );
    setRespuesta(null);
    setBusquedaBolsillo("");
    setOcupado(false);
    setBusquedaTercero("");
    setListaTercerosAbierta(false);
    setRegistroTerceroAbierto(false);
    setErrorTercero("");
  }, [abierto, modo, movimiento?.idMovimiento, movimiento?.id]);

  useCierreConEsc({
    activo: abierto,
    zIndex: 70,
    alCerrar: () => !ocupado && alCerrar(),
  });
  useDeslizarParaCerrar({
    activo: abierto,
    refPanel: panelRef,
    alCerrar: () => !ocupado && alCerrar(),
  });
  useRetornoDeFoco({ activo: abierto, triggerRef });

  const tercerosFuente = terceros.length ? terceros : contactos;
  const bolsillosCompatibles = useMemo(() => {
    const tipoCompatible = {
      ingreso: "COBRO",
      gasto: "DEUDA",
      ahorro: "AHORRO",
    }[valores.tipo];
    if (!tipoCompatible) return [];
    return bolsillos.filter((bolsillo) => {
      if (String(bolsillo?.tipo || "").toUpperCase() !== tipoCompatible) return false;
      const tipo = tipoCompatible;
      if (tipo === "AHORRO") {
        const meta = Number(bolsillo?.montoObjetivo ?? bolsillo?.meta) || 0;
        const resumen = resumenesBolsillos[bolsillo.idBolsillo] || {};
        const ahorrado = Number(resumen.ahorros) || 0;
        return !(meta > 0 && ahorrado >= meta);
      }
      const original = Number(bolsillo?.montoOriginal ?? bolsillo?.monto_original) || 0;
      const pendiente = Number(bolsillo?.saldoPendiente ?? bolsillo?.saldo_pendiente);
      return !(original > 0 && Number.isFinite(pendiente) && pendiente <= 0);
    });
  }, [bolsillos, valores.tipo, resumenesBolsillos]);
  const bolsillosFiltrados = useMemo(() => {
    const termino = busquedaBolsillo.trim().toLocaleLowerCase("es");
    return bolsillosCompatibles.filter((bolsillo) =>
      String(bolsillo?.nombre || "").toLocaleLowerCase("es").includes(termino),
    );
  }, [bolsillosCompatibles, busquedaBolsillo]);
  const tercerosOrdenados = useMemo(
    () =>
      [...tercerosFuente]
        .map((tercero) => ({
          id: String(
            tercero?.idTercero ??
              tercero?.id ??
              tercero?.idContacto ??
              tercero?.id_contacto ??
              "",
          ).trim(),
          nombre: String(tercero?.nombre || "").trim(),
          tipoDocumento: String(
            tercero?.tipoDocumento || tercero?.tipo_documento || "",
          ).trim(),
          numeroDocumento: String(
            tercero?.numeroDocumento || tercero?.numero_documento || "",
          ).trim(),
          digitoVerificacion: String(
            tercero?.digitoVerificacion ?? tercero?.digito_verificacion ?? "",
          ).trim(),
          correo: String(tercero?.correo || "").trim(),
          telefono: String(tercero?.telefono || "").trim(),
          direccion: String(tercero?.direccion || "").trim(),
        }))
        .filter((tercero) => tercero.id && tercero.nombre)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    [tercerosFuente],
  );
  const busquedaTerceroNormalizada = busquedaTercero.trim().toLocaleLowerCase("es");
  const tercerosFiltrados = tercerosOrdenados.filter((tercero) =>
    [
      tercero.nombre,
      tercero.numeroDocumento,
      tercero.correo,
      tercero.direccion,
      tercero.telefono,
    ]
      .join(" ")
      .toLocaleLowerCase("es")
      .includes(busquedaTerceroNormalizada),
  );
  const terceroSeleccionado = tercerosOrdenados.find(
    (tercero) => tercero.id === String(valores.tercero_id),
  );

  if (!abierto) return null;

  const cambiar = (campo, valor) => {
    setValores((actuales) => ({ ...actuales, [campo]: valor }));
    setRespuesta(null);
  };

  const cerrar = () => {
    if (!ocupado) alCerrar();
  };

  const seleccionarTercero = (tercero) => {
    cambiar("tercero_id", tercero ? tercero.id : "");
    setBusquedaTercero(
      tercero
        ? [tercero.nombre, tercero.numeroDocumento].filter(Boolean).join(" · ")
        : "",
    );
    setListaTercerosAbierta(false);
    setRegistroTerceroAbierto(false);
    setErrorTercero("");
  };

  const abrirRegistroTercero = () => {
    const consulta = busquedaTercero.trim();
    const esDocumento = /^\d[\d.\-\s]*$/.test(consulta);
    const documentoEscrito = esDocumento
      ? consulta.replace(/[.\-\s]/g, "")
      : "";
    cambiar("tercero_id", "");
    setTerceroNuevo({
      nombre: !esDocumento && !consulta.includes("@") ? consulta : "",
      tipo_documento: "",
      numero_documento: documentoEscrito,
      digito_verificacion: "",
      tipo: "",
      correo: consulta.includes("@") ? consulta : "",
      telefono: "",
      direccion: "",
    });
    setListaTercerosAbierta(false);
    setRegistroTerceroAbierto(true);
    setErrorTercero("");
  };

  const cambiarDatoTercero = (campo, valor) => {
    setTerceroNuevo((actual) => ({ ...actual, [campo]: valor }));
    setErrorTercero("");
  };

  const guardarTerceroNuevo = async () => {
    const datos = {
      ...terceroNuevo,
      nombre: terceroNuevo.nombre.trim(),
      numero_documento: terceroNuevo.numero_documento
        .replace(/[.\-\s]/g, "")
        .toUpperCase(),
      digito_verificacion:
        terceroNuevo.tipo_documento === "nit" && terceroNuevo.digito_verificacion !== ""
          ? Number(terceroNuevo.digito_verificacion)
          : null,
      correo: terceroNuevo.correo.trim() || null,
      telefono: terceroNuevo.telefono.trim() || null,
      direccion: terceroNuevo.direccion.trim() || null,
      regimen: null,
    };
    if (!datos.nombre || !datos.tipo_documento || !datos.numero_documento || !datos.tipo) {
      setErrorTercero("Completa nombre, tipo de documento, documento y tipo de tercero.");
      return;
    }
    if (!alCrearTercero) {
      setErrorTercero("No está disponible el registro de terceros en esta pantalla.");
      return;
    }
    setGuardandoTercero(true);
    setErrorTercero("");
    try {
      const creado = await alCrearTercero(datos);
      const id = String(creado?.idTercero ?? creado?.id ?? "");
      if (!id) throw new Error("No se recibió el identificador del tercero.");
      const tercero = {
        ...creado,
        idTercero: id,
        id,
        nombre: creado.nombre || datos.nombre,
        numero_documento: creado.numero_documento || datos.numero_documento,
        numeroDocumento: creado.numeroDocumento || datos.numero_documento,
        tipo_documento: creado.tipo_documento || datos.tipo_documento,
        tipoDocumento: creado.tipoDocumento || datos.tipo_documento,
        digito_verificacion: creado.digito_verificacion ?? datos.digito_verificacion,
        digitoVerificacion: creado.digitoVerificacion ?? datos.digito_verificacion,
        correo: creado.correo ?? datos.correo,
        telefono: creado.telefono ?? datos.telefono,
        direccion: creado.direccion ?? datos.direccion,
      };
      seleccionarTercero({
        ...tercero,
        numeroDocumento: String(tercero.numeroDocumento || ""),
      });
      setTerceroNuevo({
        nombre: "",
        tipo_documento: "",
        numero_documento: "",
        digito_verificacion: "",
        tipo: "",
        correo: "",
        telefono: "",
        direccion: "",
      });
    } catch (fallo) {
      setErrorTercero(fallo?.message || "No se pudo registrar el tercero.");
    } finally {
      setGuardandoTercero(false);
    }
  };

  const enviar = async (evento) => {
    evento.preventDefault();
    const fecha = String(valores.fecha ?? "").trim();
    const valor = parsearEnteroSinSigno(valores.valor);
    const descripcion = String(valores.descripcion ?? "").trim();
    const tipo = normalizarTipoInicial(valores.tipo);
    const ambito = normalizarAmbitoInicial(valores.ambito);

    if (!fecha) {
      setRespuesta({
        tipo: "error",
        campo: "fecha",
        mensaje: "Selecciona la fecha del movimiento.",
      });
      document.getElementById("nuevo-movimiento-fecha")?.focus();
      return;
    }

    if (valor === null || valor <= 0) {
      setRespuesta({
        tipo: "error",
        campo: "valor",
        mensaje: "Escribe el valor como una cantidad positiva sin signo.",
      });
      document.getElementById("nuevo-movimiento-valor")?.focus();
      return;
    }

    if (!["ingreso", "gasto", "ahorro"].includes(tipo)) {
      setRespuesta({
        tipo: "error",
        campo: "tipo",
        mensaje: "Selecciona ingreso, gasto o ahorro.",
      });
      document.getElementById("nuevo-movimiento-tipo-ingreso")?.focus();
      return;
    }

    if (tipo === "ahorro" && !valores.id_bolsillo) {
      setRespuesta({
        tipo: "error",
        campo: "id_bolsillo",
        mensaje: "Selecciona un bolsillo AHORRO para registrar el aporte.",
      });
      document.getElementById("nuevo-movimiento-bolsillo")?.focus();
      return;
    }

    if (
      tipo === "ahorro" &&
      balanceDisponible != null &&
      Number.isFinite(Number(balanceDisponible)) &&
      valor > Math.max(0, Number(balanceDisponible))
    ) {
      setRespuesta({
        tipo: "error",
        campo: "valor",
        mensaje: `El ahorro no puede superar el balance disponible de ${formatoMoneda.format(Math.max(0, Number(balanceDisponible)))}.`,
      });
      document.getElementById("nuevo-movimiento-valor")?.focus();
      return;
    }

    if (!["personal", "negocio"].includes(ambito)) {
      setRespuesta({
        tipo: "error",
        campo: "ambito",
        mensaje: "Selecciona el ámbito del movimiento (personal o negocio).",
      });
      document.getElementById("nuevo-movimiento-ambito-personal")?.focus();
      return;
    }

    if (!descripcion) {
      setRespuesta({
        tipo: "error",
        campo: "descripcion",
        mensaje: "Escribe una descripción corta para el movimiento.",
      });
      document.getElementById("nuevo-movimiento-descripcion")?.focus();
      return;
    }

    let tarifaIvaNumero = null;
    const tarifaTexto = String(valores.tarifa_iva ?? "").trim().replace(",", ".");
    if (tarifaTexto !== "") {
      const parsed = Number(tarifaTexto);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
        setRespuesta({
          tipo: "error",
          campo: "tarifa_iva",
          mensaje: "La tarifa de IVA debe estar entre 0% y 100%.",
        });
        document.getElementById("nuevo-movimiento-tarifa-iva")?.focus();
        return;
      }
      tarifaIvaNumero = Math.round(parsed * 100) / 100;
    }

    let retencionNumero = null;
    if (String(valores.retencion ?? "").trim() !== "") {
      const parsedRetencion = parsearEnteroSinSigno(valores.retencion);
      if (parsedRetencion === null || parsedRetencion < 0) {
        setRespuesta({
          tipo: "error",
          campo: "retencion",
          mensaje: "La retención debe ser una cantidad positiva sin signo.",
        });
        document.getElementById("nuevo-movimiento-retencion")?.focus();
        return;
      }
      retencionNumero = parsedRetencion;
    }

    const adjunto = String(valores.adjunto ?? "").trim();
    if (adjunto && (adjunto.includes("://") || /^(javascript|data):/i.test(adjunto))) {
      try {
        const url = new URL(adjunto);
        if (!["http:", "https:"].includes(url.protocol)) {
          throw new Error("Protocolo no permitido");
        }
      } catch {
        setRespuesta({
          tipo: "error",
          campo: "adjunto",
          mensaje: "Si ingresas un enlace en adjunto, usa una URL HTTP o HTTPS válida.",
        });
        document.getElementById("nuevo-movimiento-adjunto")?.focus();
        return;
      }
    }

    const categoria = String(valores.categoria ?? "").trim();
    setOcupado(true);
    setRespuesta(null);
    try {
      await alGuardar?.({
        fecha,
        valor,
        tipo,
        ambito,
        descripcion,
        medio_pago: String(valores.medio_pago ?? "").trim() || null,
        ...(valores.id_bolsillo ? { id_bolsillo: Number(valores.id_bolsillo) } : {}),
        categoria: categoria || null,
        referencia: String(valores.referencia ?? "").trim() || null,
        tercero_id: String(valores.tercero_id ?? "").trim() || null,
        tarifa_iva: tarifaIvaNumero,
        retencion: retencionNumero,
        adjunto: adjunto || null,
        nota: String(valores.nota ?? "").trim() || null,
      });
      if (
        categoria &&
        categoriaPersonalizada &&
        !CATEGORIAS_MOVIMIENTO.includes(categoria)
      ) {
        const actualizadas = [...new Set([...categoriasPersonalizadas, categoria])];
        setCategoriasPersonalizadas(actualizadas);
        try {
          window.localStorage.setItem(
            CLAVE_CATEGORIAS_PERSONALIZADAS,
            JSON.stringify(actualizadas),
          );
        } catch {
          // La memoria de categorías personalizadas es opcional.
        }
      }
      alCerrar();
    } catch (fallo) {
      setRespuesta({
        tipo: "error",
        mensaje: fallo?.message || "No se pudo guardar el movimiento.",
      });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div
      className="modal-overlay-dashboard z-[100] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4"
      onClick={(evento) => evento.target === evento.currentTarget && cerrar()}
    >
      <FocusTrap focusTrapOptions={opcionesTrampa(panelRef)}>
        <section
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="crear-movimiento-titulo"
          tabIndex={-1}
          className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] max-h-[85dvh] w-full max-w-2xl overflow-y-auto rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-6 text-bg-dark shadow-xl outline-none sm:mb-0 sm:max-h-[90vh] sm:rounded-3xl"
        >
          <header className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-emerald-primary">
                Registro contable
              </p>
              <h2
                id="crear-movimiento-titulo"
                className="mt-1 font-display text-2xl font-semibold"
              >
                {modo === "editar" ? "Editar movimiento" : "Nuevo movimiento"}
              </h2>
              <p className="mt-1 text-sm text-slate-text">
                Registra ingresos o gastos y asocia un COBRO o una DEUDA cuando corresponda.
              </p>
            </div>
            <BotonCerrar
              ariaLabel="Cerrar nuevo movimiento"
              alCerrar={cerrar}
              className="text-bg-dark hover:bg-emerald-primary/10 focus-visible:ring-emerald-primary"
            />
          </header>

          <form onSubmit={enviar} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  className="block text-sm font-medium"
                  htmlFor="nuevo-movimiento-fecha"
                >
                  Fecha
                </label>
                <SelectorFecha
                  id="nuevo-movimiento-fecha"
                  value={valores.fecha}
                  onChange={(valor) => cambiar("fecha", valor)}
                />
              </div>

              <label
                className="block text-sm font-medium"
                htmlFor="nuevo-movimiento-valor"
              >
                Valor (COP)
                <input
                  id="nuevo-movimiento-valor"
                  required
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej. 150.000"
                  value={valores.valor}
                  onChange={(evento) =>
                    cambiar("valor", agruparEnteroSinSigno(evento.target.value))
                  }
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 tabular-nums placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                />
                {valores.tipo === "ahorro" && balanceDisponible != null && Number.isFinite(Number(balanceDisponible)) && (
                  <span className="mt-1 block text-xs text-slate-text">
                    Balance libre: {formatoMoneda.format(Math.max(0, Number(balanceDisponible)))}
                  </span>
                )}
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <fieldset>
                <legend className="mb-1.5 block text-sm font-medium">Tipo</legend>
                <div
                  role="radiogroup"
                  aria-label="Tipo de movimiento"
                  className="grid grid-cols-3 gap-1.5 rounded-xl border border-border-line bg-white p-1"
                >
                  {TIPOS_MOVIMIENTO.map((opcion) => {
                    const activo = valores.tipo === opcion.valor;
                    return (
                      <button
                        key={opcion.valor}
                        id={`nuevo-movimiento-tipo-${opcion.valor}`}
                        type="button"
                        role="radio"
                        aria-checked={activo}
                        data-selected={activo ? "true" : "false"}
                        onClick={() => {
                          cambiar("tipo", opcion.valor);
                          setBusquedaBolsillo("");
                          const bolsilloActual = bolsillos.find(
                            (item) => String(item.idBolsillo) === String(valores.id_bolsillo),
                          );
                          const tipoEsperado = {
                            ingreso: "COBRO",
                            gasto: "DEUDA",
                            ahorro: "AHORRO",
                          }[opcion.valor];
                          if (bolsilloActual && String(bolsilloActual.tipo).toUpperCase() !== tipoEsperado) {
                            cambiar("id_bolsillo", "");
                          }
                        }}
                        className={`chip-accion inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary ${
                          activo
                            ? "border-emerald-primary bg-emerald-primary text-white shadow-sm"
                            : "border-transparent bg-transparent text-slate-text hover:bg-emerald-primary/10 hover:text-bg-dark"
                        }`}
                      >
                        {activo && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        <span>{opcion.etiqueta}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-1.5 block text-sm font-medium">Ámbito</legend>
                <div
                  role="radiogroup"
                  aria-label="Ámbito del movimiento"
                  className="grid grid-cols-2 gap-1.5 rounded-xl border border-border-line bg-white p-1"
                >
                  {AMBITOS_MOVIMIENTO.map((opcion) => {
                    const activo = valores.ambito === opcion.valor;
                    return (
                      <button
                        key={opcion.valor}
                        id={`nuevo-movimiento-ambito-${opcion.valor}`}
                        type="button"
                        role="radio"
                        aria-checked={activo}
                        data-selected={activo ? "true" : "false"}
                        onClick={() => cambiar("ambito", opcion.valor)}
                        className={`chip-accion inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary ${
                          activo
                            ? "border-emerald-primary bg-emerald-primary text-white shadow-sm"
                            : "border-transparent bg-transparent text-slate-text hover:bg-emerald-primary/10 hover:text-bg-dark"
                        }`}
                      >
                        {activo && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        <span>{opcion.etiqueta}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            {valores.tipo && (bolsillosCompatibles.length > 0 || valores.tipo === "ahorro") && (
              <label className="block text-sm font-medium" htmlFor="nuevo-movimiento-bolsillo">
                {valores.tipo === "ahorro" ? "Bolsillo AHORRO" : "Bolsillo asociado (opcional)"}
                <input
                  id="nuevo-movimiento-bolsillo"
                  type="search"
                  role="combobox"
                  aria-label="Bolsillo asociado"
                  aria-autocomplete="list"
                  aria-controls="nuevo-movimiento-bolsillo-opciones"
                  autoComplete="off"
                  placeholder={{
                    ingreso: "Busca un bolsillo COBRO",
                    gasto: "Busca un bolsillo DEUDA",
                    ahorro: "Busca un bolsillo AHORRO",
                  }[valores.tipo]}
                  value={busquedaBolsillo || bolsillos.find((item) => String(item.idBolsillo) === String(valores.id_bolsillo))?.nombre || ""}
                  onChange={(evento) => {
                    setBusquedaBolsillo(evento.target.value);
                    cambiar("id_bolsillo", "");
                  }}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                />
                <select
                  id="nuevo-movimiento-bolsillo-opciones"
                  aria-label="Resultados de bolsillos"
                  size={Math.min(Math.max(bolsillosFiltrados.length, 1), 10)}
                  value={valores.id_bolsillo}
                  onChange={(evento) => {
                    cambiar("id_bolsillo", evento.target.value);
                    setBusquedaBolsillo("");
                  }}
                  className="mt-2 w-full rounded-xl border border-border-line bg-white px-3 py-2 text-sm"
                >
                  <option value="" disabled>{bolsillosFiltrados.length ? "Selecciona un bolsillo" : "No hay bolsillos AHORRO disponibles"}</option>
                  {bolsillosFiltrados.map((bolsillo) => (
                    <option key={bolsillo.idBolsillo} value={bolsillo.idBolsillo}>{bolsillo.nombre}</option>
                  ))}
                </select>
              </label>
            )}

            <label
              className="block text-sm font-medium"
              htmlFor="nuevo-movimiento-descripcion"
            >
              Descripción
              <input
                id="nuevo-movimiento-descripcion"
                required
                maxLength={255}
                placeholder="Concepto corto (ej. Compra de insumos)"
                value={valores.descripcion}
                onChange={(evento) => cambiar("descripcion", evento.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  className="block text-sm font-medium"
                  htmlFor="nuevo-movimiento-medio-pago"
                >
                  Medio de pago{" "}
                  <span className="font-normal text-slate-text">(opcional)</span>
                </label>
                <SelectorMedioPago
                  id="nuevo-movimiento-medio-pago"
                  value={valores.medio_pago}
                  onChange={(valor) => cambiar("medio_pago", valor)}
                  opciones={mediosPago}
                  alCrear={agregarMedioPago}
                />
              </div>

              <div>
                <label
                  className="block text-sm font-medium"
                  htmlFor="nuevo-movimiento-categoria"
                >
                  Categoría{" "}
                  <span className="font-normal text-slate-text">(opcional)</span>
                </label>
                <select
                  id="nuevo-movimiento-categoria"
                  value={
                    categoriaPersonalizada
                      ? CATEGORIA_PERSONALIZADA
                      : valores.categoria
                  }
                  onChange={(evento) => {
                    const seleccion = evento.target.value;
                    const personalizada = seleccion === CATEGORIA_PERSONALIZADA;
                    setCategoriaPersonalizada(personalizada);
                    cambiar("categoria", personalizada ? "" : seleccion);
                  }}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                >
                  <option value="">Sin categoría</option>
                  {CATEGORIAS_MOVIMIENTO.map((categoria) => (
                    <option key={categoria} value={categoria}>
                      {categoria}
                    </option>
                  ))}
                  {categoriasPersonalizadas.map((categoria) => (
                    <option key={categoria} value={categoria}>
                      {categoria}
                    </option>
                  ))}
                  <option value={CATEGORIA_PERSONALIZADA}>Otra (escribir)</option>
                </select>
                {categoriaPersonalizada && (
                  <input
                    id="nuevo-movimiento-categoria-personalizada"
                    maxLength={100}
                    placeholder="Escribe la categoría"
                    value={valores.categoria}
                    onChange={(evento) => cambiar("categoria", evento.target.value)}
                    className="mt-2 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                  />
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label
                className="block text-sm font-medium"
                htmlFor="nuevo-movimiento-referencia"
              >
                Referencia{" "}
                <span className="font-normal text-slate-text">(opcional)</span>
                <input
                  id="nuevo-movimiento-referencia"
                  maxLength={150}
                  placeholder="Número de factura o CUFE"
                  value={valores.referencia}
                  onChange={(evento) => cambiar("referencia", evento.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                />
              </label>

              <div className="space-y-3 sm:col-span-2">
                <label
                  className="block text-sm font-medium"
                  htmlFor="nuevo-movimiento-tercero-busqueda"
                >
                  Tercero <span className="font-normal text-slate-text">(opcional)</span>
                  <input
                    id="nuevo-movimiento-tercero-busqueda"
                    type="search"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={listaTercerosAbierta}
                    aria-controls="nuevo-movimiento-tercero-opciones"
                    autoComplete="off"
                    placeholder="Busca por nombre, documento, correo, dirección o teléfono"
                    value={busquedaTercero}
                    onFocus={() => setListaTercerosAbierta(true)}
                    onChange={(evento) => {
                      setBusquedaTercero(evento.target.value);
                      cambiar("tercero_id", "");
                      setListaTercerosAbierta(true);
                      setRegistroTerceroAbierto(false);
                    }}
                    onKeyDown={(evento) => {
                      if (evento.key === "Escape" && listaTercerosAbierta) {
                        evento.preventDefault();
                        evento.stopPropagation();
                        setListaTercerosAbierta(false);
                      } else if (evento.key === "ArrowDown" && listaTercerosAbierta) {
                        evento.preventDefault();
                        document
                          .getElementById("nuevo-movimiento-tercero-primero")
                          ?.focus();
                      } else if (evento.key === "Enter" && listaTercerosAbierta) {
                        evento.preventDefault();
                        if (tercerosFiltrados.length === 1) {
                          seleccionarTercero(tercerosFiltrados[0]);
                        } else if (tercerosFiltrados.length === 0 && alCrearTercero) {
                          abrirRegistroTercero();
                        }
                      }
                    }}
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                  />
                </label>
                {listaTercerosAbierta && !registroTerceroAbierto && (
                  <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-border-line bg-white p-2 shadow-lg">
                    <div
                      id="nuevo-movimiento-tercero-opciones"
                      role="listbox"
                      aria-label="Terceros coincidentes"
                    >
                      {tercerosFiltrados.map((tercero, indice) => (
                        <button
                          key={tercero.id}
                          id={indice === 0 ? "nuevo-movimiento-tercero-primero" : undefined}
                          type="button"
                          role="option"
                          aria-selected={tercero.id === terceroSeleccionado?.id}
                          onMouseDown={(evento) => evento.preventDefault()}
                          onClick={() => seleccionarTercero(tercero)}
                          className="w-full rounded-lg px-3 py-2 text-left hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                        >
                          <span className="block font-semibold">{tercero.nombre}</span>
                          <span className="block text-xs text-slate-text">
                            {[tercero.numeroDocumento, tercero.correo, tercero.telefono]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </button>
                      ))}
                    </div>
                    {tercerosFiltrados.length === 0 && (
                      <p className="px-3 py-2 text-sm text-slate-text">
                        No se encontraron terceros con esos datos.
                      </p>
                    )}
                    {alCrearTercero && (
                      <button
                        id={tercerosFiltrados.length === 0 ? "nuevo-movimiento-tercero-primero" : undefined}
                        type="button"
                        role="option"
                        aria-selected="false"
                        onMouseDown={(evento) => evento.preventDefault()}
                        onClick={abrirRegistroTercero}
                        className="w-full border-t border-border-line px-3 py-2 text-left font-semibold text-emerald-900 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                      >
                        Otro y registrar
                      </button>
                    )}
                  </div>
                )}

                {terceroSeleccionado && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      ["Nombre", terceroSeleccionado.nombre],
                      [
                        "Número de documento",
                        `${terceroSeleccionado.numeroDocumento}${
                          terceroSeleccionado.digitoVerificacion
                            ? `-${terceroSeleccionado.digitoVerificacion}`
                            : ""
                        }`,
                      ],
                      ["Correo", terceroSeleccionado.correo],
                      ["Dirección", terceroSeleccionado.direccion],
                      ["Teléfono", terceroSeleccionado.telefono],
                    ].map(([etiqueta, dato]) => (
                      <label key={etiqueta} className="block text-sm font-medium">
                        {etiqueta}
                        <input
                          value={dato || ""}
                          readOnly
                          aria-label={`${etiqueta} del tercero seleccionado`}
                          className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-slate-50 px-3 text-slate-text"
                        />
                      </label>
                    ))}
                  </div>
                )}

                {registroTerceroAbierto && (
                  <section
                    aria-labelledby="nuevo-movimiento-registrar-tercero-titulo"
                    className="space-y-4 rounded-2xl border border-border-line bg-white/70 p-4"
                  >
                    <div>
                      <h3
                        id="nuevo-movimiento-registrar-tercero-titulo"
                        className="font-display text-lg font-semibold"
                      >
                        Registrar tercero
                      </h3>
                      <p className="text-sm text-slate-text">
                        Sus datos quedarán disponibles para próximos movimientos.
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm font-medium">
                        Nombre o razón social
                        <input
                          autoFocus
                          maxLength={255}
                          value={terceroNuevo.nombre}
                          onChange={(evento) => cambiarDatoTercero("nombre", evento.target.value)}
                          className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                        />
                      </label>
                      <label className="block text-sm font-medium">
                        Tipo de documento
                        <select
                          value={terceroNuevo.tipo_documento}
                          onChange={(evento) => {
                            cambiarDatoTercero("tipo_documento", evento.target.value);
                            if (evento.target.value !== "nit") {
                              cambiarDatoTercero("digito_verificacion", "");
                            }
                          }}
                          className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                        >
                          <option value="">Selecciona el tipo</option>
                          <option value="nit">NIT</option>
                          <option value="cedula">Cédula</option>
                          <option value="pasaporte">Pasaporte</option>
                          <option value="otro">Otro</option>
                        </select>
                      </label>
                      <label className="block text-sm font-medium">
                        Número de documento
                        <input
                          maxLength={30}
                          autoComplete="off"
                          value={terceroNuevo.numero_documento}
                          onChange={(evento) => cambiarDatoTercero("numero_documento", evento.target.value)}
                          className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                        />
                      </label>
                      {terceroNuevo.tipo_documento === "nit" && (
                        <label className="block text-sm font-medium">
                          Dígito de verificación
                          <input
                            type="number"
                            min="0"
                            max="9"
                            value={terceroNuevo.digito_verificacion}
                            step="1"
                            onChange={(evento) => cambiarDatoTercero("digito_verificacion", evento.target.value)}
                            className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                          />
                        </label>
                      )}
                      <label className="block text-sm font-medium">
                        Tipo de tercero
                        <select
                          value={terceroNuevo.tipo}
                          onChange={(evento) => cambiarDatoTercero("tipo", evento.target.value)}
                          className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                        >
                          <option value="">Selecciona el tipo</option>
                          <option value="cliente">Cliente</option>
                          <option value="proveedor">Proveedor</option>
                          <option value="ambos">Cliente y proveedor</option>
                        </select>
                      </label>
                      <label className="block text-sm font-medium">
                        Correo
                        <input
                          type="email"
                          maxLength={254}
                          value={terceroNuevo.correo}
                          onChange={(evento) => cambiarDatoTercero("correo", evento.target.value)}
                          className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                        />
                      </label>
                      <label className="block text-sm font-medium">
                        Teléfono
                        <input
                          maxLength={30}
                          value={terceroNuevo.telefono}
                          onChange={(evento) => cambiarDatoTercero("telefono", evento.target.value)}
                          className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                        />
                      </label>
                      <label className="block text-sm font-medium sm:col-span-2">
                        Dirección
                        <input
                          maxLength={255}
                          value={terceroNuevo.direccion}
                          onChange={(evento) => cambiarDatoTercero("direccion", evento.target.value)}
                          className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                        />
                      </label>
                    </div>
                    {errorTercero && (
                      <p role="alert" className="text-sm font-medium text-red-700">
                        {errorTercero}
                      </p>
                    )}
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={guardandoTercero}
                        onClick={() => {
                          setRegistroTerceroAbierto(false);
                          setErrorTercero("");
                        }}
                        className="min-h-10 rounded-xl border border-border-line px-4 font-semibold hover:bg-slate-50 disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={guardandoTercero}
                        onClick={guardarTerceroNuevo}
                        className="min-h-10 rounded-xl bg-emerald-primary px-4 font-semibold text-white hover:bg-emerald-hover disabled:opacity-50"
                      >
                        {guardandoTercero ? "Registrando…" : "Registrar tercero"}
                      </button>
                    </div>
                  </section>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label
                className="block text-sm font-medium"
                htmlFor="nuevo-movimiento-tarifa-iva"
              >
                Tarifa IVA (%){" "}
                <span className="font-normal text-slate-text">(opcional)</span>
                <input
                  id="nuevo-movimiento-tarifa-iva"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  placeholder="Solo si aplica (ej. 19)"
                  value={valores.tarifa_iva}
                  onChange={(evento) => cambiar("tarifa_iva", evento.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 tabular-nums placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                />
              </label>

              <label
                className="block text-sm font-medium"
                htmlFor="nuevo-movimiento-retencion"
              >
                Retención (COP){" "}
                <span className="font-normal text-slate-text">(opcional)</span>
                <input
                  id="nuevo-movimiento-retencion"
                  type="text"
                  inputMode="numeric"
                  placeholder="Solo si aplica (ej. 15.000)"
                  value={valores.retencion}
                  onChange={(evento) =>
                    cambiar("retencion", agruparEnteroSinSigno(evento.target.value))
                  }
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 tabular-nums placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                />
              </label>
            </div>

            <label
              className="block text-sm font-medium"
              htmlFor="nuevo-movimiento-adjunto"
            >
              Adjunto{" "}
              <span className="font-normal text-slate-text">(opcional)</span>
              <input
                id="nuevo-movimiento-adjunto"
                maxLength={2048}
                placeholder="URL o referencia del comprobante"
                value={valores.adjunto}
                onChange={(evento) => cambiar("adjunto", evento.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
              />
            </label>

            <label
              className="block text-sm font-medium"
              htmlFor="nuevo-movimiento-nota"
            >
              Nota{" "}
              <span className="font-normal text-slate-text">(opcional)</span>
              <textarea
                id="nuevo-movimiento-nota"
                rows={2}
                maxLength={5000}
                placeholder="Observaciones adicionales"
                value={valores.nota}
                onChange={(evento) => cambiar("nota", evento.target.value)}
                className="mt-1 w-full resize-y rounded-xl border border-border-line bg-white px-3 py-2 placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
              />
            </label>

            <RespuestaMovimiento respuesta={respuesta} />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={ocupado}
                onClick={cerrar}
                className="min-h-11 rounded-xl border border-border-line px-4 text-sm font-medium hover:bg-white disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={ocupado}
                className="min-h-11 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-bg-cream hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"
              >
                {ocupado
                  ? "Guardando…"
                  : modo === "editar"
                    ? "Guardar cambios"
                    : "Guardar movimiento"}
              </button>
            </div>
          </form>
        </section>
      </FocusTrap>
    </div>
  );
}
