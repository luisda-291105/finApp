/**
 * @uso        Estados de carga, error, vacío y contenido de bolsillos
 * @funciones  BolsillosContablesCondiciones({ bolsillos, ..., alAbrirBolsillo, disparadorBolsilloRef })
 * @datos      Recibe el estado de consulta y los datos para la cuadrícula
 * @eventos    Reenvía la apertura del detalle de cada bolsillo y abre el modal de nuevo bolsillo
 * @estados    Ninguno
 * @usadoPor   ContabilidadPage
 */
import { CreditCard, Landmark, Plus, UsersRound, Wallet } from "lucide-react";
import { useRef, useState } from "react";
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
  const disparadorSeccionRef = useRef(null);
  const bolsillosFijos = bolsillos.filter(esBolsilloFijo);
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
      {!cargandoBolsillos && bolsillos.length > 0 && (
        <BolsillosContablesCards
          bolsillos={bolsillos}
          resumenes={resumenes}
          cargandoResumenes={cargandoResumenes}
          errorResumenes={errorResumenes}
          alAbrirDetalle={alAbrirDetalle}
        />
      )}
      <ModalDetalleRegistro
        abierto={Boolean(seccionActual && seccionActual.id !== "terceros")}
        titulo={seccionActual?.etiqueta || "Sección contable"}
        triggerRef={disparadorSeccionRef}
        alCerrar={() => setSeccionAbierta(null)}
        ancho="max-w-2xl"
      >
        {seccionAbierta !== "tarjeta" && seccionAbierta !== "terceros" && (
          <div className="mb-4 flex justify-end">
            <button
              type="button"
              aria-label={`Agregar ${seccionActual?.etiqueta || "elemento"}`}
              disabled={seccionAbierta === "cuentas"}
              onClick={(evento) => {
                if (seccionAbierta === "bolsillos") {
                  setSeccionAbierta(null);
                  alAbrirBolsillo(evento);
                }
              }}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-emerald-primary px-4 py-2 text-sm font-semibold text-emerald-primary transition-colors hover:bg-emerald-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
        {seccionAbierta === "tarjeta" ? (
          <TarjetasPage compacto />
        ) : seccionAbierta === "bolsillos" ? (
          <BolsillosContablesCards
            bolsillos={bolsillos}
            resumenes={resumenes}
            cargandoResumenes={cargandoResumenes}
            errorResumenes={errorResumenes}
            alAbrirDetalle={(bolsillo, evento) => {
              setSeccionAbierta(null);
              alAbrirDetalle(bolsillo, evento);
            }}
          />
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
