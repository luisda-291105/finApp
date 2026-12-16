/**
 * @uso        Estados de carga, error, vacío y contenido de bolsillos
 * @funciones  BolsillosContablesCondiciones({ bolsillos, ..., alAbrirBolsillo, disparadorBolsilloRef })
 * @datos      Recibe el estado de consulta y los datos para la cuadrícula
 * @eventos    Reenvía la apertura del detalle de cada bolsillo y abre el modal de nuevo bolsillo
 * @estados    Ninguno
 * @usadoPor   ContabilidadPage
 */
import { CreditCard, Landmark, Plus, UsersRound, Wallet } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Card } from "../../../../components/ui";
import ModalDetalleRegistro from "../../../../components/domain/modales/ModalDetalleRegistro";
import BolsillosContablesCards from "../cards/BolsillosContablesCards";
import BolsillosFijosCard from "../cards/BolsillosFijosCard";
import TercerosModal from "../modals/TercerosModal";
import TarjetasPage from "../../tarjetas/pages/TarjetasPage";
import { esBolsilloFijo } from "../../utils/contabilidadHelpers";
import { AlertaGlobal } from "../../../../features/error";

const seccionesContables = [
  { id: "tarjeta", etiqueta: "Tarjetas", Icono: CreditCard },
  { id: "cuentas", etiqueta: "Cuentas", Icono: Landmark },
  { id: "bolsillos", etiqueta: "Bolsillos", Icono: Wallet },
  { id: "terceros", etiqueta: "Terceros", Icono: UsersRound },
];

/** Sección de bolsillos que decide qué estado visible presentar. */
export default function BolsillosContablesCondiciones({
  bolsillos,
  cargandoBolsillos,
  errorBolsillos,
  resumenes,
  resumenMensual,
  cargandoResumenes,
  cargandoResumenMensual,
  errorResumenes,
  alAbrirDetalle,
  alAbrirBalance,
  alAbrirBolsillo,
  terceros = [],
  alCrearTercero,
  alActualizarTercero,
  alEliminarTercero,
}) {
  const [seccionAbierta, setSeccionAbierta] = useState(null);
  const [busquedaBolsillo, setBusquedaBolsillo] = useState("");
  const disparadorSeccionRef = useRef(null);
  const bolsillosFijos = bolsillos.filter(esBolsilloFijo);
  const bolsillosPropios = useMemo(
    () => bolsillos.filter((bolsillo) => !esBolsilloFijo(bolsillo)),
    [bolsillos],
  );
  const bolsillosFiltrados = useMemo(() => {
    const normalizar = (valor) => String(valor || "")
      .toLocaleLowerCase("es")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    const termino = normalizar(busquedaBolsillo.trim());
    if (!termino) return bolsillosPropios;
    return bolsillosPropios.filter((bolsillo) =>
      [bolsillo.nombre, bolsillo.tipo, bolsillo.contraparte, bolsillo.acreedor]
        .some((valor) => normalizar(valor).includes(termino)),
    );
  }, [bolsillosPropios, busquedaBolsillo]);
  const seccionActual = seccionesContables.find(
    (seccion) => seccion.id === seccionAbierta,
  );

  return (
    <section aria-label="Bolsillos" className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="bolsillos-contables-titulo"
            className="font-display text-xl font-semibold text-bg-dark"
          >
            Resumen financiero
          </h2>
        </div>
      </div>
      <AlertaGlobal
        tipo="error"
        mensaje={errorBolsillos}
        idBase="BolsillosContablesCondiciones-errorBolsillos"
      />
      {cargandoBolsillos && (
        <p role="status" className="text-sm text-slate-text">
          Cargando bolsillos…
        </p>
      )}
      {!cargandoBolsillos && (
        <BolsillosFijosCard
          fijos={bolsillosFijos}
          resumenMensual={resumenMensual}
          cargando={cargandoResumenMensual}
          alDetalle={alAbrirDetalle}
          alBalance={alAbrirBalance}
        />
      )}
      {!cargandoBolsillos && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {seccionesContables.map(({ id, etiqueta, Icono }) => (
            <button
              key={id}
              ref={id === "tarjeta" ? disparadorSeccionRef : undefined}
              type="button"
              onClick={(evento) => {
                disparadorSeccionRef.current = evento.currentTarget;
                setBusquedaBolsillo("");
                setSeccionAbierta(id);
              }}
              className={`flex min-h-24 items-center justify-between gap-3 rounded-2xl border border-border-line/50 bg-bg-cream/60 p-5 text-left text-bg-dark shadow-sm transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary ${
                id === "bolsillos" ? "hover-azul" : ""
              }`}
            >
              <span className="font-display text-lg font-semibold">{etiqueta}</span>
              <Icono className="h-5 w-5 shrink-0 text-emerald-primary" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      <ModalDetalleRegistro
        abierto={Boolean(seccionActual && seccionActual.id !== "terceros")}
        titulo={seccionActual?.etiqueta || "Sección contable"}
        triggerRef={disparadorSeccionRef}
        alCerrar={() => setSeccionAbierta(null)}
        ancho="max-w-2xl"
        contenidoEncabezado={seccionAbierta === "bolsillos" ? (
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
            {bolsillosPropios.length > 0 && (
              <input
                type="search"
                aria-label="Buscar bolsillos"
                value={busquedaBolsillo}
                onChange={(evento) => setBusquedaBolsillo(evento.target.value)}
                placeholder="Buscar"
                className="min-h-10 min-w-0 w-28 flex-1 rounded-xl border border-border-line bg-bg-cream px-3 text-sm outline-none placeholder:text-slate-text focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20 sm:w-48 sm:flex-none"
              />
            )}
            <button
              type="button"
              aria-label="Agregar bolsillos"
              onClick={(evento) => {
                setSeccionAbierta(null);
                alAbrirBolsillo(evento);
              }}
              className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-primary px-3 text-sm font-semibold text-emerald-primary transition-colors hover:bg-emerald-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      >
        {seccionAbierta !== "tarjeta" && seccionAbierta !== "terceros" && seccionAbierta !== "bolsillos" && (
          <div className="mb-4 flex justify-end">
            <button
              type="button"
              aria-label={`Agregar ${seccionActual?.etiqueta || "elemento"}`}
              disabled={seccionAbierta === "cuentas"}
              onClick={() => {}}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-emerald-primary px-4 py-2 text-sm font-semibold text-emerald-primary transition-colors hover:bg-emerald-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
        {seccionAbierta === "tarjeta" ? (
          <TarjetasPage compacto />
        ) : seccionAbierta === "bolsillos" ? (
          <>
            {bolsillosFiltrados.length > 0 ? (
              <BolsillosContablesCards
                bolsillos={bolsillosFiltrados}
                resumenes={resumenes}
                cargandoResumenes={cargandoResumenes}
                errorResumenes={errorResumenes}
                alAbrirDetalle={(bolsillo, evento) => {
                  setSeccionAbierta(null);
                  alAbrirDetalle(bolsillo, evento);
                }}
              />
            ) : bolsillosPropios.length > 0 ? (
              <p className="rounded-xl border border-border-line/50 bg-bg-cream/60 p-5 text-center text-sm text-slate-text">
                No se encontraron bolsillos para “{busquedaBolsillo.trim()}”.
              </p>
            ) : (
              <BolsillosContablesCards
                bolsillos={bolsillos}
                resumenes={resumenes}
                cargandoResumenes={cargandoResumenes}
                errorResumenes={errorResumenes}
                alAbrirDetalle={alAbrirDetalle}
              />
            )}
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }, (_, indice) => (
              <Card
                key={`${seccionAbierta}-${indice}`}
                aria-label={`${seccionActual?.etiqueta || "Sección"} ${indice + 1}`}
                className="aspect-square min-h-24 p-3"
              >
                <span className="sr-only">
                  Espacio de elemento {indice + 1}
                </span>
              </Card>
            ))}
          </div>
        )}
      </ModalDetalleRegistro>
      <TercerosModal
        abierto={seccionAbierta === "terceros"}
        terceros={terceros}
        triggerRef={disparadorSeccionRef}
        alCerrar={() => setSeccionAbierta(null)}
        alCrear={alCrearTercero}
        alActualizar={alActualizarTercero}
        alEliminar={alEliminarTercero}
      />
    </section>
  );
}
