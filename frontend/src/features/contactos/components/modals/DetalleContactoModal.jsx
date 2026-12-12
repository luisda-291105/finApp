/**
 * @uso        Modal de detalle y acciones CRUD de un contacto
 * @funciones  DetalleContactoModal({ contacto, onCerrar, triggerRef, onGuardar, onEliminar })
 * @datos      Recibe un contacto seleccionado y delega persistencia al hook de página
 * @eventos    Editar, eliminar, compartir y cerrar
 * @estados    modo, valores, error, ocupado
 * @usadoPor   ContactosPage
 */
import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Clock3,
  FolderInput,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Search,
  Send,
  Share2,
  StickyNote,
  Tag,
  Trash2,
  UserRound,
} from "lucide-react";
import ModalDetalleRegistro from "../../../../components/domain/modales/ModalDetalleRegistro";
import { BotonCerrar } from "../../../../components/ui/BotonCerrar";
import TelefonosInput from "../forms/TelefonosInput";
import CorreosInput from "../forms/CorreosInput";
import { useGmail } from "../../../../context/GmailContext";
import { formatearTelefonoColombia, separarTelefonosContacto } from "../../../../utils/formatoTelefono";
import { separarCorreosContacto } from "../../../../utils/formatoCorreo";
import {
  obtenerCorreoOrigenContacto,
  obtenerOrigenContacto,
  obtenerTipoOrigenContacto,
} from "../../utils/origenContacto";
import { AlertaGlobal } from "../../../../features/error";
import {
  crearRelacionContacto,
  eliminarRelacionContacto,
  listarHistorialContacto,
  listarRelacionesContacto,
  obtenerContactos,
} from "../../services/contactosService";

export default function ModalContacto({
  contacto,
  onCerrar,
  triggerRef,
  onGuardar,
  onEliminar,
}) {
  const { cuentasGmail } = useGmail();
  const [modo, setModo] = useState("detalle");
  const [valores, setValores] = useState({
    nombre: "",
    telefono: "",
    correo: "",
    cargo: "",
    empresa: "",
    notas: "",
    foto_url: "",
  });
  const [error, setError] = useState("");
  const [avisoCompartir, setAvisoCompartir] = useState("");
  const [selectorCompartirAbierto, setSelectorCompartirAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [relaciones, setRelaciones] = useState([]);
  const [contactosDisponibles, setContactosDisponibles] = useState([]);
  const [destinoRelacion, setDestinoRelacion] = useState("");
  const [tipoRelacion, setTipoRelacion] = useState("Conoce a");
  const [busquedaRelacion, setBusquedaRelacion] = useState("");
  const [selectorRelacionAbierto, setSelectorRelacionAbierto] = useState(false);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [historial, setHistorial] = useState([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState("");
  const selectorRelacionRef = useRef(null);
  const inputBusquedaRelacionRef = useRef(null);

  useEffect(() => {
    if (!selectorRelacionAbierto) return undefined;
    inputBusquedaRelacionRef.current?.focus();
    const manejarClickFuera = (evento) => {
      if (
        selectorRelacionRef.current &&
        !selectorRelacionRef.current.contains(evento.target)
      ) {
        setSelectorRelacionAbierto(false);
      }
    };
    const manejarEscape = (evento) => {
      if (evento.key === "Escape") {
        setSelectorRelacionAbierto(false);
      }
    };
    document.addEventListener("mousedown", manejarClickFuera);
    document.addEventListener("keydown", manejarEscape);
    return () => {
      document.removeEventListener("mousedown", manejarClickFuera);
      document.removeEventListener("keydown", manejarEscape);
    };
  }, [selectorRelacionAbierto]);

  useEffect(() => {
    setHistorialAbierto(false);
    setHistorial([]);
    setCargandoHistorial(false);
    setErrorHistorial("");
    if (!contacto?.idContacto) {
      setRelaciones([]);
      setContactosDisponibles([]);
      return;
    }
    Promise.all([
      listarRelacionesContacto(contacto.idContacto).catch(() => ({ datos: [] })),
      obtenerContactos().catch(() => []),
    ]).then(([respuestaRelaciones, respuestaContactos]) => {
      const datosRelaciones =
        respuestaRelaciones?.datos || respuestaRelaciones?.data || [];
      const datosContactos = Array.isArray(respuestaContactos)
        ? respuestaContactos
        : respuestaContactos?.datos || [];
      setRelaciones(Array.isArray(datosRelaciones) ? datosRelaciones : []);
      setContactosDisponibles(
        datosContactos.filter(
          (item) => (item.idContacto || item.id_contacto) !== contacto.idContacto,
        ),
      );
    });
  }, [contacto?.idContacto]);

  useEffect(() => {
    setModo("detalle");
    setError("");
    setAvisoCompartir("");
    setSelectorCompartirAbierto(false);
    setValores({
      nombre: contacto?.nombre || "",
      telefono: contacto?.telefono || "",
      correo: contacto?.correo || "",
      cargo: contacto?.cargo || "",
      empresa: contacto?.empresa || "",
      notas: contacto?.notas || "",
      foto_url: contacto?.foto_url || "",
    });
  }, [contacto]);

  const actualizarCampo = (campo, valor) =>
    setValores((actuales) => ({ ...actuales, [campo]: valor }));
  const origenGoogle = String(contacto?.origen || "").startsWith(
    "GOOGLE_CONTACTS:",
  );
  const origenDescripcion = obtenerOrigenContacto(contacto);
  const correoOrigen = obtenerCorreoOrigenContacto(contacto, cuentasGmail);
  const tipoOrigen = obtenerTipoOrigenContacto(contacto);
  const telefonosCompartir = separarTelefonosContacto(contacto?.telefono)
    .map(formatearTelefonoColombia)
    .join(", ");
  const correosCompartir = separarCorreosContacto(contacto?.correo).join(", ");
  const mensajeCompartir = [
    contacto?.nombre && `Contacto: ${contacto.nombre}`,
    telefonosCompartir && `Telefono: ${telefonosCompartir}`,
    correosCompartir && `Correo: ${correosCompartir}`,
    contacto?.cargo && `Cargo: ${contacto.cargo}`,
    contacto?.empresa && `Empresa: ${contacto.empresa}`,
    contacto?.notas && `Nota: ${contacto.notas}`,
  ].filter(Boolean).join("\n");
  const compartirEn = (aplicacion, enlace) => {
    window.open(enlace, "_blank", "noopener,noreferrer");
    setSelectorCompartirAbierto(false);
    setAvisoCompartir(`Se abrio ${aplicacion} con el contacto listo para compartir.`);
  };
  const compartirConOtrasApps = async () => {
    setSelectorCompartirAbierto(false);
    if (navigator.share) {
      try {
        await navigator.share({ title: `Contacto: ${contacto?.nombre || "Contacto"}`, text: mensajeCompartir });
      } catch (fallo) {
        if (fallo?.name !== "AbortError") setAvisoCompartir("No se pudo abrir el menu para compartir.");
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(mensajeCompartir);
      setAvisoCompartir("Contacto copiado. Pegalo en la app que prefieras.");
    } catch {
      setAvisoCompartir("Este navegador no permite abrir el menu ni copiar el contacto.");
    }
  };
  const guardar = async (evento) => {
    evento.preventDefault();
    if (!contacto?.idContacto || !valores.nombre.trim()) {
      setError("El nombre es obligatorio.");
      return;
    }
    setOcupado(true);
    setError("");
    try {
      await onGuardar(contacto.idContacto, {
        nombre: valores.nombre.trim(),
        telefono: valores.telefono.trim() || null,
        correo: valores.correo.trim() || null,
        cargo: valores.cargo.trim() || null,
        empresa: valores.empresa.trim() || null,
        notas: valores.notas.trim() || null,
        foto_url: valores.foto_url.trim() || null,
      });
      setModo("detalle");
    } catch (fallo) {
      setError(fallo?.message || "No se pudo actualizar el contacto.");
    } finally {
      setOcupado(false);
    }
  };
  const eliminar = async () => {
    setOcupado(true);
    setError("");
    try {
      await onEliminar(contacto.idContacto);
    } catch (fallo) {
      setError(fallo?.message || "No se pudo eliminar el contacto.");
    } finally {
      setOcupado(false);
    }
  };
  const agregarRelacion = async () => {
    if (!destinoRelacion) return;
    setOcupado(true);
    setError("");
    try {
      await crearRelacionContacto(
        contacto.idContacto,
        destinoRelacion,
        tipoRelacion,
      );
      const respuesta = await listarRelacionesContacto(contacto.idContacto);
      setRelaciones(respuesta?.datos || respuesta?.data || []);
      setDestinoRelacion("");
    } catch (fallo) {
      setError(fallo?.message || "No se pudo agregar la relación.");
    } finally {
      setOcupado(false);
    }
  };
  const quitarRelacion = async (idRelacion) => {
    setOcupado(true);
    setError("");
    try {
      await eliminarRelacionContacto(contacto.idContacto, idRelacion);
      setRelaciones((actuales) =>
        actuales.filter((relacion) => relacion.id_relacion !== idRelacion),
      );
    } catch (fallo) {
      setError(fallo?.message || "No se pudo quitar la relación.");
    } finally {
      setOcupado(false);
    }
  };

  const titulo =
    modo === "editar"
      ? "Editar contacto"
      : modo === "eliminar"
        ? "Eliminar contacto"
        : modo === "compartir"
          ? "Compartir contacto"
        : contacto?.nombre || "";
  return (
    <ModalDetalleRegistro
      abierto={Boolean(contacto)}
      titulo={titulo}
      alCerrar={onCerrar}
      triggerRef={triggerRef}
      ancho="max-w-md"
      mostrarTitulo={modo !== "detalle"}
      mostrarBotonCerrar={modo !== "detalle"}
      etiquetaCerrar={modo === "detalle" ? "Cerrar vista previa del contacto" : undefined}
    >
      {contacto && modo === "detalle" && (
        <>
          <div className="relative mb-5 flex flex-col items-center text-center">
            <BotonCerrar
              ariaLabel="Cerrar vista previa del contacto"
              alCerrar={onCerrar}
              className="absolute right-0 top-0 text-slate-text hover:bg-black/5 focus-visible:ring-emerald-primary"
            />
            <span className="mb-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-emerald-primary/10 text-emerald-primary">
              {contacto.foto_url ? <img src={contacto.foto_url} alt={`Imagen de ${contacto.nombre}`} className="h-full w-full object-cover" /> : <UserRound className="h-8 w-8" aria-hidden="true" />}
            </span>
            <h3 className="font-display text-xl font-semibold">
              {contacto.nombre}
            </h3>
          </div>
          <section aria-label="Información de contacto" className="space-y-3">
            <div className="rounded-xl border border-border-line/40 p-3">
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-text">Contacto</h4>
              <dl className="space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-primary" aria-hidden="true" />
                  <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-text">Teléfono</dt><dd className="mt-1">{contacto.telefonos_info?.length ? <span className="flex flex-col gap-2">{contacto.telefonos_info.map((telefono, indice) => <span key={`${telefono.normalizado}-${indice}`}><span className="block">{telefono.numero}</span><span className="block text-xs text-slate-text">{telefono.tipo} · {telefono.pais}</span></span>)}</span> : separarTelefonosContacto(contacto.telefono).length ? <span className="flex flex-col gap-1.5">{separarTelefonosContacto(contacto.telefono).map((telefono, indice) => <span key={`${telefono}-${indice}`}>{formatearTelefonoColombia(telefono)}</span>)}</span> : "Sin teléfono"}</dd></div>
                </div>
                {separarCorreosContacto(contacto.correo).length > 0 && (
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-primary" aria-hidden="true" />
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-text">Correo electrónico</dt>
                      <dd className="mt-1 flex flex-col gap-1 break-all">
                        {separarCorreosContacto(contacto.correo).map((correo, indice) => (
                          <span key={`${correo}-${indice}`}>{correo}</span>
                        ))}
                      </dd>
                    </div>
                  </div>
                )}
              </dl>
            </div>
            {(contacto.cargo || contacto.empresa) && <div className="rounded-xl border border-border-line/40 p-3">
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-text">Trabajo</h4>
              <dl className="space-y-3 text-sm">
                {contacto.cargo && <div className="flex items-start gap-3"><UserRound className="mt-0.5 h-4 w-4 shrink-0 text-emerald-primary" aria-hidden="true" /><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-text">Cargo</dt><dd className="mt-1">{contacto.cargo}</dd></div></div>}
                {contacto.empresa && <div className="flex items-start gap-3"><UserRound className="mt-0.5 h-4 w-4 shrink-0 text-emerald-primary" aria-hidden="true" /><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-text">Empresa</dt><dd className="mt-1">{contacto.empresa}</dd></div></div>}
              </dl>
            </div>}
            <div className="rounded-xl border border-border-line/40 p-3">
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-text">Procedencia</h4>
              <dl className="space-y-3 text-sm">
                <div className="flex items-start gap-3"><FolderInput className="mt-0.5 h-4 w-4 shrink-0 text-emerald-primary" aria-hidden="true" /><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-text">Fuente</dt><dd className="mt-1 break-all">{origenDescripcion}</dd></div></div>
                <div className="flex items-start gap-3"><Tag className="mt-0.5 h-4 w-4 shrink-0 text-emerald-primary" aria-hidden="true" /><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-text">Tipo</dt><dd className="mt-1">{tipoOrigen}</dd></div></div>
                {origenGoogle && <div className="flex items-start gap-3"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-primary" aria-hidden="true" /><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-text">Correo de origen</dt><dd className="mt-1 break-all">{correoOrigen || "No disponible; actualiza los contactos de Google"}</dd></div></div>}
              </dl>
            </div>
            <div className="rounded-xl border border-border-line/40 p-3">
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-text">Notas</h4>
              <div className="flex items-start gap-3 text-sm"><StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-emerald-primary" aria-hidden="true" /><p className="whitespace-pre-wrap">{contacto.notas || "Sin notas"}</p></div>
            </div>
          </section>
          {relaciones.length > 0 && (
            <section className="mt-4" aria-label="Relaciones">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-text">Relaciones</h4>
              <div className="flex flex-wrap gap-2">
                {relaciones.map((relacion) => {
                  const otroId = relacion.id_origen === contacto.idContacto ? relacion.id_destino : relacion.id_origen;
                  const otro = contactosDisponibles.find((item) => (item.idContacto || item.id_contacto) === otroId);
                  return <span key={relacion.id_relacion} className="rounded-full border border-emerald-primary/30 bg-emerald-primary/10 px-3 py-1 text-xs text-emerald-primary">{relacion.tipo}: {otro?.nombre || "Contacto"}</span>;
                })}
              </div>
            </section>
          )}
          <footer className="mt-6 flex flex-col-reverse gap-3 sm:ml-auto sm:max-w-lg sm:flex-row sm:justify-end">
            <button
              type="button"
              aria-label="Editar contacto"
              title="Editar contacto"
              onClick={() => {
                setError("");
                setModo("editar");
              }}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border-line bg-white px-5 text-sm font-semibold text-bg-dark transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Eliminar contacto"
              title="Eliminar contacto"
              onClick={() => {
                setError("");
                setModo("eliminar");
              }}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border-line bg-white px-5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Compartir contacto"
              title="Compartir contacto"
              onClick={() => {
                setAvisoCompartir("");
                setSelectorCompartirAbierto(true);
                setModo("compartir");
              }}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border-line bg-white px-5 text-sm font-semibold text-bg-dark transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={async () => {
                const siguiente = !historialAbierto;
                setHistorialAbierto(siguiente);
                if (!siguiente || !contacto?.idContacto) return;
                setCargandoHistorial(true);
                setErrorHistorial("");
                try {
                  const res = await listarHistorialContacto(contacto.idContacto);
                  setHistorial(Array.isArray(res?.datos) ? res.datos : []);
                } catch (err) {
                  setErrorHistorial(
                    err?.message || "No se pudo cargar el historial del contacto."
                  );
                } finally {
                  setCargandoHistorial(false);
                }
              }}
              aria-expanded={historialAbierto}
              aria-label={historialAbierto ? "Ocultar historial" : "Ver historial"}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-emerald-primary transition-colors hover:bg-emerald-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              <Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Historial</span>
            </button>
          </footer>
          <div className="border-t border-border-line/40 pt-3">
            {historialAbierto && (
              <div className="mt-3 space-y-2">
                {cargandoHistorial && (
                  <p className="text-xs text-slate-text">Cargando historial...</p>
                )}
                {errorHistorial && (
                  <p className="text-xs text-red-700">{errorHistorial}</p>
                )}
                {!cargandoHistorial && !errorHistorial && historial.length === 0 && (
                  <p className="text-xs text-slate-text">
                    No hay cambios anteriores registrados.
                  </p>
                )}
                {!cargandoHistorial &&
                  !errorHistorial &&
                  historial.map((item) => (
                    <div
                      key={item.id_historial}
                      className="space-y-1 rounded-xl border border-border-line/50 bg-bg-cream/60 p-3 text-xs"
                    >
                      <p className="font-medium text-slate-text">
                        {item.fecha_guardado
                          ? new Date(item.fecha_guardado).toLocaleString()
                          : "Fecha desconocida"}
                      </p>
                      {item.nombre && (
                        <p>
                          <span className="font-semibold">Nombre:</span> {item.nombre}
                        </p>
                      )}
                      {item.telefono && (
                        <p>
                          <span className="font-semibold">Teléfono:</span>{" "}
                          {item.telefono}
                        </p>
                      )}
                      {item.correo && (
                        <p>
                          <span className="font-semibold">Correo:</span> {item.correo}
                        </p>
                      )}
                      {item.cargo && (
                        <p>
                          <span className="font-semibold">Cargo:</span> {item.cargo}
                        </p>
                      )}
                      {item.empresa && (
                        <p>
                          <span className="font-semibold">Empresa:</span>{" "}
                          {item.empresa}
                        </p>
                      )}
                      {item.nota && (
                        <p className="whitespace-pre-wrap">
                          <span className="font-semibold">Notas:</span> {item.nota}
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </>
      )}
      {contacto && modo === "editar" && (
        <form onSubmit={guardar} className="space-y-4">
          <section className="space-y-3" aria-label="Editar relaciones">
            <h4 className="text-sm font-semibold">Relaciones</h4>
            <div className="flex flex-wrap gap-2">{relaciones.map((relacion) => { const otroId = relacion.id_origen === contacto.idContacto ? relacion.id_destino : relacion.id_origen; const otro = contactosDisponibles.find((item) => (item.idContacto || item.id_contacto) === otroId); return <span key={relacion.id_relacion} className="inline-flex items-center gap-2 rounded-full border border-border-line px-3 py-1 text-xs">{relacion.tipo}: {otro?.nombre || "Contacto"}<button type="button" disabled={ocupado} onClick={() => quitarRelacion(relacion.id_relacion)} aria-label={`Quitar relación ${relacion.tipo}`} className="font-bold text-red-700">×</button></span>; })}</div>
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <div ref={selectorRelacionRef} className="relative">
                {(() => {
                  const candidatos = contactosDisponibles.filter(
                    (item) =>
                      !relaciones.some((relacion) =>
                        [relacion.id_origen, relacion.id_destino].includes(
                          item.idContacto || item.id_contacto
                        )
                      )
                  );
                  const seleccionado = candidatos.find(
                    (item) =>
                      String(item.idContacto || item.id_contacto) ===
                      String(destinoRelacion)
                  );
                  const termino = busquedaRelacion.trim().toLowerCase();
                  const filtrados = termino
                    ? candidatos.filter((item) =>
                        (item.nombre || "Contacto sin nombre")
                          .toLowerCase()
                          .includes(termino)
                      )
                    : candidatos;
                  return (
                    <>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() =>
                          setSelectorRelacionAbierto((abierto) => !abierto)
                        }
                        aria-expanded={selectorRelacionAbierto}
                        aria-haspopup="listbox"
                        className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-border-line bg-bg-cream px-3 text-left text-sm text-bg-dark outline-none focus-visible:border-emerald-primary/70 focus-visible:ring-2 focus-visible:ring-emerald-primary/20 disabled:opacity-50"
                      >
                        <span
                          className={
                            seleccionado ? "truncate" : "truncate text-slate-text"
                          }
                        >
                          {seleccionado
                            ? seleccionado.nombre || "Contacto sin nombre"
                            : "Seleccionar contacto"}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-text transition-transform ${
                            selectorRelacionAbierto ? "rotate-180" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      {selectorRelacionAbierto && (
                        <div className="absolute left-0 right-0 z-20 mt-1 overflow-hidden rounded-xl border border-border-line bg-bg-cream shadow-lg">
                          <div className="flex items-center gap-2 border-b border-border-line/60 px-3 py-2">
                            <Search
                              className="h-4 w-4 shrink-0 text-slate-text"
                              aria-hidden="true"
                            />
                            <input
                              ref={inputBusquedaRelacionRef}
                              type="text"
                              value={busquedaRelacion}
                              onChange={(evento) =>
                                setBusquedaRelacion(evento.target.value)
                              }
                              placeholder="Buscar contacto..."
                              aria-label="Buscar contacto para relación"
                              className="w-full bg-transparent text-sm text-bg-dark outline-none placeholder:text-slate-text"
                            />
                          </div>
                          <ul
                            role="listbox"
                            className="max-h-48 overflow-y-auto py-1 text-sm"
                          >
                            {filtrados.length === 0 ? (
                              <li className="px-3 py-2 text-slate-text">
                                Sin resultados
                              </li>
                            ) : (
                              filtrados.map((item) => {
                                const id = item.idContacto || item.id_contacto;
                                const activo =
                                  String(id) === String(destinoRelacion);
                                return (
                                  <li key={id} role="option" aria-selected={activo}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setDestinoRelacion(String(id));
                                        setSelectorRelacionAbierto(false);
                                        setBusquedaRelacion("");
                                      }}
                                      className={`w-full px-3 py-2 text-left transition-colors hover:bg-emerald-primary/10 ${
                                        activo
                                          ? "bg-emerald-primary/15 font-semibold text-emerald-primary"
                                          : "text-bg-dark"
                                      }`}
                                    >
                                      {item.nombre || "Contacto sin nombre"}
                                    </button>
                                  </li>
                                );
                              })
                            )}
                          </ul>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
              <input value={tipoRelacion} onChange={(evento) => setTipoRelacion(evento.target.value)} maxLength={40} placeholder="Tipo de relación" className="min-h-10 rounded-xl border border-border-line px-3" disabled={ocupado} />
              <button type="button" onClick={agregarRelacion} disabled={ocupado || !destinoRelacion || !tipoRelacion.trim()} className="min-h-10 rounded-xl bg-emerald-primary px-3 text-sm font-semibold text-white disabled:opacity-50">Agregar</button>
            </div>
          </section>
          {[
            ["nombre", "Nombre", "Nombre del contacto"],
            ["telefono", "Teléfono", "Número de teléfono"],
            ["correo", "Correo electrónico", "correo@ejemplo.com"],
          ].map(([campo, etiqueta, placeholder]) => (
            <label key={campo} className="block text-sm font-medium">
              {etiqueta}
              {campo === "telefono" ? (
                <div className="mt-1.5">
                  <TelefonosInput
                    id="editar-contacto-telefono"
                    valor={valores.telefono}
                    alCambiar={(nuevoValor) =>
                      actualizarCampo("telefono", nuevoValor)
                    }
                    deshabilitado={ocupado}
                    className="w-full rounded-xl border border-border-line/60 bg-bg-cream px-3.5 py-3 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary/70 focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
                  />
                </div>
              ) : campo === "correo" ? (
                <div className="mt-1.5">
                  <CorreosInput
                    id="editar-contacto-correo"
                    valor={valores.correo}
                    alCambiar={(nuevoValor) =>
                      actualizarCampo("correo", nuevoValor)
                    }
                    deshabilitado={ocupado}
                    className="w-full rounded-xl border border-border-line/60 bg-bg-cream px-3.5 py-3 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary/70 focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
                  />
                </div>
              ) : (
                <input
                  required={campo === "nombre"}
                  type={campo === "correo" ? "email" : "text"}
                  maxLength={{ nombre: 100, correo: 254 }[campo]}
                  value={valores[campo]}
                  placeholder={placeholder}
                  onChange={(evento) =>
                    actualizarCampo(campo, evento.target.value)
                  }
                  disabled={ocupado}
                  className="mt-1.5 w-full rounded-xl border border-border-line/60 bg-bg-cream px-3.5 py-3 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary/70 focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
                />
              )}
            </label>
          ))}
          <label className="block text-sm font-medium">
            Cargo
            <input
              maxLength={150}
              value={valores.cargo}
              placeholder="Cargo o puesto"
              onChange={(evento) =>
                actualizarCampo("cargo", evento.target.value)
              }
              disabled={ocupado}
              className="mt-1.5 w-full rounded-xl border border-border-line/60 bg-bg-cream px-3.5 py-3 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary/70 focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
            />
          </label>
          <label className="block text-sm font-medium">
            Empresa
            <input
              maxLength={150}
              value={valores.empresa}
              placeholder="Nombre de la empresa"
              onChange={(evento) =>
                actualizarCampo("empresa", evento.target.value)
              }
              disabled={ocupado}
              className="mt-1.5 w-full rounded-xl border border-border-line/60 bg-bg-cream px-3.5 py-3 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary/70 focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
            />
          </label>
          <label className="block text-sm font-medium">
            Notas
            <textarea
              maxLength={1000}
              rows={3}
              value={valores.notas}
              placeholder="Añade notas sobre este contacto"
              onChange={(evento) =>
                actualizarCampo("notas", evento.target.value)
              }
              disabled={ocupado}
              className="mt-1.5 w-full resize-y rounded-xl border border-border-line/60 bg-bg-cream px-3.5 py-3 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary/70 focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
            />
          </label>
          <label className="block text-sm font-medium">
            Imagen desde URL
            <input
              type="url"
              maxLength={2048}
              value={valores.foto_url}
              placeholder="https://ejemplo.com/foto.jpg"
              onChange={(evento) => actualizarCampo("foto_url", evento.target.value)}
              disabled={ocupado}
              className="mt-1.5 w-full rounded-xl border border-border-line/60 bg-bg-cream px-3.5 py-3 text-sm text-bg-dark outline-none placeholder:text-slate-text focus:border-emerald-primary/70 focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50"
            />
          </label>
          <AlertaGlobal
            tipo="error"
            mensaje={error}
            idBase="DetalleContactoModal-error"
          />
          <div className="flex justify-end gap-2 border-t border-border-line/30 pt-4">
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setModo("detalle")}
              className="min-h-10 rounded-xl border border-border-line px-4 text-sm font-medium transition-colors hover:bg-bg-cream"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={ocupado}
              className="min-h-10 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-bg-cream transition-colors hover:bg-emerald-hover disabled:opacity-50"
            >
              {ocupado ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      )}
      {contacto && modo === "eliminar" && (
        <div>
          <p className="mb-4">
            ¿Eliminar definitivamente el contacto de{" "}
            <strong>{contacto.nombre}</strong>? Esta acción no se puede
            deshacer.
          </p>
          <AlertaGlobal
            tipo="error"
            mensaje={error}
            idBase="DetalleContactoModal-error"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setModo("detalle")}
              className="min-h-10 rounded-xl border border-border-line px-4 text-sm font-medium hover:bg-bg-cream"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={eliminar}
              className="min-h-10 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {ocupado ? "Eliminando…" : "Eliminar definitivamente"}
            </button>
          </div>
        </div>
      )}
      {contacto && modo === "compartir" && (
        <div>
          {selectorCompartirAbierto ? (
            <section aria-label="Elegir app para compartir" className="rounded-2xl border border-border-line/50 bg-white/5 p-4">
              <p className="mb-3 text-sm font-semibold">Donde quieres compartir el contacto?</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => compartirEn("WhatsApp", `https://wa.me/?text=${encodeURIComponent(mensajeCompartir)}`)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-line/50 px-4 text-sm font-medium hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp
                </button>
                <button type="button" onClick={() => compartirEn("Telegram", `https://t.me/share/url?text=${encodeURIComponent(mensajeCompartir)}`)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-line/50 px-4 text-sm font-medium hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  <Send className="h-4 w-4" aria-hidden="true" />Telegram
                </button>
                <button type="button" onClick={compartirConOtrasApps} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-line/50 px-4 text-sm font-medium hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  <Share2 className="h-4 w-4" aria-hidden="true" />Otras apps
                </button>
                <button type="button" onClick={() => { setSelectorCompartirAbierto(false); setModo("detalle"); }} className="min-h-11 rounded-xl px-4 text-sm text-slate-text hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  Cancelar
                </button>
              </div>
            </section>
          ) : (
            <div className="flex justify-end">
              <button type="button" onClick={() => { setAvisoCompartir(""); setSelectorCompartirAbierto(true); }} className="min-h-10 rounded-xl border border-border-line/50 px-4 text-sm font-medium hover:bg-white/10">
                Compartir con otra app
              </button>
            </div>
          )}
          {avisoCompartir && <p role="status" className="mt-3 text-right text-sm text-slate-text">{avisoCompartir}</p>}
        </div>
      )}
    </ModalDetalleRegistro>
  );
}
