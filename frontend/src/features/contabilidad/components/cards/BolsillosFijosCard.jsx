/**
 * @uso        Resumen horizontal de ingresos, gastos y balance mensual
 * @funciones  BolsillosFijosCard({ fijos, resumenMensual, cargando, alDetalle, alBalance })
 * @datos      Recibe los bolsillos fijos y el resumen mensual contable
 * @eventos    Abre el detalle de ingresos, gastos o balance
 * @estados    Ninguno
 * @usadoPor   BolsillosContablesCondiciones
 */
import { ArrowDownLeft, ArrowUpRight, Scale } from "lucide-react";
import { Card } from "../../../../components/ui";
import { formatoMoneda } from "../../utils/contabilidadHelpers";

const mitades = [
  {
    nombre: "Ingresos",
    etiqueta: "Ingresos",
    tono: "text-emerald-primary",
    fondo: "bg-bg-cream text-emerald-primary",
    Icono: ArrowUpRight,
  },
  {
    nombre: "Gastos",
    etiqueta: "Gastos",
    tono: "text-cat-expense",
    fondo: "bg-bg-cream text-cat-expense",
    Icono: ArrowDownLeft,
  },
];

/** Muestra los tres indicadores en una sola fila horizontal, sin paneles internos. */
export default function BolsillosFijosCard({
  fijos = [],
  resumenMensual = {},
  cargando = false,
  alDetalle,
  alBalance,
}) {
  const ingresos = Number(resumenMensual?.ingresos) || 0;
  const gastos = Number(resumenMensual?.gastos) || 0;
  const balance = ingresos - gastos;
  const balanceNegativo = balance < 0;

  return (
    <Card
      como="article"
      aria-label="Bolsillos fijos"
      className="overflow-x-auto p-5"
    >
      <div className="flex min-w-[34rem] items-center justify-between gap-6">
        {mitades.map((mitad) => {
          const bolsillo = fijos.find((fijo) => fijo.nombre === mitad.nombre);
          const total = mitad.nombre === "Ingresos" ? ingresos : gastos;

          return (
            <button
              key={mitad.nombre}
              type="button"
              disabled={!bolsillo || cargando}
              onClick={(evento) => bolsillo && alDetalle(bolsillo, evento)}
              aria-label={`Ver detalles de ${mitad.etiqueta}`}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${mitad.fondo}`}
              >
                <mitad.Icono className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-sm font-medium text-slate-text">
                  {mitad.etiqueta}
                </span>
                <span
                  className={`font-display text-lg font-semibold tabular-nums ${mitad.tono}`}
                >
                  {cargando ? "—" : formatoMoneda.format(total)}
                </span>
              </span>
            </button>
          );
        })}
        <button
          type="button"
          disabled={cargando}
          onClick={alBalance}
          aria-label="Ver detalle del balance del mes"
          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-800 text-white">
            <Scale className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-medium text-slate-text">Balance</span>
            <span
              className={`font-display text-lg font-semibold tabular-nums ${balanceNegativo ? "text-cat-expense" : "text-emerald-primary"}`}
              data-testid="balance-mes"
            >
              {cargando ? "—" : formatoMoneda.format(balance)}
            </span>
          </span>
        </button>
      </div>
    </Card>
  );
}
