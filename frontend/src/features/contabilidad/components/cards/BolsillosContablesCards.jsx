/**
 * @uso        Cuadrícula de tarjetas de bolsillos propios
 * @funciones  BolsillosContablesCards({ bolsillos, ... })
 * @datos      Recibe bolsillos, resúmenes y el total mensual para presentarlos
 * @eventos    Abre el detalle del bolsillo seleccionado o el desglose del balance mensual
 * @estados    Ninguno
 * @usadoPor   BolsillosContablesCondiciones
 */
import BolsilloCard from "./BolsilloCard";
import { esBolsilloFijo } from "../../utils/contabilidadHelpers";

/** Presenta las tarjetas de bolsillos propios; los fijos tienen su resumen separado. */
export default function BolsillosContablesCards({
  bolsillos,
  resumenes,
  cargandoResumenes,
  errorResumenes,
  alAbrirDetalle,
}) {
  const propios = bolsillos.filter((bolsillo) => !esBolsilloFijo(bolsillo));

  if (propios.length === 0) {
    return (
      <p className="rounded-xl border border-border-line/50 bg-bg-cream/60 p-5 text-center text-sm text-slate-text">
        Aún no has creado bolsillos. Usa el botón + para agregar uno.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {propios.map((bolsillo) => (
        <BolsilloCard
          key={bolsillo.idBolsillo}
          bolsillo={bolsillo}
          resumen={resumenes[bolsillo.idBolsillo]}
          cargandoResumen={cargandoResumenes}
          errorResumen={errorResumenes}
          onDetalle={(evento) => alAbrirDetalle(bolsillo, evento)}
        />
      ))}
    </div>
  );
}
