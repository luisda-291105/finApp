import { useEffect, useMemo, useState } from "react";
import ModalDetalleRegistro from "../../../../components/domain/modales/ModalDetalleRegistro";
import {
  agruparEntradaPesos,
  desagruparPesos,
  formatearPesos,
  parsearPesos,
} from "../../../../utils/formatoPesos";
import { AlertaGlobal } from "../../../../features/error";
import { obtenerOrigenes } from "../../utils/contabilidadHelpers";

const TIPOS_BOLSILLO = ["AHORRO", "COBRO", "DEUDA"];

function SelectorRelacionBolsillo({
  etiqueta,
  valor,
  opciones,
  busqueda,
  alBuscar,
  alSeleccionar,
  etiquetaVacio,
  accionCrear,
  placeholder,
}) {
  const [abierto, setAbierto] = useState(false);
  const nombreAccesible = etiqueta.replace(" (opcional)", "").toLowerCase();
  const seleccionado = opciones.find((opcion) => String(opcion.id) === String(valor));
  const opcionesVisibles = opciones.filter((opcion) => !busqueda || opcion.coincide);
  return (
    <div className="relative block text-sm font-medium text-bg-dark">
      <label htmlFor={`buscar-${etiqueta.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>{etiqueta}</label>
      <input
        id={`buscar-${etiqueta.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
        type="search"
        role="combobox"
        aria-label={`Buscar ${nombreAccesible}`}
        aria-expanded={abierto}
        aria-controls={`opciones-${etiqueta.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
        aria-autocomplete="list"
        value={abierto ? busqueda : (busqueda || seleccionado?.nombre || "")}
        onFocus={() => { setAbierto(true); if (seleccionado && !busqueda) alBuscar(""); }}
        onChange={(evento) => { setAbierto(true); alSeleccionar(""); alBuscar(evento.target.value); }}
        onKeyDown={(evento) => { if (evento.key === "Escape") setAbierto(false); }}
        placeholder={placeholder}
        className="mt-1.5 min-h-11 w-full rounded-xl border border-border-line bg-bg-cream px-3.5 text-sm outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20"
      />
      {abierto && (
        <div id={`opciones-${etiqueta.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} role="listbox" aria-label={etiqueta} className="absolute left-0 right-0 top-full z-30 mt-1 max-h-52 overflow-y-auto rounded-xl border border-border-line bg-white p-1.5 text-bg-dark shadow-xl">
          <button type="button" role="option" aria-selected={!valor} onClick={() => { alSeleccionar(""); alBuscar(""); setAbierto(false); }} className="min-h-10 w-full rounded-lg px-3 text-left text-sm hover:bg-bg-cream">{etiquetaVacio}</button>
          {opcionesVisibles.map((opcion) => (
            <button key={opcion.id} type="button" role="option" aria-selected={String(opcion.id) === String(valor)} onClick={() => { alSeleccionar(String(opcion.id)); alBuscar(""); setAbierto(false); }} className="min-h-10 w-full rounded-lg px-3 text-left text-sm hover:bg-bg-cream">
              {opcion.nombre}
            </button>
          ))}
          {opcionesVisibles.length === 0 && !accionCrear && <p className="px-3 py-2 text-sm text-slate-text">No hay coincidencias.</p>}
          {accionCrear}
        </div>
      )}
    </div>
  );
}

function fechaLocalHoy() {
  const hoy = new Date();
  return [
    hoy.getFullYear(),
    String(hoy.getMonth() + 1).padStart(2, "0"),
    String(hoy.getDate()).padStart(2, "0"),
  ].join("-");
}

export default function ModalBolsillo({
  abierto,
  modo = "crear",
  bolsillo = null,
  bolsillos = [],
  contactos = [],
  terceros = [],
  alCrearContacto,
  alCrearTercero,
  movimientos = [],
  alAlternarMovimiento,
  triggerRef,
  alCerrar,
  alGuardar,
  alEliminar,
}) {
  const [nombre, setNombre] = useState("");
  const [montoObjetivo, setMontoObjetivo] = useState("");
  const [contraparte, setContraparte] = useState("");
  const [acreedor, setAcreedor] = useState("");
  const [idContacto, setIdContacto] = useState("");
  const [idTercero, setIdTercero] = useState("");
  const [busquedaContacto, setBusquedaContacto] = useState("");
  const [busquedaTercero, setBusquedaTercero] = useState("");
  const [crearTerceroAbierto, setCrearTerceroAbierto] = useState(false);
  const [documentoNuevo, setDocumentoNuevo] = useState("");
  const [tipoDocumentoNuevo, setTipoDocumentoNuevo] = useState("cedula");
  const [montoOriginal, setMontoOriginal] = useState("");
  const [saldoPendiente, setSaldoPendiente] = useState("");
  const [fechaObjetivo, setFechaObjetivo] = useState("");
  const [fechaVencimiento, setFechaVencimiento] = useState("");
  const [montoCuota, setMontoCuota] = useState("");
  const [configuracionAbierta, setConfiguracionAbierta] = useState(false);
  const [tasaInteres, setTasaInteres] = useState("");
  const [cuotasProgramadas, setCuotasProgramadas] = useState("");
  const [moneda, setMoneda] = useState("COP");
  const [tipo, setTipo] = useState("AHORRO");
  const [estado, setEstado] = useState(true);
  const [descripcion, setDescripcion] = useState("");
  const [origenes, setOrigenes] = useState([]);
  const [nuevoOrigen, setNuevoOrigen] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setNombre(bolsillo?.nombre || "");
    setTipo(TIPOS_BOLSILLO.includes(bolsillo?.tipo) ? bolsillo.tipo : "AHORRO");
    const objetivoExistente = bolsillo?.montoObjetivo ?? bolsillo?.meta;
    setMontoObjetivo(
      objetivoExistente == null || Number(objetivoExistente) === 0
        ? ""
        : formatearPesos(objetivoExistente),
    );
    setContraparte(bolsillo?.contraparte ?? "");
    setAcreedor(bolsillo?.acreedor ?? "");
    setIdContacto(bolsillo?.idContacto ?? bolsillo?.id_contacto ?? "");
    setIdTercero(bolsillo?.idTercero ?? bolsillo?.id_tercero ?? "");
    setBusquedaContacto("");
    setBusquedaTercero("");
    setCrearTerceroAbierto(false);
    setDocumentoNuevo("");
    setMontoOriginal(bolsillo?.montoOriginal == null ? "" : formatearPesos(bolsillo.montoOriginal));
    setSaldoPendiente(bolsillo?.saldoPendiente == null ? "" : formatearPesos(bolsillo.saldoPendiente));
    setFechaObjetivo(bolsillo?.fechaObjetivo ?? "");
    setFechaVencimiento(bolsillo?.fechaVencimiento ?? "");
    setMontoCuota(bolsillo?.montoCuota == null ? "" : formatearPesos(bolsillo.montoCuota));
    setConfiguracionAbierta(false);
    setTasaInteres(bolsillo?.configuracionAvanzada?.tasaInteres ?? "");
    setCuotasProgramadas(bolsillo?.configuracionAvanzada?.cuotasProgramadas ?? "");
    setMoneda(bolsillo?.configuracionAvanzada?.moneda ?? "COP");
    setEstado(bolsillo?.estado !== false);
    setDescripcion(bolsillo?.descripcion ?? "");
    setOrigenes(obtenerOrigenes(bolsillo));
    setNuevoOrigen("");
    setError("");
  }, [abierto, bolsillo, modo]);

  const movimientosCandidatos = useMemo(
    () =>
      [...movimientos]
        .sort((a, b) => String(b?.fecha || "").localeCompare(String(a?.fecha || "")))
        .slice(0, 200),
    [movimientos],
  );
  const contactosOrdenados = useMemo(
    () => [...contactos].filter((contacto) => contacto?.idContacto || contacto?.id_contacto)
      .sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es")),
    [contactos],
  );
  const tercerosCompatibles = useMemo(() => {
    const tipoEsperado = tipo === "COBRO" ? "cliente" : "proveedor";
    return [...terceros]
      .filter((tercero) => [tipoEsperado, "ambos"].includes(String(tercero?.tipo || "").toLowerCase()))
      .sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es"));
  }, [terceros, tipo]);
  const normalizarBusqueda = (valor) => String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .trim();
  const contactosOpciones = contactosOrdenados.map((contacto) => ({
    id: contacto.idContacto ?? contacto.id_contacto,
    nombre: contacto.nombre || contacto.empresa || "Contacto sin nombre",
    coincide: normalizarBusqueda(contacto.nombre || contacto.empresa).includes(normalizarBusqueda(busquedaContacto)),
  }));
  const tercerosOpciones = tercerosCompatibles.map((tercero) => ({
    id: tercero.idTercero ?? tercero.id,
    nombre: tercero.nombre,
    coincide: normalizarBusqueda(tercero.nombre).includes(normalizarBusqueda(busquedaTercero)),
  }));
  const movimientosAsociados = useMemo(
    () =>
      movimientosCandidatos.filter(
        (movimiento) => String(movimiento?.idBolsillo) === String(bolsillo?.idBolsillo),
      ),
    [movimientosCandidatos, bolsillo?.idBolsillo],
  );

  const crearContactoDesdeBusqueda = async () => {
    const nombreContacto = busquedaContacto.trim();
    if (!nombreContacto || !alCrearContacto) return;
    setOcupado(true);
    setError("");
    try {
      const creado = await alCrearContacto({ nombre: nombreContacto });
      const id = String(creado?.idContacto ?? creado?.id_contacto ?? creado?.id ?? "");
      if (!id) throw new Error("No se recibió el identificador del contacto.");
      setIdContacto(id);
      setIdTercero("");
      if (tipo === "COBRO") setContraparte(creado.nombre || nombreContacto);
      else setAcreedor(creado.nombre || nombreContacto);
      setBusquedaContacto("");
    } catch (fallo) {
      setError(fallo?.message || "No se pudo crear el contacto.");
    } finally {
      setOcupado(false);
    }
  };

  const crearTerceroDesdeBusqueda = async () => {
    const nombreTercero = busquedaTercero.trim();
    const numeroDocumento = documentoNuevo.trim();
    if (!nombreTercero || !numeroDocumento || !alCrearTercero) return;
    setOcupado(true);
    setError("");
    try {
      const creado = await alCrearTercero({
        nombre: nombreTercero,
        tipo_documento: tipoDocumentoNuevo,
        numero_documento: numeroDocumento,
        digito_verificacion: null,
        tipo: tipo === "COBRO" ? "cliente" : "proveedor",
        correo: null,
        telefono: null,
        direccion: null,
        regimen: null,
      });
      const id = String(creado?.idTercero ?? creado?.id ?? "");
      if (!id) throw new Error("No se recibió el identificador del tercero.");
      setIdTercero(id);
      setIdContacto("");
      if (tipo === "COBRO") setContraparte(creado.nombre || nombreTercero);
      else setAcreedor(creado.nombre || nombreTercero);
      setBusquedaTercero("");
      setDocumentoNuevo("");
      setCrearTerceroAbierto(false);
    } catch (fallo) {
      setError(fallo?.message || "No se pudo crear el cliente/proveedor.");
    } finally {
      setOcupado(false);
    }
  };

  const guardar = async (evento) => {
    evento.preventDefault();
    if (!nombre.trim()) {
      setError("Escribe el nombre del bolsillo.");
      return;
    }
    if (!tipo.trim()) {
      setError("Selecciona el tipo del bolsillo.");
      return;
    }
    const objetivo = tipo === "AHORRO" ? (parsearPesos(montoObjetivo) ?? 0) : null;
    if (tipo === "AHORRO" && objetivo < 0) {
      setError("El monto objetivo debe ser cero o mayor.");
      return;
    }
    if (tipo === "AHORRO" && fechaObjetivo && fechaObjetivo <= fechaLocalHoy()) {
      setError("La fecha objetivo debe ser posterior a hoy.");
      return;
    }
    const original = tipo === "AHORRO" ? null : parsearPesos(montoOriginal);
    const pendienteIngresado = tipo === "AHORRO" ? null : parsearPesos(saldoPendiente);
    const pendiente = tipo === "AHORRO" ? null : (pendienteIngresado ?? original);
    if (tipo !== "AHORRO" && (!original || original <= 0 || pendiente === null || pendiente < 0 || pendiente > original)) {
      setError("El saldo pendiente debe estar entre cero y el monto original.");
      return;
    }
    if (tipo === "COBRO" && !contraparte.trim()) {
      setError("Escribe el nombre de la contraparte.");
      return;
    }
    if (tipo === "DEUDA" && !acreedor.trim()) {
      setError("Escribe el nombre del acreedor.");
      return;
    }
    const avanzado = {
      ...(tasaInteres !== "" ? { tasaInteres: Number(tasaInteres) } : {}),
      ...(cuotasProgramadas !== "" ? { cuotasProgramadas: Number(cuotasProgramadas) } : {}),
      ...(moneda && moneda !== "COP" ? { moneda } : {}),
    };
    setOcupado(true);
    setError("");
    try {
      await alGuardar({
        nombre: nombre.trim(),
        tipo: tipo.trim(),
        ...(tipo === "AHORRO"
          ? { meta: objetivo, fechaObjetivo: fechaObjetivo || null }
          : {
              ...(tipo === "COBRO" ? { contraparte: contraparte.trim() } : { acreedor: acreedor.trim() }),
              montoOriginal: original,
              saldoPendiente: pendiente,
              fechaVencimiento: fechaVencimiento || null,
              ...(tipo === "COBRO" && montoCuota ? { montoCuota: parsearPesos(montoCuota) } : {}),
              ...(idContacto ? { idContacto } : {}),
              ...(idTercero ? { idTercero: Number(idTercero) } : {}),
            }),
        ...(Object.keys(avanzado).length ? { configuracionAvanzada: avanzado } : {}),
        ...(modo === "editar"
          ? {
              estado,
              descripcion: descripcion.trim() || null,
              origenes,
            }
          : {}),
      });
      alCerrar();
    } catch (fallo) {
      setError(fallo?.message || "No se pudo guardar el bolsillo.");
    } finally {
      setOcupado(false);
    }
  };

  const eliminar = async () => {
    setOcupado(true);
    setError("");
    try {
      await alEliminar(bolsillo.idBolsillo);
      alCerrar();
    } catch (fallo) {
      setError(fallo?.message || "No se pudo eliminar el bolsillo.");
    } finally {
      setOcupado(false);
    }
  };

  const titulo =
    modo === "crear"
      ? "Nuevo bolsillo"
      : modo === "editar"
        ? "Editar bolsillo"
        : "Eliminar bolsillo";
  return (
    <ModalDetalleRegistro
      abierto={abierto}
      titulo={titulo}
      alCerrar={() => !ocupado && alCerrar()}
      triggerRef={triggerRef}
      ancho="max-w-md"
    >
      {modo === "eliminar" ? (
        <div>
          <p className="mb-4 text-sm text-slate-text">
            ¿Eliminar definitivamente el bolsillo{" "}
            <strong className="text-bg-dark">{bolsillo?.nombre}</strong>? Esta
            acción no se puede deshacer.
          </p>
          <AlertaGlobal
            tipo="error"
            mensaje={error}
            idBase="ModalBolsillo-error"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={ocupado}
              onClick={alCerrar}
              className="min-h-10 rounded-xl border border-border-line px-4 text-sm font-medium text-bg-dark hover:bg-bg-cream"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={eliminar}
              className="min-h-10 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              {ocupado ? "Eliminando…" : "Eliminar bolsillo"}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={guardar} className="space-y-4">
          <label className="block text-sm font-medium text-bg-dark">
            Nombre del bolsillo
            <input
              autoFocus
              required
              maxLength={100}
              value={nombre}
              onChange={(evento) => setNombre(evento.target.value)}
              placeholder="Ej. Fondo para viajes"
              disabled={ocupado}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-border-line bg-bg-cream px-3.5 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
            />
          </label>
          <label htmlFor="tipo-bolsillo" className="block text-sm font-medium text-bg-dark">
            Tipo del bolsillo
            <select
              id="tipo-bolsillo"
              value={tipo}
              onChange={(evento) => {
                const siguienteTipo = evento.target.value;
                setTipo(siguienteTipo);
                if (siguienteTipo === "AHORRO") {
                  setIdContacto("");
                  setIdTercero("");
                } else if (idTercero) {
                  const tipoValido = siguienteTipo === "COBRO" ? "cliente" : "proveedor";
                  const terceroActual = terceros.find((item) => String(item.idTercero ?? item.id) === String(idTercero));
                  if (!terceroActual || ![tipoValido, "ambos"].includes(String(terceroActual.tipo || "").toLowerCase())) setIdTercero("");
                }
                setError("");
              }}
              disabled={ocupado}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-border-line bg-bg-cream px-3.5 text-sm text-bg-dark focus:border-emerald-primary focus:outline-none focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
            >
              {TIPOS_BOLSILLO.map((tipoDisponible) => (
                <option key={tipoDisponible} value={tipoDisponible}>{tipoDisponible}</option>
              ))}
            </select>
          </label>
          {tipo === "AHORRO" ? (
            <>
            <label className="block text-sm font-medium text-bg-dark">
            Meta (COP, opcional)
            <input
              type="text"
              inputMode="decimal"
              value={montoObjetivo}
              onChange={(evento) =>
                setMontoObjetivo(agruparEntradaPesos(evento.target.value))
              }
              onBlur={() => {
                const numero = parsearPesos(montoObjetivo);
                setMontoObjetivo(numero === null || numero === 0 ? "" : formatearPesos(numero));
              }}
              placeholder="12.000,00"
              disabled={ocupado}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-border-line bg-bg-cream px-3.5 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
            />
          </label>
          {modo === "editar" && tipo === "AHORRO" && (
            <>
              <label className="block text-sm font-medium text-bg-dark">
                Descripción del bolsillo
                <textarea
                  rows={2}
                  value={descripcion}
                  onChange={(evento) => setDescripcion(evento.target.value)}
                  disabled={ocupado}
                  placeholder="Opcional. Qué representa este bolsillo para ti."
                  className="mt-1.5 min-h-11 w-full resize-y rounded-xl border border-border-line bg-bg-cream px-3.5 py-3 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
                />
              </label>
              <fieldset className="rounded-xl border border-border-line/50 p-3">
                <legend className="px-1 text-sm font-medium text-bg-dark">
                  Orígenes
                </legend>
                <p className="text-xs text-slate-text">
                  Etiquetas que describen de dónde sale el dinero del bolsillo.
                </p>
                {origenes.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-2" aria-label="Orígenes del bolsillo">
                    {origenes.map((origen, indice) => (
                      <li
                        key={`${origen}-${indice}`}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-primary/10 px-2.5 py-1 text-xs font-semibold text-emerald-primary"
                      >
                        {origen}
                        <button
                          type="button"
                          onClick={() =>
                            setOrigenes((actuales) =>
                              actuales.filter((item, i) => i !== indice),
                            )
                          }
                          aria-label={`Quitar origen ${origen}`}
                          className="rounded-full p-0.5 text-emerald-primary hover:bg-emerald-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={nuevoOrigen}
                    onChange={(evento) => setNuevoOrigen(evento.target.value)}
                    onKeyDown={(evento) => {
                      if (evento.key === "Enter" || evento.key === ",") {
                        evento.preventDefault();
                        const limpio = nuevoOrigen.trim();
                        if (limpio && !origenes.includes(limpio)) {
                          setOrigenes((actuales) => [...actuales, limpio]);
                        }
                        setNuevoOrigen("");
                      }
                    }}
                    disabled={ocupado}
                    placeholder="Ej. Bancolombia"
                    aria-label="Añadir un origen"
                    className="min-h-10 flex-1 rounded-lg border border-border-line bg-bg-cream px-3 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const limpio = nuevoOrigen.trim();
                      if (!limpio) return;
                      setOrigenes((actuales) =>
                        actuales.includes(limpio)
                          ? actuales
                          : [...actuales, limpio],
                      );
                      setNuevoOrigen("");
                    }}
                    disabled={ocupado || !nuevoOrigen.trim()}
                    className="min-h-10 rounded-lg border border-emerald-primary/40 px-3 text-xs font-semibold text-emerald-primary hover:bg-emerald-primary/10 disabled:opacity-50"
                  >
                    Añadir
                  </button>
                </div>
              </fieldset>
              <section
                aria-labelledby="editar-bolsillo-movimientos-titulo"
                className="rounded-xl border border-border-line/50 p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3
                    id="editar-bolsillo-movimientos-titulo"
                    className="text-sm font-medium text-bg-dark"
                  >
                    Movimientos que pertenecen a este bolsillo
                  </h3>
                  <span className="text-xs text-slate-text tabular-nums">
                    {movimientosAsociados.length} seleccionados
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-text">
                  Marca los gastos e ingresos que quieres que se asocien a este
                  bolsillo. Desmarca para sacarlos.
                </p>
                <ul
                  className="mt-2 max-h-48 space-y-1.5 overflow-y-auto"
                  aria-label="Movimientos asignados o asignables"
                >
                  {movimientosCandidatos.length === 0 && (
                    <li className="py-3 text-center text-xs text-slate-text">
                      No hay movimientos cargados.
                    </li>
                  )}
                  {movimientosCandidatos.map((movimiento) => {
                    const asignado =
                      String(movimiento?.idBolsillo) ===
                      String(bolsillo?.idBolsillo);
                    const tituloMovimiento =
                      movimiento?.concepto?.trim() ||
                      movimiento?.categoria ||
                      "Movimiento";
                    return (
                      <li
                        key={movimiento.idMovimiento}
                        className="flex items-center gap-3 rounded-lg border border-border-line/40 bg-bg-cream/50 p-2"
                      >
                        <label className="flex flex-1 items-center gap-2 text-left">
                          <input
                            type="checkbox"
                            checked={asignado}
                            disabled={ocupado}
                            onChange={() =>
                              alAlternarMovimiento?.(movimiento, bolsillo)
                            }
                            aria-label={`${asignado ? "Sacar" : "Asignar"} el movimiento ${tituloMovimiento} del bolsillo`}
                            className="h-4 w-4 accent-emerald-600"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-medium text-bg-dark">
                              {tituloMovimiento}
                            </span>
                            <span className="block text-[11px] text-slate-text tabular-nums">
                              {
                                new Date(
                                  `${movimiento.fecha}T00:00:00Z`,
                                ).toISOString().slice(0, 10)
                              }
                              {" · "}
                              {Number(movimiento.monto).toLocaleString(
                                "es-CO",
                                {
                                  style: "currency",
                                  currency: "COP",
                                  maximumFractionDigits: 0,
                                },
                              )}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </>
          )}
            <label className="block text-sm font-medium text-bg-dark">
              Fecha objetivo (opcional)
              <input type="date" min={fechaLocalHoy()} value={fechaObjetivo} onChange={(evento) => setFechaObjetivo(evento.target.value)} disabled={ocupado} className="mt-1.5 min-h-11 w-full rounded-xl border border-border-line bg-bg-cream px-3.5 text-sm" />
            </label>
            </>
          ) : (
            <>
              <SelectorRelacionBolsillo
                etiqueta="Contacto relacionado (opcional)"
                valor={idContacto}
                opciones={contactosOpciones}
                busqueda={busquedaContacto}
                alBuscar={setBusquedaContacto}
                alSeleccionar={(id) => {
                  setIdContacto(id);
                  if (!id) return;
                  setIdTercero("");
                  const seleccionado = contactosOrdenados.find((contacto) => String(contacto.idContacto ?? contacto.id_contacto) === id);
                  const nombreContacto = String(seleccionado?.nombre || seleccionado?.empresa || "").trim();
                  if (nombreContacto && tipo === "COBRO") setContraparte(nombreContacto);
                  else if (nombreContacto) setAcreedor(nombreContacto);
                }}
                etiquetaVacio="Sin contacto vinculado"
                placeholder="Buscar contacto por nombre"
                accionCrear={busquedaContacto.trim() && !contactosOpciones.some((contacto) => contacto.coincide && normalizarBusqueda(contacto.nombre) === normalizarBusqueda(busquedaContacto)) && alCrearContacto ? (
                  <button type="button" role="option" aria-selected="false" onClick={crearContactoDesdeBusqueda} disabled={ocupado} className="min-h-10 w-full rounded-lg px-3 text-left text-sm font-semibold text-emerald-primary hover:bg-bg-cream disabled:opacity-50">Crear contacto “{busquedaContacto.trim()}”</button>
                ) : null}
              />
              <SelectorRelacionBolsillo
                etiqueta={`${tipo === "COBRO" ? "Cliente" : "Proveedor"} relacionado (opcional)`}
                valor={idTercero}
                opciones={tercerosOpciones}
                busqueda={busquedaTercero}
                alBuscar={(texto) => { setBusquedaTercero(texto); setCrearTerceroAbierto(false); }}
                alSeleccionar={(id) => {
                  setIdTercero(id);
                  if (!id) return;
                  setIdContacto("");
                  const seleccionado = tercerosCompatibles.find((tercero) => String(tercero.idTercero ?? tercero.id) === id);
                  const nombreTercero = String(seleccionado?.nombre || "").trim();
                  if (nombreTercero && tipo === "COBRO") setContraparte(nombreTercero);
                  else if (nombreTercero) setAcreedor(nombreTercero);
                }}
                etiquetaVacio="Sin tercero vinculado"
                placeholder={`Buscar ${tipo === "COBRO" ? "cliente" : "proveedor"} por nombre`}
                accionCrear={busquedaTercero.trim() && !tercerosOpciones.some((tercero) => tercero.coincide && normalizarBusqueda(tercero.nombre) === normalizarBusqueda(busquedaTercero)) && alCrearTercero ? (
                  <div className="mt-1 space-y-2 rounded-lg border border-border-line/50 p-2">
                    {!crearTerceroAbierto ? (
                      <button type="button" role="option" aria-selected="false" onClick={() => setCrearTerceroAbierto(true)} className="min-h-10 w-full rounded-lg px-2 text-left text-sm font-semibold text-emerald-primary">Crear {tipo === "COBRO" ? "cliente" : "proveedor"} “{busquedaTercero.trim()}”</button>
                    ) : (
                      <>
                        <span className="block text-xs text-slate-text">Documento requerido para registrarlo</span>
                        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2">
                          <select aria-label="Tipo de documento del nuevo tercero" value={tipoDocumentoNuevo} onChange={(evento) => setTipoDocumentoNuevo(evento.target.value)} className="min-h-10 rounded-lg border border-border-line bg-bg-cream px-2 text-sm"><option value="cedula">Cédula</option><option value="nit">NIT</option><option value="pasaporte">Pasaporte</option><option value="otro">Otro</option></select>
                          <input aria-label="Número de documento del nuevo tercero" value={documentoNuevo} onChange={(evento) => setDocumentoNuevo(evento.target.value)} maxLength={30} placeholder="Número de documento" className="min-h-10 rounded-lg border border-border-line bg-bg-cream px-3 text-sm" />
                        </div>
                        <button type="button" onClick={crearTerceroDesdeBusqueda} disabled={ocupado || !documentoNuevo.trim()} className="min-h-10 rounded-lg bg-emerald-primary px-3 text-sm font-semibold text-white disabled:opacity-50">Guardar y vincular</button>
                      </>
                    )}
                  </div>
                ) : null}
              />
              <label className="block text-sm font-medium text-bg-dark">
                {tipo === "COBRO" ? "Contraparte" : "Acreedor"}
                <input required value={tipo === "COBRO" ? contraparte : acreedor} onChange={(evento) => (tipo === "COBRO" ? setContraparte(evento.target.value) : setAcreedor(evento.target.value))} maxLength={150} placeholder={tipo === "COBRO" ? "Nombre de quien te debe" : "Nombre de quien debes"} disabled={ocupado} className="mt-1.5 min-h-11 w-full rounded-xl border border-border-line bg-bg-cream px-3.5 text-sm" />
              </label>
              <label className="block text-sm font-medium text-bg-dark">
                Monto original (COP)
                <input required inputMode="numeric" placeholder="Ej. 200.000" value={montoOriginal} onFocus={() => setMontoOriginal(desagruparPesos(montoOriginal))} onChange={(evento) => setMontoOriginal(agruparEntradaPesos(evento.target.value))} onBlur={() => setMontoOriginal(montoOriginal.trim() ? formatearPesos(parsearPesos(montoOriginal) ?? 0) : "")} disabled={ocupado} className="mt-1.5 min-h-11 w-full rounded-xl border border-border-line bg-bg-cream px-3.5 text-sm" />
              </label>
              <label className="block text-sm font-medium text-bg-dark">
                Saldo pendiente (COP)
                <input inputMode="numeric" placeholder="Igual al monto original" value={saldoPendiente} onFocus={() => setSaldoPendiente(desagruparPesos(saldoPendiente))} onChange={(evento) => setSaldoPendiente(agruparEntradaPesos(evento.target.value))} onBlur={() => setSaldoPendiente(saldoPendiente.trim() ? formatearPesos(parsearPesos(saldoPendiente) ?? 0) : "")} disabled={ocupado} className="mt-1.5 min-h-11 w-full rounded-xl border border-border-line bg-bg-cream px-3.5 text-sm" />
              </label>
              <label className="block text-sm font-medium text-bg-dark">
                Fecha de vencimiento (opcional)
                <input type="date" value={fechaVencimiento} onChange={(evento) => setFechaVencimiento(evento.target.value)} disabled={ocupado} className="mt-1.5 min-h-11 w-full rounded-xl border border-border-line bg-bg-cream px-3.5 text-sm" />
              </label>
              {tipo === "COBRO" && <label className="block text-sm font-medium text-bg-dark">Monto por cuota (opcional)<input inputMode="numeric" value={montoCuota} onChange={(evento) => setMontoCuota(agruparEntradaPesos(evento.target.value))} disabled={ocupado} className="mt-1.5 min-h-11 w-full rounded-xl border border-border-line bg-bg-cream px-3.5 text-sm" /></label>}
            </>
          )}
          <section className="rounded-xl border border-border-line/50 p-3">
            <button type="button" aria-expanded={configuracionAbierta} onClick={() => setConfiguracionAbierta((abierta) => !abierta)} className="text-sm font-semibold text-emerald-primary">Configuración avanzada (opcional)</button>
            {configuracionAbierta && <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="text-sm">Tasa de interés (%)<input type="number" min="0" step="0.01" value={tasaInteres} onChange={(evento) => setTasaInteres(evento.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-border-line bg-bg-cream px-3" /></label>
              <label className="text-sm">Cuotas programadas<input type="number" min="1" step="1" value={cuotasProgramadas} onChange={(evento) => setCuotasProgramadas(evento.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-border-line bg-bg-cream px-3" /></label>
              <label className="text-sm">Moneda<input maxLength="3" value={moneda} onChange={(evento) => setMoneda(evento.target.value.toUpperCase())} className="mt-1 min-h-10 w-full rounded-lg border border-border-line bg-bg-cream px-3" /></label>
            </div>}
          </section>
          {modo === "editar" && (
            <label className="flex items-center gap-3 rounded-xl border border-border-line/50 p-3 text-sm">
              <input type="checkbox" checked={estado} onChange={(evento) => setEstado(evento.target.checked)} disabled={ocupado} className="h-4 w-4 accent-emerald-700" />
              <span><span className="block font-medium text-bg-dark">Bolsillo activo</span><span className="text-xs text-slate-text">Los bolsillos inactivos se conservan y puedes activarlos nuevamente.</span></span>
            </label>
          )}
          <AlertaGlobal
            tipo="error"
            mensaje={error}
            idBase="ModalBolsillo-error"
          />
          <div className="flex justify-end gap-2 border-t border-border-line/30 pt-4">
            <button
              type="button"
              disabled={ocupado}
              onClick={alCerrar}
              className="min-h-10 rounded-xl border border-border-line px-4 text-sm font-medium text-bg-dark hover:bg-bg-cream"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={ocupado}
              className="min-h-10 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-bg-cream hover:bg-emerald-hover disabled:opacity-50"
            >
              {ocupado
                ? "Guardando…"
                : modo === "crear"
                  ? "Crear bolsillo"
                  : "Guardar cambios"}
            </button>
          </div>
        </form>
      )}
    </ModalDetalleRegistro>
  );
}
