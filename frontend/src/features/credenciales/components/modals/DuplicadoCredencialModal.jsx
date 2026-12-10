/**
 * @uso        Avisa de una credencial duplicada o casi duplicada antes de guardar
 * @funciones  DuplicadoCredencialModal({ duplicado, guardando, alCerrar, alConfirmar })
 * @datos      Código, mensaje, diferencias y coincidencias devueltas por el backend
 * @eventos    Cerrar o confirmar el guardado de un casi duplicado
 * @estados    guardando (lo controla el formulario)
 * @usadoPor   CredencialFormularioModal
 */
import { useRef } from "react";
import FocusTrap from "focus-trap-react";
import { AlertTriangle, Copy } from "lucide-react";
import { useCierreConEsc } from "../../../../hooks/useCierreConEsc";

function opcionesTrampa(refPanel) {
  return {
    allowOutsideClick: true,
    escapeDeactivates: false,
    initialFocus: () => refPanel.current,
    returnFocusOnDeactivate: false,
  };
}

function etiqueta(duplicado) {
  if (duplicado?.nombre) return duplicado.nombre;
  return duplicado?.dominio || duplicado?.ip || "Credencial existente";
}

export default function DuplicadoCredencialModal({
  duplicado,
  guardando = false,
  alCerrar,
  alConfirmar,
}) {
  const panelRef = useRef(null);
  const abierto = Boolean(duplicado);
  const esExacto = duplicado?.codigo === "DUPLICADO_EXACTO";
  const diferencias = duplicado?.diferencias || [];
  const coincidencias = duplicado?.duplicados || [];

  useCierreConEsc({ activo: abierto, zIndex: 70, alCerrar: () => !guardando && alCerrar() });
  if (!abierto) return null;

  return (
    <div
      className="modal-overlay-dashboard z-[110] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4"
      onClick={(evento) => evento.target === evento.currentTarget && !guardando && alCerrar()}
    >
      <FocusTrap focusTrapOptions={opcionesTrampa(panelRef)}>
        <section
          ref={panelRef}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="duplicado-credencial-titulo"
          aria-describedby="duplicado-credencial-descripcion"
          tabIndex={-1}
          className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] w-full max-w-lg rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-6 text-bg-dark shadow-xl outline-none sm:mb-0 sm:rounded-3xl"
        >
          <header className="flex items-start gap-3">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${esExacto ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`} aria-hidden="true">
              {esExacto ? <Copy className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            </span>
            <div>
              <h2 id="duplicado-credencial-titulo" className="font-display text-xl font-semibold">
                {esExacto ? "Credencial duplicada" : "Credencial muy similar"}
              </h2>
              <p id="duplicado-credencial-descripcion" className="mt-1 text-sm text-slate-text">
                {duplicado.mensaje}
              </p>
            </div>
          </header>

          {diferencias.length > 0 && (
            <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Diferencia</p>
              <ul className="mt-1 flex flex-wrap gap-2" aria-label="Parámetros que difieren">
                {diferencias.map((diferencia) => (
                  <li key={diferencia} className="rounded-full bg-white px-3 py-1 text-xs font-medium text-amber-800">
                    {diferencia}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-text">
              {coincidencias.length === 1 ? "Coincide con" : "Coincide con estas credenciales"}
            </p>
            <ul className="mt-2 space-y-2" aria-label="Credenciales coincidentes">
              {coincidencias.map((coincidencia) => {
                const referencias = [coincidencia.dominio, coincidencia.ip]
                  .filter((valor) => valor && valor !== etiqueta(coincidencia))
                  .join(" · ");
                return (
                  <li key={coincidencia.idCredencial} className="rounded-xl border border-border-line bg-white px-3 py-2">
                    <p className="break-all text-sm font-semibold text-bg-dark">{etiqueta(coincidencia)}</p>
                    {referencias && <p className="break-all text-xs text-slate-text">{referencias}</p>}
                    <p className="break-all text-xs text-slate-text">
                      Usuario: {coincidencia.usuario || "Sin usuario asociado"}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>

          <footer className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={alCerrar}
              disabled={guardando}
              className="min-h-11 rounded-xl border border-border-line px-4 text-sm font-semibold hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"
            >
              {esExacto ? "Entendido" : "Cancelar"}
            </button>
            {!esExacto && (
              <button
                type="button"
                onClick={alConfirmar}
                disabled={guardando}
                className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 disabled:opacity-50"
              >
                {guardando ? "Guardando…" : "Guardar igualmente"}
              </button>
            )}
          </footer>
        </section>
      </FocusTrap>
    </div>
  );
}
