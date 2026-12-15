/**
 * @uso        Selector de medio de pago con lista desplegable debajo del disparador, con el mismo patrón visual que SelectorFecha
 * @funciones  SelectorMedioPago({ id, value, onChange, opciones, alCrear, placeholder, className })
 * @datos      value y opciones son textos de catalogo_valores; alCrear(nombre) registra uno nuevo y devuelve su nombre
 * @eventos    Clic en el disparador, filtrado por texto, selección de opción, creación de medio, Escape y clic exterior
 * @estados    abierto, filtro, creando, errorCreacion
 * @usadoPor   ModalCrearMovimientoContable
 */
import { useEffect, useRef, useState } from "react";
import { Check, Wallet } from "lucide-react";

const normalizar = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export default function SelectorMedioPago({
  id = "selector-medio-pago",
  value = "",
  onChange,
  opciones = [],
  alCrear,
  entidad = "medio de pago",
  placeholder,
  permitirVacio = true,
  disabled = false,
  className = "",
}) {
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState("");
  const [creando, setCreando] = useState(false);
  const [errorCreacion, setErrorCreacion] = useState("");
  const contenedorRef = useRef(null);
  const disparadorRef = useRef(null);
  const primeraOpcionRef = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    const alPulsarFuera = (evento) => {
      if (!contenedorRef.current?.contains(evento.target)) setAbierto(false);
    };
    document.addEventListener("mousedown", alPulsarFuera);
    return () => document.removeEventListener("mousedown", alPulsarFuera);
  }, [abierto]);

  useEffect(() => {
    if (abierto) primeraOpcionRef.current?.focus();
  }, [abierto]);

  const cerrarYDevolverFoco = () => {
    setAbierto(false);
    setFiltro("");
    setErrorCreacion("");
    disparadorRef.current?.focus();
  };

  const elegir = (medio) => {
    onChange?.(medio);
    cerrarYDevolverFoco();
  };

  const crearYUsar = async () => {
    const nombre = filtro.trim();
    if (!nombre || !alCrear) return;
    setCreando(true);
    setErrorCreacion("");
    try {
      const creado = await alCrear(nombre);
      elegir(creado || nombre);
    } catch (error) {
      setErrorCreacion(error?.message || `No se pudo registrar ${entidad}.`);
    } finally {
      setCreando(false);
    }
  };

  const manejarEscape = (evento) => {
    if (evento.key !== "Escape") return;
    evento.preventDefault();
    evento.stopPropagation();
    cerrarYDevolverFoco();
  };

  const textoFiltro = normalizar(filtro);
  const opcionesFiltradas = textoFiltro
    ? opciones.filter((medio) => normalizar(medio).includes(textoFiltro))
    : opciones;
  const sinCoincidencias = Boolean(textoFiltro) && opcionesFiltradas.length === 0;

  return (
    <div ref={contenedorRef} className={`relative ${className}`}>
      <button
        ref={disparadorRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        disabled={disabled}
        onClick={() => setAbierto((actual) => !actual)}
        onKeyDown={(evento) => abierto && manejarEscape(evento)}
        className="mt-1 flex min-h-11 w-full items-center gap-2 rounded-xl border border-border-line bg-white px-3 text-left text-bg-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
      >
        <Wallet
          className="h-5 w-5 shrink-0 text-emerald-primary"
          aria-hidden="true"
        />
        <span className={value ? "" : "text-slate-text"}>
          {value || placeholder || `Selecciona ${entidad}`}
        </span>
      </button>

      {abierto && (
        <div
          role="dialog"
          aria-label={`Elegir ${entidad}`}
          onKeyDown={manejarEscape}
          className="absolute left-0 top-full z-20 mt-2 max-h-64 w-full overflow-y-auto rounded-2xl border border-border-line bg-white p-2 shadow-xl"
        >
          <input
            aria-label={`Buscar ${entidad}`}
            maxLength={100}
            placeholder={`Busca o escribe ${entidad}`}
            value={filtro}
            onChange={(evento) => setFiltro(evento.target.value)}
            onKeyDown={(evento) => {
              if (evento.key === "Enter" && sinCoincidencias) {
                evento.preventDefault();
                crearYUsar();
              }
            }}
            className="min-h-10 w-full rounded-xl border border-border-line bg-white px-3 text-sm placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
          />

          {permitirVacio && (
            <button
              ref={primeraOpcionRef}
              type="button"
              aria-pressed={!value}
              onClick={() => elegir("")}
              className="mt-2 flex min-h-10 w-full items-center rounded-xl px-3 text-left text-sm text-bg-dark hover:bg-bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              Sin {entidad}
            </button>
          )}

          {opcionesFiltradas.map((medio, indice) => {
            const seleccionado = value === medio;
            return (
              <button
                key={medio}
                ref={!permitirVacio && indice === 0 ? primeraOpcionRef : undefined}
                type="button"
                aria-pressed={seleccionado}
                onClick={() => elegir(medio)}
                className={`flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-sm hover:bg-bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary ${
                  seleccionado ? "font-semibold text-emerald-primary" : "text-bg-dark"
                }`}
              >
                {seleccionado && (
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{medio}</span>
              </button>
            );
          })}

          {sinCoincidencias && (
            <button
              type="button"
              disabled={creando || !alCrear}
              onClick={crearYUsar}
              className="mt-2 flex min-h-10 w-full items-center rounded-xl bg-emerald-primary px-3 text-left text-sm font-medium text-white hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"
            >
              {creando ? "Registrando…" : `Usar «${filtro.trim()}»`}
            </button>
          )}

          {errorCreacion && (
            <p role="alert" className="px-3 py-2 text-sm text-red-700">
              {errorCreacion}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export { SelectorMedioPago as SelectorCatalogo };
