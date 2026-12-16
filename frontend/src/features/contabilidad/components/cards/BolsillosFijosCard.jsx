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
    tipo: "INGRESO",
    etiqueta: "Ingresos",
    tono: "text-emerald-primary",
    fondo: "bg-bg-cream text-emerald-primary",
    Icono: ArrowUpRight,
  },
  {
    nombre: "Gastos",
    tipo: "GASTO",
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
  const ahorros =
    Number(
      resumenMensual?.ahorros ??
        resumenMensual?.ahorro ??
        resumenMensual?.totalAhorros ??
        resumenMensual?.ahorrado,
    ) || 0;
  const balance = ingresos - gastos - ahorros;
  const tonoBalance =
    balance === 0
      ? "text-white"
      : balance < 0
        ? "text-cat-expense"
        : "text-emerald-primary";

  return (
    <Card
      como="article"
      aria-label="Bolsillos fijos"
      className="overflow-hidden p-3 sm:p-5"
    >
      <div className="grid min-w-0 grid-cols-3 items-center gap-2 sm:gap-4">
        {mitades.map((mitad) => {
          const bolsillo = fijos.find(
            (fijo) =>
              String(fijo?.nombre || "").trim().toLocaleLowerCase() ===
              mitad.nombre.toLocaleLowerCase(),
          );
          const total = mitad.nombre === "Ingresos" ? ingresos : gastos;

          return (
            <button
              key={mitad.nombre}
              type="button"
              disabled={cargando}
              onClick={(evento) => alDetalle(bolsillo || { nombre: mitad.nombre, tipo: mitad.tipo }, evento)}
              aria-label={`Ver detalles de ${mitad.etiqueta}`}
              className={`flex min-w-0 items-center gap-2 rounded-lg text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-60 max-[480px]:flex-col max-[480px]:items-center max-[480px]:gap-1 max-[480px]:text-center sm:gap-3 ${mitad.nombre === "Gastos" ? "hover:bg-red-500/10" : "hover:bg-emerald-primary/10"}`}
            >
              <span
                className={`resumen-valor grid h-8 w-8 shrink-0 place-items-center rounded-xl sm:h-10 sm:w-10 ${mitad.fondo}`}
              >
                <mitad.Icono className="resumen-valor h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-xs font-medium text-slate-text sm:text-sm">
                  {mitad.etiqueta}
                </span>
                <span
                  className={`resumen-valor whitespace-nowrap font-display text-xs font-semibold tabular-nums sm:text-lg ${mitad.tono}`}
                >
                  {cargando ? "—" : formatoMoneda.format(total)}
                </span>
                <span className="invisible truncate text-[11px] font-medium sm:text-xs" aria-hidden="true">
                  Ahorro: —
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
          className="flex min-w-0 items-center gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-60 max-[480px]:flex-col max-[480px]:items-center max-[480px]:gap-1 max-[480px]:text-center sm:gap-3"
        >
          <span className={`resumen-valor grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-bg-cream sm:h-10 sm:w-10 ${tonoBalance}`}>
            <Scale className="resumen-valor h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-xs font-medium text-slate-text sm:text-sm">Balance</span>
            <span
              className={`resumen-valor whitespace-nowrap font-display text-xs font-semibold tabular-nums sm:text-lg ${tonoBalance}`}
              data-testid="balance-mes"
            >
              {cargando ? "—" : formatoMoneda.format(Math.abs(balance))}
            </span>
            <span className="truncate text-[11px] font-medium text-slate-text sm:text-xs">
              Ahorro:{" "}
              <span className="font-semibold tabular-nums text-cat-income">
                {cargando ? "—" : formatoMoneda.format(ahorros)}
              </span>
            </span>
          </span>
        </button>
      </div>
    </Card>
  );
}
