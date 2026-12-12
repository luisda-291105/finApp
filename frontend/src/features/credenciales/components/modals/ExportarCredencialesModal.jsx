/**
 * @uso        Confirma y descarga credenciales en CSV o XLSX
 * @funciones  ExportarCredencialesModal({ abierto, cantidad, triggerRef, alCerrar, alExportar })
 * @datos      Solicita secretos explícitamente y los envía al generador local de archivos
 * @eventos    Selección del formato y confirmación de exportación
 * @estados    formato, exportando, progreso, error, terminado
 * @usadoPor   CredencialesPage
 */
import { useEffect, useRef, useState } from "react";
import FocusTrap from "focus-trap-react";
import { Download, X } from "lucide-react";
import { useCierreConEsc } from "../../../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../../../hooks/useRetornoDeFoco";

function opcionesTrampa(refPanel) {
  return { allowOutsideClick: true, escapeDeactivates: false, initialFocus: () => refPanel.current, returnFocusOnDeactivate: false };
}

export default function ExportarCredencialesModal({
  abierto,
  cantidad,
  triggerRef,
  alCerrar,
  alExportar,
}) {
  const panelRef = useRef(null);
  const [formato, setFormato] = useState("csv");
  const [exportando, setExportando] = useState(false);
  const [progreso, setProgreso] = useState("");
  const [error, setError] = useState("");
  const [terminado, setTerminado] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setFormato("csv");
    setExportando(false);
    setProgreso("");
    setError("");
    setTerminado(false);
  }, [abierto]);

  useCierreConEsc({ activo: abierto, zIndex: 60, alCerrar: () => !exportando && alCerrar() });
  useRetornoDeFoco({ activo: abierto, triggerRef });
  if (!abierto) return null;

  const exportar = async () => {
    setExportando(true);
    setError("");
    setProgreso("Preparando credenciales…");
    try {
      await alExportar(formato, (actual, total) => setProgreso(`Preparando contraseña ${actual} de ${total}…`));
      setTerminado(true);
    } catch (fallo) {
      setError(fallo?.message || "No se pudo generar el archivo.");
    } finally {
      setExportando(false);
      setProgreso("");
    }
  };

  const cerrar = () => {
    if (!exportando) alCerrar();
  };

  return (
    <div className="modal-overlay-dashboard z-[100] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4" onClick={(evento) => evento.target === evento.currentTarget && cerrar()}>
      <FocusTrap focusTrapOptions={opcionesTrampa(panelRef)}>
        <section ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="exportar-credenciales-titulo" tabIndex={-1} className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] w-full max-w-lg rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-6 text-bg-dark shadow-xl outline-none sm:mb-0 sm:rounded-3xl sm:p-7">
          <header className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-emerald-primary">Descarga privada</p>
              <h2 id="exportar-credenciales-titulo" className="mt-1 font-display text-2xl font-semibold">Exportar credenciales</h2>
            </div>
            <button type="button" onClick={cerrar} disabled={exportando} aria-label="Cerrar exportación" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"><X className="h-5 w-5" aria-hidden="true" /></button>
          </header>

          {terminado ? <div role="status" className="mt-5 rounded-xl bg-emerald-primary/10 px-4 py-4 text-sm text-emerald-primary">Archivo descargado. Si ya no lo necesitas, elimina la copia local.</div> : <>
            <label htmlFor="formato-exportar-credenciales" className="mt-5 block text-sm font-medium">Formato</label>
            <select id="formato-exportar-credenciales" value={formato} onChange={(evento) => setFormato(evento.target.value)} disabled={exportando} className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 text-bg-dark outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20">
              <option value="csv">CSV (.csv)</option>
              <option value="xlsx">Excel (.xlsx)</option>
            </select>
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              El archivo incluirá {cantidad} credenciales con título, nombre, dominio, recurso, usuario, contraseña, descripción y URL de imagen. Los datos se guardan en texto legible, sin el cifrado de la bóveda. Guárdalo en un lugar seguro y elimina la copia cuando termines.
            </div>
          </>}

          {exportando && <p role="status" className="mt-4 text-sm text-slate-text">{progreso}</p>}
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <footer className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={cerrar} disabled={exportando} className="min-h-11 rounded-xl border border-border-line px-5 text-sm font-semibold hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50">{terminado ? "Cerrar" : "Cancelar"}</button>
            {!terminado && <button type="button" onClick={exportar} disabled={exportando || cantidad === 0} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-primary px-5 text-sm font-semibold text-white hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"><Download className="h-4 w-4" aria-hidden="true" />{exportando ? "Preparando archivo…" : "Exportar archivo sin cifrar"}</button>}
          </footer>
        </section>
      </FocusTrap>
    </div>
  );
}
