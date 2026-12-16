/**
 * @uso        Historial y captura rápida de movimientos de un instrumento
 * @funciones  MovementsDrawer({ instrumento, abierto, alCerrar, alCambiar })
 * @datos      Consulta movimientos POSTED y PENDING y permite aplicarlos
 * @eventos    Registra ingresos, egresos o pagos y confirma pendientes
 * @estados    movimientos, filtro, formulario, cargando y error
 * @usadoPor   InstrumentosPage
 */
import { useEffect, useRef, useState } from "react";
import FocusTrap from "focus-trap-react";
import { Check, Clock3, Plus, X } from "lucide-react";
import { formatoFecha, formatoMoneda } from "../../../features/contabilidad/utils/contabilidadHelpers";
import { useCierreConEsc } from "../../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../../hooks/useRetornoDeFoco";
import { aplicarMovimientoInstrumento, crearMovimientoInstrumento, listarMovimientosInstrumento } from "../services/instrumentsService";

const fechaHoy = () => new Date().toLocaleDateString("en-CA");

export default function MovementsDrawer({ instrumento, abierto, triggerRef, alCerrar, alCambiar }) {
  const panelRef = useRef(null);
  const [movimientos, setMovimientos] = useState([]);
  const [filtro, setFiltro] = useState("");
  const [formularioAbierto, setFormularioAbierto] = useState(false);
  const [datos, setDatos] = useState({ movement_type: "EXPENSE", movement_status: "POSTED", amount: "", movement_date: fechaHoy(), description: "" });
  const [cargando, setCargando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  useCierreConEsc({ activo: abierto, zIndex: 85, alCerrar: () => !ocupado && alCerrar() });
  useRetornoDeFoco({ activo: abierto, triggerRef });

  const cargar = async () => {
    if (!instrumento?.id) return;
    setCargando(true);
    try {
      const resultado = await listarMovimientosInstrumento(instrumento.id, filtro);
      setMovimientos(resultado?.items || []);
      setError("");
    } catch (fallo) {
      setError(fallo?.message || "No se pudieron cargar los movimientos.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (abierto) cargar();
  // La consulta depende del instrumento y del filtro seleccionado.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, instrumento?.id, filtro]);

  if (!abierto || !instrumento) return null;
  const enviar = async (evento) => {
    evento.preventDefault();
    setOcupado(true);
    setError("");
    try {
      await crearMovimientoInstrumento(instrumento.id, { ...datos, amount: Number(datos.amount) });
      setDatos((actuales) => ({ ...actuales, amount: "", description: "" }));
      await cargar();
      alCambiar?.();
    } catch (fallo) {
      setError(fallo?.message || "No se pudo guardar el movimiento.");
    } finally {
      setOcupado(false);
    }
  };
  const aplicar = async (movimiento) => {
    setOcupado(true);
    try {
      await aplicarMovimientoInstrumento(instrumento.id, movimiento.id);
      await cargar();
      alCambiar?.();
    } catch (fallo) {
      setError(fallo?.message || "No se pudo aplicar el movimiento.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[140] flex justify-end bg-bg-dark/60" onMouseDown={(evento) => evento.target === evento.currentTarget && alCerrar()}>
      <FocusTrap focusTrapOptions={{ allowOutsideClick: true, escapeDeactivates: false, initialFocus: () => panelRef.current, returnFocusOnDeactivate: false }}><aside ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="movements-title" tabIndex={-1} className="glass-surface flex h-full w-full max-w-xl flex-col border-l border-border-line/30 bg-bg-cream/95 p-5 text-bg-dark shadow-2xl sm:p-7">
        <header className="flex items-start justify-between gap-3 border-b border-border-line/40 pb-4">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-emerald-primary">{instrumento.financial_entity}</p><h2 id="movements-title" className="font-display text-2xl font-semibold">Movimientos</h2><p className="text-sm text-slate-text">{instrumento.label_name}</p></div>
          <button type="button" onClick={alCerrar} aria-label="Cerrar movimientos" className="rounded-lg p-2 text-slate-text hover:bg-white"><X className="h-5 w-5" aria-hidden="true" /></button>
        </header>
        <div className="my-4 grid grid-cols-3 gap-2 rounded-xl bg-bg-cream p-1" role="group" aria-label="Filtrar movimientos por estado">
          {[["", "Todos"], ["PENDING", "En proceso"], ["POSTED", "Aplicados"]].map(([valor, etiqueta]) => <button key={etiqueta} type="button" aria-pressed={filtro === valor} onClick={() => setFiltro(valor)} className={`min-h-10 rounded-lg px-2 text-sm font-semibold ${filtro === valor ? "bg-white text-emerald-primary shadow-sm" : "text-slate-text hover:text-bg-dark"}`}>{etiqueta}</button>)}
        </div>
        <div className="flex-1 overflow-y-auto">
          {cargando && <p role="status" className="py-6 text-center text-sm text-slate-text">Cargando movimientos…</p>}
          {!cargando && movimientos.length === 0 && <p className="rounded-xl border border-border-line/50 p-5 text-center text-sm text-slate-text">No hay movimientos en este filtro.</p>}
          <ul className="divide-y divide-border-line/40">{movimientos.map((movimiento) => <li key={movimiento.id} className="flex items-center gap-3 py-4">
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${movimiento.movement_status === "PENDING" ? "bg-cat-income/15 text-cat-income" : "bg-emerald-primary/10 text-emerald-primary"}`}>{movimiento.movement_status === "PENDING" ? <Clock3 className="h-4 w-4" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{movimiento.description}</p><p className="text-xs text-slate-text">{formatoFecha.format(new Date(`${movimiento.movement_date}T00:00:00Z`))} · {movimiento.movement_type === "INCOME" ? "Ingreso" : movimiento.movement_type === "PAYMENT" ? "Pago" : "Gasto"} · {movimiento.movement_status === "PENDING" ? "En proceso" : "Aplicado"}</p></div>
            <strong className="shrink-0 text-sm tabular-nums">{formatoMoneda.format(movimiento.amount)}</strong>
            {movimiento.movement_status === "PENDING" && <button type="button" disabled={ocupado} onClick={() => aplicar(movimiento)} className="min-h-9 rounded-lg bg-emerald-primary px-2 text-xs font-semibold text-bg-cream disabled:opacity-50">Aplicar</button>}
          </li>)}</ul>
        </div>
        {formularioAbierto ? <form onSubmit={enviar} className="mt-4 space-y-3 border-t border-border-line/40 pt-4">
          <div className="grid grid-cols-2 gap-2"><label className="text-xs font-semibold">Tipo<select value={datos.movement_type} onChange={(evento) => setDatos({ ...datos, movement_type: evento.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-line bg-white px-2 text-sm"><option value="INCOME">Ingreso</option><option value="EXPENSE">Gasto</option><option value="PAYMENT">Pago</option></select></label><label className="text-xs font-semibold">Estado<select value={datos.movement_status} onChange={(evento) => setDatos({ ...datos, movement_status: evento.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-line bg-white px-2 text-sm"><option value="POSTED">Aplicado</option><option value="PENDING">En proceso</option></select></label></div>
          <div className="grid grid-cols-2 gap-2"><label className="text-xs font-semibold">Monto<input required min="0.01" step="0.01" type="number" value={datos.amount} onChange={(evento) => setDatos({ ...datos, amount: evento.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-line bg-white px-2 text-sm" /></label><label className="text-xs font-semibold">Fecha<input required type="date" value={datos.movement_date} onChange={(evento) => setDatos({ ...datos, movement_date: evento.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-line bg-white px-2 text-sm" /></label></div>
          <label className="block text-xs font-semibold">Descripción<input required maxLength="255" value={datos.description} onChange={(evento) => setDatos({ ...datos, description: evento.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-line bg-white px-2 text-sm" /></label>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setFormularioAbierto(false)} className="min-h-10 rounded-lg border border-border-line px-3 text-sm font-semibold">Cancelar</button><button disabled={ocupado} type="submit" className="min-h-10 rounded-lg bg-emerald-primary px-4 text-sm font-semibold text-bg-cream disabled:opacity-50">Guardar movimiento</button></div>
        </form> : <button type="button" onClick={() => setFormularioAbierto(true)} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-bg-cream hover:bg-emerald-hover"><Plus className="h-4 w-4" aria-hidden="true" />Nuevo movimiento</button>}
        {error && <p role="alert" className="mt-3 rounded-xl bg-cat-expense/10 p-3 text-sm text-cat-expense">{error}</p>}
      </aside></FocusTrap>
    </div>
  );
}
