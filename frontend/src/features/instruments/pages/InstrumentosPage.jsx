/**
 * @uso        Vista principal unificada de productos financieros externos
 * @funciones  InstrumentosPage()
 * @datos      Coordina filtros, resumen, instrumentos, movimientos e importación
 * @eventos    Crear, editar, desactivar, abrir historial y procesar archivos
 * @estados    pestaña activa, modales y producto seleccionado
 * @usadoPor   App.jsx mediante /dashboard/tarjetas
 */
import { useMemo, useRef, useState } from "react";
import { ArrowDownToLine, LayoutGrid, List, Plus, Upload } from "lucide-react";
import { Card } from "../../../components/ui";
import { formatoMoneda } from "../../contabilidad/utils/contabilidadHelpers";
import { useInstrumentos } from "../hooks/useInstrumentos";
import InstrumentCard from "../components/InstrumentCard";
import InstrumentModal from "../components/InstrumentModal";
import MovementsDrawer from "../components/MovementsDrawer";
import ImportExportModal from "../components/ImportExportModal";
import InstrumentTable from "../components/InstrumentTable";

const PESTANAS = [
  ["ALL", "Todos"], ["ACCOUNT", "Cuentas"], ["CARD", "Tarjetas"],
  ["CREDIT", "Créditos"], ["OTHER_ENTITY", "Otras Entidades"],
];

export default function InstrumentosPage() {
  const { instrumentos, resumen, cargando, error, cargar, guardar, eliminar } = useInstrumentos();
  const triggerRef = useRef(null);
  const [pestana, setPestana] = useState("ALL");
  const [vista, setVista] = useState("tabla");
  const [estado, setEstado] = useState("ACTIVE");
  const [modalAbierto, setModalAbierto] = useState(false);
  const [importExportAbierto, setImportExportAbierto] = useState(false);
  const [instrumentoSeleccionado, setInstrumentoSeleccionado] = useState(null);
  const [movimientosAbiertos, setMovimientosAbiertos] = useState(false);
  const [errorAccion, setErrorAccion] = useState("");

  const instrumentosVisibles = useMemo(() => instrumentos.filter((instrumento) => {
    const coincidePestana = pestana === "ALL"
      || (pestana === "OTHER_ENTITY" ? instrumento.institution_kind === "OTHER_ENTITY" : instrumento.instrument_type === pestana);
    return coincidePestana && (!estado || instrumento.status === estado);
  }), [instrumentos, pestana, estado]);
  const cuentas = instrumentos.filter((instrumento) => instrumento.instrument_type === "ACCOUNT" && instrumento.status === "ACTIVE");
  const editar = (instrumento = null) => { setInstrumentoSeleccionado(instrumento); setModalAbierto(true); };
  const guardarInstrumento = async (id, datos) => {
    await guardar(id, datos);
    setErrorAccion("");
  };
  const eliminarInstrumento = async () => {
    if (!instrumentoSeleccionado?.id) return;
    if (!window.confirm(`¿Desactivar ${instrumentoSeleccionado.label_name}?`)) return;
    try {
      await eliminar(instrumentoSeleccionado.id);
      setModalAbierto(false);
      setInstrumentoSeleccionado(null);
    } catch (fallo) { setErrorAccion(fallo?.message || "No se pudo desactivar el producto."); }
  };
  const abrirMovimientos = (instrumento, evento) => {
    triggerRef.current = evento?.currentTarget || null;
    setInstrumentoSeleccionado(instrumento);
    setMovimientosAbiertos(true);
  };
  const abrirImportacion = (evento) => {
    triggerRef.current = evento.currentTarget;
    setImportExportAbierto(true);
  };

  return (
    <section className="space-y-6 pt-6" aria-labelledby="instrumentos-title">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm font-medium text-emerald-primary">FinApp / Productos</p><h1 id="instrumentos-title" className="mt-1 font-display text-3xl font-semibold text-bg-dark">Instrumentos financieros</h1><p className="mt-1 max-w-2xl text-sm text-slate-text">Registra y analiza cuentas, tarjetas y créditos que tienes en bancos y otras entidades.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={abrirImportacion} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-line bg-white/70 px-4 text-sm font-semibold text-slate-text hover:bg-white"><Upload className="h-4 w-4" aria-hidden="true" />Importar</button>
          <button type="button" onClick={abrirImportacion} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-line bg-white/70 px-4 text-sm font-semibold text-slate-text hover:bg-white"><ArrowDownToLine className="h-4 w-4" aria-hidden="true" />Exportar</button>
          <button ref={triggerRef} type="button" onClick={() => editar()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-bg-cream shadow-sm hover:bg-emerald-hover"><Plus className="h-4 w-4" aria-hidden="true" />Nuevo producto</button>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {[["Saldo disponible", resumen.available_balance, "text-emerald-primary"], ["Deuda total", resumen.total_debt, "text-cat-expense"], ["Cupo disponible", resumen.available_credit, "text-cat-income"]].map(([etiqueta, monto, tono]) => <Card key={etiqueta} className="p-4"><p className="text-xs font-medium uppercase tracking-wide text-slate-text">{etiqueta}</p><p className={`mt-1 font-display text-2xl font-semibold tabular-nums ${tono}`}>{cargando ? "—" : formatoMoneda.format(monto || 0)}</p></Card>)}
      </div>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b border-border-line/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div role="tablist" aria-label="Filtrar por tipo de instrumento" className="flex flex-wrap gap-2">{PESTANAS.map(([valor, etiqueta]) => <button key={valor} type="button" role="tab" aria-selected={pestana === valor} onClick={() => setPestana(valor)} className={`min-h-10 rounded-full px-3 text-sm font-semibold transition-colors ${pestana === valor ? "bg-emerald-primary text-bg-cream" : "text-slate-text hover:bg-emerald-primary/10"}`}>{etiqueta}</button>)}</div>
          <div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-sm font-medium text-slate-text">Estado<select value={estado} onChange={(evento) => setEstado(evento.target.value)} className="min-h-10 rounded-lg border border-border-line bg-white px-2 text-sm text-bg-dark"><option value="ACTIVE">Activos</option><option value="BLOCKED">Bloqueados</option><option value="INACTIVE">Inactivos</option><option value="">Todos</option></select></label><div role="group" aria-label="Formato de visualización" className="flex rounded-lg border border-border-line bg-white p-1"><button type="button" aria-pressed={vista === "tabla"} aria-label="Vista de tabla" onClick={() => setVista("tabla")} className={`rounded-md p-2 ${vista === "tabla" ? "bg-emerald-primary text-bg-cream" : "text-slate-text hover:bg-bg-cream"}`}><List className="h-4 w-4" aria-hidden="true" /></button><button type="button" aria-pressed={vista === "tarjetas"} aria-label="Vista de tarjetas" onClick={() => setVista("tarjetas")} className={`rounded-md p-2 ${vista === "tarjetas" ? "bg-emerald-primary text-bg-cream" : "text-slate-text hover:bg-bg-cream"}`}><LayoutGrid className="h-4 w-4" aria-hidden="true" /></button></div></div>
        </div>
        <div className="p-4 sm:p-5">
          {cargando && <p role="status" className="py-10 text-center text-sm text-slate-text">Cargando instrumentos…</p>}
          {!cargando && error && <p role="alert" className="rounded-xl bg-cat-expense/10 p-4 text-sm text-cat-expense">{error}</p>}
          {!cargando && !error && instrumentosVisibles.length === 0 && <div className="rounded-2xl border border-dashed border-border-line p-10 text-center"><p className="font-semibold text-bg-dark">No hay productos en este filtro</p><p className="mt-1 text-sm text-slate-text">Agrega una cuenta, tarjeta o crédito de una entidad externa.</p><button ref={triggerRef} type="button" onClick={() => editar()} className="mt-4 min-h-10 rounded-lg bg-emerald-primary px-4 text-sm font-semibold text-bg-cream">Agregar producto</button></div>}
          {!cargando && !error && instrumentosVisibles.length > 0 && (vista === "tabla" ? <InstrumentTable instrumentos={instrumentosVisibles} alEditar={(instrumento, evento) => { triggerRef.current = evento?.currentTarget || null; editar(instrumento); }} alVerMovimientos={(instrumento, evento) => abrirMovimientos(instrumento, evento)} /> : <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3" aria-label="Instrumentos financieros">{instrumentosVisibles.map((instrumento) => <li key={instrumento.id}><InstrumentCard instrumento={instrumento} alEditar={(evento) => { triggerRef.current = evento?.currentTarget || null; editar(instrumento); }} alVerMovimientos={(evento) => abrirMovimientos(instrumento, evento)} /></li>)}</ul>)}
        </div>
      </Card>
      {errorAccion && <p role="alert" className="rounded-xl bg-cat-expense/10 p-3 text-sm text-cat-expense">{errorAccion}</p>}

      <InstrumentModal abierto={modalAbierto} instrumento={instrumentoSeleccionado} cuentas={cuentas} triggerRef={triggerRef} alCerrar={() => { setModalAbierto(false); setInstrumentoSeleccionado(null); }} alGuardar={guardarInstrumento} alEliminar={eliminarInstrumento} />
      <MovementsDrawer instrumento={instrumentoSeleccionado} abierto={movimientosAbiertos} triggerRef={triggerRef} alCerrar={() => setMovimientosAbiertos(false)} alCambiar={cargar} />
      <ImportExportModal abierto={importExportAbierto} triggerRef={triggerRef} alCerrar={() => setImportExportAbierto(false)} alImportar={cargar} />
    </section>
  );
}
