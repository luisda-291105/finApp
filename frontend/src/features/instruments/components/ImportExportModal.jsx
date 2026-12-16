/**
 * @uso        Importación por lote y descarga segura de instrumentos
 * @funciones  ImportExportModal({ abierto, alCerrar, alImportar })
 * @datos      Recibe CSV o XLSX y presenta el resumen de filas procesadas
 * @eventos    Descarga plantilla/exportación o importa el archivo seleccionado
 * @estados    archivo, formato, resultado, cargando y error
 * @usadoPor   InstrumentosPage
 */
import { useRef, useState } from "react";
import FocusTrap from "focus-trap-react";
import { Download, FileSpreadsheet, Upload, X } from "lucide-react";
import { useCierreConEsc } from "../../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../../hooks/useRetornoDeFoco";
import { descargarExportacion, descargarPlantilla, importarInstrumentos } from "../services/instrumentsService";

export default function ImportExportModal({ abierto, triggerRef, alCerrar, alImportar }) {
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const [archivo, setArchivo] = useState(null);
  const [formato, setFormato] = useState("xlsx");
  const [resultado, setResultado] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  useCierreConEsc({ activo: abierto, zIndex: 90, alCerrar: () => !cargando && alCerrar() });
  useRetornoDeFoco({ activo: abierto, triggerRef });
  if (!abierto) return null;

  const descargar = async (accion) => {
    setCargando(true);
    setError("");
    try { await accion(formato); } catch (fallo) { setError(fallo?.message || "No se pudo descargar el archivo."); }
    finally { setCargando(false); }
  };
  const importar = async (evento) => {
    evento.preventDefault();
    if (!archivo) return;
    setCargando(true);
    setError("");
    try {
      const datos = await importarInstrumentos(archivo);
      setResultado(datos);
      alImportar?.();
    } catch (fallo) { setError(fallo?.message || "No se pudo importar el archivo."); }
    finally { setCargando(false); }
  };

  return (
    <div className="modal-overlay-dashboard z-[130] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4" onMouseDown={(evento) => evento.target === evento.currentTarget && !cargando && alCerrar()}>
      <FocusTrap focusTrapOptions={{ allowOutsideClick: true, escapeDeactivates: false, initialFocus: () => panelRef.current, returnFocusOnDeactivate: false }}><section ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="import-export-title" tabIndex={-1} className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-5 text-bg-dark shadow-xl sm:mb-0 sm:max-h-[90vh] sm:rounded-3xl sm:p-7">
        <header className="mb-5 flex items-start justify-between gap-3 border-b border-border-line/40 pb-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-emerald-primary">CSV y Excel</p><h2 id="import-export-title" className="font-display text-2xl font-semibold">Importar o exportar</h2></div><button type="button" aria-label="Cerrar importación y exportación" onClick={alCerrar} className="rounded-lg p-2 text-slate-text hover:bg-white"><X className="h-5 w-5" aria-hidden="true" /></button></header>
        <div className="grid gap-5 md:grid-cols-2">
          <form onSubmit={importar} className="space-y-3 rounded-2xl border border-border-line/50 bg-white/60 p-4">
            <div className="flex items-center gap-2"><Upload className="h-5 w-5 text-emerald-primary" aria-hidden="true" /><h3 className="font-semibold">Importar</h3></div>
            <input ref={inputRef} type="file" accept=".csv,.xlsx" className="sr-only" onChange={(evento) => { setArchivo(evento.target.files?.[0] || null); setResultado(null); }} />
            <button type="button" onClick={() => inputRef.current?.click()} onDragOver={(evento) => evento.preventDefault()} onDrop={(evento) => { evento.preventDefault(); setArchivo(evento.dataTransfer.files?.[0] || null); setResultado(null); }} className="flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border-line bg-bg-cream/70 p-4 text-center hover:border-emerald-primary"><FileSpreadsheet className="h-7 w-7 text-emerald-primary" aria-hidden="true" /><span className="text-sm font-semibold">{archivo?.name || "Suelta el archivo o selecciónalo"}</span><span className="text-xs text-slate-text">Formatos CSV o XLSX</span></button>
            <button type="button" disabled={cargando} onClick={() => descargar(descargarPlantilla)} className="min-h-10 w-full rounded-lg border border-border-line px-3 text-sm font-semibold text-slate-text hover:bg-white">Descargar plantilla ({formato.toUpperCase()})</button>
            <button type="submit" disabled={!archivo || cargando} className="min-h-11 w-full rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-bg-cream disabled:opacity-50">{cargando ? "Procesando…" : "Importar archivo"}</button>
            {resultado && <div role="status" className="rounded-xl bg-emerald-primary/10 p-3 text-sm"><p>{resultado.created} creados · {resultado.updated} actualizados · {resultado.errors?.length || 0} con error</p>{resultado.errors?.length > 0 && <ul className="mt-2 max-h-32 list-inside list-disc overflow-y-auto text-xs text-cat-expense">{resultado.errors.map((item) => <li key={`${item.fila}-${item.mensaje}`}>Fila {item.fila}: {item.mensaje}</li>)}</ul>}</div>}
          </form>
          <section className="space-y-3 rounded-2xl border border-border-line/50 bg-white/60 p-4">
            <div className="flex items-center gap-2"><Download className="h-5 w-5 text-emerald-primary" aria-hidden="true" /><h3 className="font-semibold">Exportar</h3></div>
            <p className="text-sm text-slate-text">Descarga los productos y llaves Bre-B activas. Los números completos y el CVV no se incluyen.</p>
            <label className="block text-sm font-semibold">Formato<select value={formato} onChange={(evento) => setFormato(evento.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3"><option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV (.csv)</option></select></label>
            <button type="button" disabled={cargando} onClick={() => descargar(descargarExportacion)} className="min-h-11 w-full rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-bg-cream disabled:opacity-50">Descargar instrumentos</button>
          </section>
        </div>
        {error && <p role="alert" className="mt-4 rounded-xl bg-cat-expense/10 p-3 text-sm text-cat-expense">{error}</p>}
      </section></FocusTrap>
    </div>
  );
}
