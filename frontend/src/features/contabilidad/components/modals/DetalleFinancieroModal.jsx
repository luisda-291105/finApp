import { useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Scale } from "lucide-react";
import ModalDetalleRegistro from "../../../../components/domain/modales/ModalDetalleRegistro";
import { listarMovimientos } from "../../services/movimientosService";
import { claveMesMovimiento, etiquetaMesMovimiento, formatoFecha, formatoMoneda } from "../../utils/contabilidadHelpers";
import { useMesActual } from "../../hooks/useMesActual";

const listaDe = (respuesta) => Array.isArray(respuesta)
  ? respuesta
  : respuesta?.datos || respuesta?.data || respuesta?.content || [];

const esConfirmado = (movimiento) =>
  String(movimiento?.estadoRevision || "").toUpperCase() !== "POR_REVISAR" &&
  movimiento?.anulado !== true;
const esIngreso = (movimiento) => String(movimiento?.tipo || "").toUpperCase() === "INGRESO";
const esGasto = (movimiento) => ["GASTO", "TRANSFERENCIA"].includes(String(movimiento?.tipo || "").toUpperCase());
const esAhorro = (movimiento) => String(movimiento?.tipo || "").toUpperCase() === "AHORRO";

export default function DetalleFinancieroModal({ tipo, triggerRef, alCerrar }) {
  const [movimientos, setMovimientos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [vista, setVista] = useState("periodo");
  const [periodoSeleccionado, setPeriodoSeleccionado] = useState("");
  const mesActual = useMesActual();
  const anioActual = mesActual.slice(0, 4);
  const esBalance = tipo === "BALANCE";
  const icono = esBalance ? Scale : tipo === "INGRESO" ? ArrowUpRight : ArrowDownLeft;
  const iconoIngreso = esBalance || tipo === "INGRESO";
  const tonoIcono = iconoIngreso ? "text-emerald-primary" : "text-cat-expense";
  const fondoIcono = iconoIngreso ? "bg-emerald-primary/10" : "bg-cat-expense/10";
  const titulo = esBalance ? "Detalle del balance" : tipo === "INGRESO" ? "Detalle de ingresos" : "Detalle de gastos";

  useEffect(() => {
    setVista("periodo");
    setPeriodoSeleccionado(mesActual);
  }, [tipo, mesActual]);

  useEffect(() => {
    if (!tipo) return undefined;
    let vigente = true;
    setCargando(true);
    setError("");
    listarMovimientos(null, "TODOS")
      .then((respuesta) => {
        if (vigente) setMovimientos(listaDe(respuesta).filter(esConfirmado));
      })
      .catch((fallo) => {
        if (vigente) setError(fallo?.message || "No se pudieron cargar los movimientos.");
      })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [tipo]);

  const aplican = useMemo(() => movimientos.filter((movimiento) =>
    esBalance ? esIngreso(movimiento) || esGasto(movimiento) || esAhorro(movimiento)
      : tipo === "INGRESO" ? esIngreso(movimiento) : esGasto(movimiento)), [movimientos, tipo, esBalance]);
  const porMes = useMemo(() => {
    const grupos = new Map();
    aplican.forEach((movimiento) => {
      const mes = claveMesMovimiento(movimiento.fecha);
      if (mes === "sin-fecha") return;
      if (!grupos.has(mes)) grupos.set(mes, []);
      grupos.get(mes).push(movimiento);
    });
    return grupos;
  }, [aplican]);
  const mesesDelAnio = useMemo(() => Array.from(
    { length: Number(mesActual.slice(5, 7)) || 1 },
    (_, indice) => `${anioActual}-${String(indice + 1).padStart(2, "0")}`,
  ).reverse(), [anioActual, mesActual]);
  const aniosAnteriores = useMemo(() => [...new Set([...porMes.keys()]
    .map((mes) => mes.slice(0, 4)).filter((anio) => anio < anioActual))]
    .sort((a, b) => b.localeCompare(a)), [porMes, anioActual]);
  const movimientosDelPeriodo = porMes.get(periodoSeleccionado) || [];
  const ingresos = movimientosDelPeriodo.filter(esIngreso).reduce((suma, movimiento) => suma + (Number(movimiento.monto) || 0), 0);
  const gastos = movimientosDelPeriodo.filter(esGasto).reduce((suma, movimiento) => suma + (Number(movimiento.monto) || 0), 0);
  const ahorros = movimientosDelPeriodo.filter(esAhorro).reduce((suma, movimiento) => suma + (Number(movimiento.monto) || 0), 0);
  const total = esBalance ? ingresos - gastos - ahorros : tipo === "INGRESO" ? ingresos : gastos;
  const totalMes = (mes) => (porMes.get(mes) || []).reduce((suma, movimiento) => {
    const monto = Number(movimiento.monto) || 0;
    if (esBalance) return suma + (esIngreso(movimiento) ? monto : esGasto(movimiento) || esAhorro(movimiento) ? -monto : 0);
    return suma + monto;
  }, 0);
  const seleccionarMes = (mes) => {
    setPeriodoSeleccionado(mes);
    setVista("periodo");
  };

  const totalClase = esBalance && total === 0
    ? "text-white"
    : total < 0 || tipo === "GASTO"
      ? "text-cat-expense"
      : "text-emerald-primary";
  const montoMovimiento = (movimiento) => {
    const valor = Number(movimiento.monto) || 0;
    if (esBalance && (esGasto(movimiento) || esAhorro(movimiento))) return -valor;
    return valor;
  };

  return (
    <ModalDetalleRegistro abierto={Boolean(tipo)} titulo={titulo} triggerRef={triggerRef} alCerrar={alCerrar} ancho="max-w-3xl" icono={icono} tonoIcono={tonoIcono} fondoIcono={fondoIcono}>
      <div className="space-y-4">
        <div className={`rounded-2xl border border-border-line/40 p-4 ${esBalance && totalMes(mesActual) === 0 ? "bg-slate-800" : "bg-bg-cream/60"}`}>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-text">Periodo actual</p>
          <p className={`mt-1 text-sm font-semibold capitalize ${esBalance && totalMes(mesActual) === 0 ? "text-white" : "text-bg-dark"}`}>{etiquetaMesMovimiento(mesActual)}</p>
          <p className={`mt-2 font-display text-3xl font-semibold tabular-nums ${esBalance && totalMes(mesActual) === 0 ? "text-white" : tipo === "GASTO" || (esBalance && totalMes(mesActual) < 0) ? "text-cat-expense" : "text-emerald-primary"}`}>
            {formatoMoneda.format(totalMes(mesActual))}
          </p>
          {esBalance && <p className="mt-1 text-xs text-slate-text">Ingresos menos gastos y ahorros confirmados</p>}
        </div>

        <div role="tablist" aria-label="Periodos del detalle" className="grid grid-cols-3 gap-2 rounded-xl bg-bg-cream/70 p-1">
          {[["periodo", "Periodo"], ["meses", "Meses"], ["anual", "Anual"]].map(([id, etiqueta]) => (
            <button key={id} type="button" role="tab" aria-selected={vista === id} onClick={() => setVista(id)} className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition ${vista === id ? "bg-white text-emerald-primary shadow-sm" : "text-slate-text hover:text-bg-dark"}`}>
              {etiqueta}
            </button>
          ))}
        </div>

        {vista === "meses" && <section aria-label="Meses del año actual" className="space-y-2">
          <h3 className="text-sm font-semibold text-bg-dark">Meses de {anioActual}</h3>
          {mesesDelAnio.length === 0 ? <p className="text-sm text-slate-text">Aún no hay movimientos este año.</p> : mesesDelAnio.map((mes) => (
            <button key={mes} type="button" onClick={() => seleccionarMes(mes)} className="flex w-full items-center justify-between rounded-xl border border-border-line/40 bg-bg-cream/40 p-3 text-left hover:bg-bg-cream">
              <span className="text-sm font-medium capitalize text-bg-dark">{etiquetaMesMovimiento(mes)}</span><span className="font-semibold tabular-nums text-bg-dark">{formatoMoneda.format(totalMes(mes))}</span>
            </button>
          ))}
        </section>}

        {vista === "anual" && <section aria-label="Años anteriores" className="space-y-3">
          <h3 className="text-sm font-semibold text-bg-dark">Años anteriores</h3>
          {aniosAnteriores.length === 0 ? <p className="text-sm text-slate-text">Aún no hay movimientos de años anteriores.</p> : aniosAnteriores.map((anio) => {
            const meses = Array.from({ length: 12 }, (_, indice) => `${anio}-${String(indice + 1).padStart(2, "0")}`).reverse();
            const totalAnual = meses.reduce((suma, mes) => suma + totalMes(mes), 0);
            return <details key={anio} className="rounded-xl border border-border-line/40 bg-bg-cream/40">
              <summary className="flex cursor-pointer list-none items-center justify-between p-3 text-sm font-semibold text-bg-dark"><span>{anio}</span><span className="tabular-nums">{formatoMoneda.format(totalAnual)}</span></summary>
              <div className="space-y-1 border-t border-border-line/40 p-2">{meses.map((mes) => <button key={mes} type="button" onClick={() => seleccionarMes(mes)} className="flex w-full items-center justify-between rounded-lg p-2 text-left text-sm hover:bg-white/70"><span className="capitalize text-slate-text">{etiquetaMesMovimiento(mes)}</span><span className="font-medium tabular-nums text-bg-dark">{formatoMoneda.format(totalMes(mes))}</span></button>)}</div>
            </details>;
          })}
        </section>}

        {vista === "periodo" && <section className="space-y-3">
          <div className={`flex items-center justify-between gap-3 rounded-xl p-3 ${esBalance && total === 0 ? "bg-slate-800" : ""}`}><h3 className={`text-sm font-semibold capitalize ${esBalance && total === 0 ? "text-white" : "text-bg-dark"}`}>{etiquetaMesMovimiento(periodoSeleccionado)}</h3><span className={`font-display text-xl font-semibold tabular-nums ${totalClase}`} data-testid={esBalance ? "detalle-balance-total" : undefined}>{formatoMoneda.format(total)}</span></div>
          {esBalance && <div className="grid grid-cols-2 gap-2 text-xs"><p className="rounded-lg bg-emerald-primary/10 p-2 text-emerald-primary">Ingresos <strong className="block text-sm">{formatoMoneda.format(ingresos)}</strong></p><p className="rounded-lg bg-rose-500/25 p-2 text-cat-expense">Gastos <strong className="block text-sm">{formatoMoneda.format(gastos)}</strong></p></div>}
          {cargando && <p role="status" className="py-4 text-sm text-slate-text">Cargando movimientos…</p>}
          {error && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
          {!cargando && !error && movimientosDelPeriodo.length === 0 && <p className="rounded-xl border border-border-line/40 p-4 text-sm text-slate-text">No hay movimientos en este periodo.</p>}
          {!cargando && !error && movimientosDelPeriodo.length > 0 && <ul aria-label="Movimientos del periodo" className="max-h-72 divide-y divide-border-line/40 overflow-y-auto rounded-xl border border-border-line/40">
            {movimientosDelPeriodo.map((movimiento, indice) => {
              const monto = montoMovimiento(movimiento);
              const egreso = esBalance && (esGasto(movimiento) || esAhorro(movimiento)) || tipo === "GASTO";
              return <li key={movimiento.idMovimiento ?? `${movimiento.fecha}-${indice}`} className="flex items-center gap-3 p-3">
                <CalendarDays className="h-4 w-4 shrink-0 text-slate-text" aria-hidden="true" />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-bg-dark">{movimiento.concepto?.trim() || movimiento.categoria || "Movimiento"}</p><p className="truncate text-xs text-slate-text">{movimiento.fecha ? formatoFecha.format(new Date(`${movimiento.fecha}T00:00:00Z`)) : "Fecha no disponible"}{movimiento.origenNombre ? ` · ${movimiento.origenNombre}` : ""}</p></div>
                <span className={`shrink-0 text-sm font-semibold tabular-nums ${egreso ? "text-cat-expense" : "text-emerald-primary"}`}>{esBalance && monto > 0 ? "+" : ""}{formatoMoneda.format(monto)}</span>
              </li>;
            })}
          </ul>}
        </section>}
      </div>
    </ModalDetalleRegistro>
  );
}
