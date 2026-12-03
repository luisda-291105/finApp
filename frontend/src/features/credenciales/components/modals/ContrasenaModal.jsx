/**
 * @uso        Presenta una contraseña solo después de la solicitud explícita
 * @funciones  ContrasenaModal({ credencial, abierta, cargando, error, contrasena, triggerRef, alCerrar, alEditar, alEliminar })
 * @datos      Recibe el secreto temporal de CredencialesPage y lo descarta al cerrar
 * @eventos    Alterna visibilidad, copia usuario/contraseña, edita, elimina y cierra el diálogo
 * @estados    mostrarContrasena, avisoCopia
 * @usadoPor   CredencialesPage
 */
import { useEffect, useRef, useState } from "react";
import FocusTrap from "focus-trap-react";
import { Copy, Eye, EyeOff, Globe, Pencil, Trash2, X } from "lucide-react";
import { useCierreConEsc } from "../../../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../../../hooks/useRetornoDeFoco";

function opcionesTrampa(refPanel) {
  return { allowOutsideClick: true, escapeDeactivates: false, initialFocus: () => refPanel.current, returnFocusOnDeactivate: false };
}

export default function ContrasenaModal({
  credencial,
  abierta,
  cargando,
  error,
  contrasena,
  triggerRef,
  alCerrar,
  alEditar,
  alEliminar,
}) {
  const panelRef = useRef(null);
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [avisoCopia, setAvisoCopia] = useState("");
  useEffect(() => { if (!abierta) setMostrarContrasena(false); }, [abierta, credencial]);
  useCierreConEsc({ activo: abierta, zIndex: 60, alCerrar });
  useRetornoDeFoco({ activo: abierta, triggerRef });
  if (!abierta) return null;

  const cerrar = () => { setMostrarContrasena(false); alCerrar(); };
  const editar = (evento) => { setMostrarContrasena(false); alEditar?.(evento, credencial); };
  const copiar = async (valor, campo) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard no disponible");
      await navigator.clipboard.writeText(valor);
      setAvisoCopia(`${campo} copiado al portapapeles.`);
    } catch {
      setAvisoCopia(`No se pudo copiar ${campo.toLowerCase()}.`);
    }
  };
  const nombre = credencial?.nombre || credencial?.recurso || credencial?.dominio || credencial?.ip || "Credencial";
  const identificadores = [
    credencial?.dominio && credencial.dominio !== nombre ? `Dominio: ${credencial.dominio}` : "",
    credencial?.ip && credencial.ip !== nombre ? `IP: ${credencial.ip}` : "",
  ].filter(Boolean);
  return (
    <div className="modal-overlay-dashboard z-[100] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4" onClick={(evento) => evento.target === evento.currentTarget && cerrar()}>
      <FocusTrap focusTrapOptions={opcionesTrampa(panelRef)}>
        <section ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="credencial-secreto-titulo" tabIndex={-1} className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] max-h-[calc(100dvh-var(--bottom-nav-alto))] w-full max-w-3xl overflow-y-auto rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-5 text-bg-dark shadow-xl outline-none sm:mb-0 sm:rounded-3xl sm:p-7 md:max-w-4xl lg:max-w-5xl xl:max-w-6xl">
          <button type="button" onClick={cerrar} aria-label="Cerrar consulta de contraseña" className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary sm:right-4 sm:top-4"><X className="h-5 w-5" aria-hidden="true" /></button>
          <div className="grid gap-6 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] sm:gap-8">
            <header className="flex flex-col items-center justify-center rounded-2xl border border-border-line bg-white p-6 text-center sm:min-h-64">
              {credencial?.imagen ? <img src={credencial.imagen} alt={`Imagen de ${nombre}`} onError={(evento) => { evento.currentTarget.hidden = true; }} className="h-20 w-20 rounded-2xl border border-border-line object-cover shadow-sm" /> : <div aria-hidden="true" className="grid h-20 w-20 place-items-center rounded-2xl bg-emerald-primary/10 text-emerald-primary"><Globe className="h-8 w-8" /></div>}
              <p className="mt-5 text-sm font-medium text-emerald-primary">Recurso guardado</p>
              <h2 id="credencial-secreto-titulo" className="mt-1 w-full break-all font-display text-xl font-semibold">{nombre}</h2>
              {identificadores.map((identificador) => <p key={identificador} className="mt-1 w-full break-all text-sm text-slate-text">{identificador}</p>)}
            </header>
            <div className="min-w-0 space-y-3 pt-1 sm:pt-8">
              <div className="flex items-center gap-3 rounded-2xl bg-white px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-text">Nombre de usuario</p>
                  <p className="mt-1 break-all font-medium text-bg-dark">{credencial?.usuario || "Sin usuario asociado"}</p>
                </div>
                <button type="button" onClick={() => copiar(credencial.usuario, "Nombre de usuario")} disabled={!credencial?.usuario} aria-label="Copiar nombre de usuario" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-40"><Copy className="h-5 w-5" aria-hidden="true" /></button>
              </div>
              <div className="rounded-2xl bg-white px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-text">Contraseña</p>
                    <div className="mt-1 min-h-6 break-all font-mono text-bg-dark" aria-live="polite">
                      {cargando ? <span role="status" className="font-sans text-sm text-slate-text">Consultando contraseña…</span> : error ? <span role="alert" className="font-sans text-sm text-red-700">{error}</span> : contrasena ? mostrarContrasena ? contrasena : "••••••••" : <span className="font-sans text-sm text-slate-text">Sin contraseña guardada</span>}
                    </div>
                  </div>
                  <button type="button" onClick={() => setMostrarContrasena((actual) => !actual)} disabled={cargando || Boolean(error) || !contrasena} aria-pressed={mostrarContrasena} aria-label={mostrarContrasena ? "Ocultar contraseña" : "Mostrar contraseña"} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-50">{mostrarContrasena ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}</button>
                  <button type="button" onClick={() => copiar(contrasena, "Contraseña")} disabled={cargando || Boolean(error) || !contrasena} aria-label="Copiar contraseña" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-40"><Copy className="h-5 w-5" aria-hidden="true" /></button>
                </div>
              </div>
              {avisoCopia && <p role="status" className="px-1 text-sm text-slate-text">{avisoCopia}</p>}
            </div>
          </div>
          <footer className="mt-6 flex flex-col-reverse gap-3 sm:ml-auto sm:max-w-md sm:flex-row sm:justify-end">
            <button type="button" onClick={editar} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border-line bg-white px-5 text-sm font-semibold text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"><Pencil className="h-4 w-4" aria-hidden="true" />Editar</button>
            <button type="button" onClick={() => alEliminar?.(credencial)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border-line bg-white px-5 text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"><Trash2 className="h-4 w-4" aria-hidden="true" />Eliminar</button>
          </footer>
        </section>
      </FocusTrap>
    </div>
  );
}





