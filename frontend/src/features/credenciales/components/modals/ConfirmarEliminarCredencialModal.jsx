/**
 * @uso        Confirma la eliminación permanente de una credencial
 * @funciones  ConfirmarEliminarCredencialModal({ credencial, cargando, error, triggerRef, alCerrar, alConfirmar })
 * @datos      Recibe el recurso seleccionado y emite confirmación
 * @eventos    Confirmar o cancelar; cierre por Escape/clic exterior
 * @estados    Ninguno
 * @usadoPor   CredencialesPage
 */
import { useRef } from "react";
import FocusTrap from "focus-trap-react";
import { useCierreConEsc } from "../../../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../../../hooks/useRetornoDeFoco";

function opcionesTrampa(refPanel) {
  return { allowOutsideClick: true, escapeDeactivates: false, initialFocus: () => refPanel.current, returnFocusOnDeactivate: false };
}

export default function ConfirmarEliminarCredencialModal({
  credencial,
  cargando = false,
  error = "",
  triggerRef,
  alCerrar,
  alConfirmar,
}) {
  const panelRef = useRef(null);
  const abierta = Boolean(credencial);
  const nombre = credencial?.nombre || credencial?.recurso || credencial?.dominio || credencial?.ip || "credencial";
  useCierreConEsc({ activo: abierta, zIndex: 60, alCerrar: () => !cargando && alCerrar() });
  useRetornoDeFoco({ activo: abierta, triggerRef });
  if (!abierta) return null;

  return (
    <div className="modal-overlay-dashboard z-[100] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4" onClick={(evento) => evento.target === evento.currentTarget && !cargando && alCerrar()}>
      <FocusTrap focusTrapOptions={opcionesTrampa(panelRef)}>
        <section ref={panelRef} role="alertdialog" aria-modal="true" aria-labelledby="eliminar-credencial-titulo" aria-describedby="eliminar-credencial-descripcion" tabIndex={-1} className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] w-full max-w-md rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-6 text-bg-dark shadow-xl outline-none sm:mb-0 sm:rounded-3xl">
          <h2 id="eliminar-credencial-titulo" className="font-display text-xl font-semibold">Eliminar credencial</h2>
          <p id="eliminar-credencial-descripcion" className="mt-2 text-sm text-slate-text">Se eliminará <strong className="text-bg-dark">{nombre}</strong> y su contraseña dejará de estar disponible.</p>
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <footer className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={alCerrar} disabled={cargando} className="min-h-11 rounded-xl border border-border-line px-4 text-sm font-semibold hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50">Cancelar</button>
            <button type="button" onClick={alConfirmar} disabled={cargando} className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 disabled:opacity-50">{cargando ? "Eliminando…" : "Eliminar credencial"}</button>
          </footer>
        </section>
      </FocusTrap>
    </div>
  );
}
