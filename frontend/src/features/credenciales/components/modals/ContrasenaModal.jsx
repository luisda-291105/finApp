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
import { Clock3, Copy, Eye, EyeOff, Globe, MessageCircle, Pencil, Send, Share2, Trash2, X } from "lucide-react";
import { useCierreConEsc } from "../../../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../../../hooks/useRetornoDeFoco";
import { listarHistorialContrasenas } from "../../services/credencialesService";

function opcionesTrampa(refPanel) {
  return {
    allowOutsideClick: true,
    escapeDeactivates: false,
    initialFocus: () => refPanel.current,
    returnFocusOnDeactivate: false,
  };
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
  const [avisoCompartir, setAvisoCompartir] = useState("");
  const [selectorCompartirAbierto, setSelectorCompartirAbierto] = useState(false);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [historial, setHistorial] = useState([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState("");
  const [contrasenasVisibles, setContrasenasVisibles] = useState(() => new Set());
  useEffect(() => {
    if (!abierta) {
      setMostrarContrasena(false);
      setAvisoCompartir("");
      setSelectorCompartirAbierto(false);
      setHistorialAbierto(false);
      setHistorial([]);
      setErrorHistorial("");
      setContrasenasVisibles(new Set());
    }
  }, [abierta, credencial]);
  useCierreConEsc({ activo: abierta, zIndex: 60, alCerrar });
  useRetornoDeFoco({ activo: abierta, triggerRef });
  if (!abierta) return null;

  // Los datos llegan como: name, url, username, password, note, imagen
  const nombre =
    credencial?.name ||
    credencial?.nombre ||
    credencial?.url ||
    credencial?.dominio ||
    credencial?.recurso ||
    "Credencial";
  const url = credencial?.url || credencial?.dominio;
  const nota = credencial?.descripcion || credencial?.description || credencial?.note;
  const identificadores = [url && url !== nombre ? `URL: ${url}` : ""].filter(
    Boolean,
  );

  const cerrar = () => {
    setMostrarContrasena(false);
    alCerrar();
  };
  const editar = (evento) => {
    setMostrarContrasena(false);
    alEditar?.(evento, credencial);
  };
  const copiar = async (valor, campo) => {
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard no disponible");
      await navigator.clipboard.writeText(valor);
      setAvisoCopia(`${campo} ${campo === "Contraseña" ? "copiada" : "copiado"} al portapapeles.`);
    } catch {
      setAvisoCopia(`No se pudo copiar ${campo.toLowerCase()}.`);
    }
  };
  const mensajeCompartir = [
    `Credencial: ${nombre}`,
    url && `URL: ${url}`,
    `Usuario: ${credencial?.username || credencial?.usuario || "Sin usuario asociado"}`,
    `Contraseña: ${contrasena || "Sin contraseña guardada"}`,
    nota && `Descripción: ${nota}`,
  ].filter(Boolean).join("\n");
  const abrirSelectorCompartir = () => {
    setAvisoCompartir("");
    setSelectorCompartirAbierto(true);
  };
  const compartirEn = (aplicacion, enlace) => {
    window.open(enlace, "_blank", "noopener,noreferrer");
    setSelectorCompartirAbierto(false);
    setAvisoCompartir(`Se abrió ${aplicacion} con la credencial lista para compartir.`);
  };
  const compartirConOtrasApps = async () => {
    setSelectorCompartirAbierto(false);
    if (navigator.share) {
      try {
        await navigator.share({ title: `Credencial: ${nombre}`, text: mensajeCompartir });
      } catch (fallo) {
        if (fallo?.name !== "AbortError") {
          setAvisoCompartir("No se pudo abrir el menú para compartir.");
        }
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(mensajeCompartir);
      setAvisoCompartir("Credencial copiada. Pégala en la app de mensajería que prefieras.");
    } catch {
      setAvisoCompartir("Este navegador no permite abrir el menú ni copiar la credencial.");
    }
  };
  const alternarHistorial = async () => {
    if (historialAbierto) {
      setHistorialAbierto(false);
      setContrasenasVisibles(new Set());
      return;
    }
    setHistorialAbierto(true);
    setErrorHistorial("");
    setCargandoHistorial(true);
    try {
      const respuesta = await listarHistorialContrasenas(
        credencial?.idCredencial || credencial?.id_credencial,
      );
      setHistorial(Array.isArray(respuesta?.datos) ? respuesta.datos : []);
    } catch (fallo) {
      setErrorHistorial(fallo?.message || "No se pudo cargar el historial.");
    } finally {
      setCargandoHistorial(false);
    }
  };
  return (
    <div
      className="modal-overlay-dashboard z-[100] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4"
      onClick={(evento) => evento.target === evento.currentTarget && cerrar()}
    >
      <FocusTrap focusTrapOptions={opcionesTrampa(panelRef)}>
        <section
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="credencial-secreto-titulo"
          tabIndex={-1}
          className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] max-h-[calc(100dvh-var(--bottom-nav-alto))] w-full max-w-3xl overflow-y-auto rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-5 text-bg-dark shadow-xl outline-none sm:mb-0 sm:rounded-3xl sm:p-7 md:max-w-4xl lg:max-w-5xl xl:max-w-6xl"
        >
          <button
            type="button"
            onClick={cerrar}
            aria-label="Cerrar consulta de contraseña"
            className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary sm:right-4 sm:top-4"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="grid gap-6 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] sm:gap-8">
            <header className="flex flex-col items-center justify-center rounded-2xl border border-border-line bg-white p-6 text-center sm:min-h-64">
              {credencial?.imagen ? (
                <img
                  src={credencial.imagen}
                  alt={`Imagen de ${nombre}`}
                  onError={(evento) => {
                    evento.currentTarget.hidden = true;
                  }}
                  className="h-20 w-20 rounded-2xl border border-border-line object-cover shadow-sm"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="grid h-20 w-20 place-items-center rounded-2xl bg-emerald-primary/10 text-emerald-primary"
                >
                  <Globe className="h-8 w-8" />
                </div>
              )}
              <p className="mt-5 text-sm font-medium text-emerald-primary">
                Recurso guardado
              </p>
              <h2
                id="credencial-secreto-titulo"
                className="mt-1 w-full break-all font-display text-xl font-semibold"
              >
                {nombre}
              </h2>
              {identificadores.map((identificador) => (
                <p
                  key={identificador}
                  className="mt-1 w-full break-all text-sm text-slate-text"
                >
                  {identificador}
                </p>
              ))}
              {nota && (
                <p className="mt-3 w-full break-all text-sm text-slate-text">
                  {nota}
                </p>
              )}
            </header>
            <div className="min-w-0 space-y-3 pt-1 sm:pt-8">
              <div className="flex items-center gap-3 rounded-2xl bg-white px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-text">Nombre de usuario</p>
                  <p className="mt-1 break-all font-medium text-bg-dark">
                    {credencial?.username ||
                      credencial?.usuario ||
                      "Sin usuario asociado"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    copiar(
                      credencial.username || credencial.usuario,
                      "Nombre de usuario",
                    )
                  }
                  disabled={!credencial?.username && !credencial?.usuario}
                  aria-label="Copiar nombre de usuario"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Copy className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <div className="rounded-2xl bg-white px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-text">Contraseña</p>
                    <div
                      className="mt-1 min-h-6 break-all font-mono text-bg-dark"
                      aria-live="polite"
                    >
                      {cargando ? (
                        <span
                          role="status"
                          className="font-sans text-sm text-slate-text"
                        >
                          Consultando contraseña…
                        </span>
                      ) : error ? (
                        <span
                          role="alert"
                          className="font-sans text-sm text-red-700"
                        >
                          {error}
                        </span>
                      ) : contrasena ? (
                        mostrarContrasena ? (
                          contrasena
                        ) : (
                          "••••••••"
                        )
                      ) : (
                        <span className="font-sans text-sm text-slate-text">
                          Sin contraseña guardada
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMostrarContrasena((actual) => !actual)}
                    disabled={cargando || Boolean(error) || !contrasena}
                    aria-pressed={mostrarContrasena}
                    aria-label={
                      mostrarContrasena
                        ? "Ocultar contraseña"
                        : "Mostrar contraseña"
                    }
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {mostrarContrasena ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => copiar(contrasena, "Contraseña")}
                    disabled={cargando || Boolean(error) || !contrasena}
                    aria-label="Copiar contraseña"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Copy className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {avisoCopia && (
                <p role="status" className="px-1 text-sm text-slate-text">
                  {avisoCopia}
                </p>
              )}
            </div>
          </div>
          <section className="mt-5 border-t border-border-line pt-4">
            <button
              type="button"
              onClick={alternarHistorial}
              aria-expanded={historialAbierto}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-emerald-primary hover:bg-emerald-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              <Clock3 className="h-4 w-4" aria-hidden="true" />
              {historialAbierto ? "Ocultar historial" : "Ver historial"}
            </button>
            {historialAbierto && (
              <div className="mt-3 space-y-2" aria-live="polite">
                {cargandoHistorial && <p role="status" className="text-sm text-slate-text">Cargando historial…</p>}
                {errorHistorial && <p role="alert" className="text-sm text-red-700">{errorHistorial}</p>}
                {!cargandoHistorial && !errorHistorial && historial.length === 0 && (
                  <p className="rounded-xl bg-white px-4 py-3 text-sm text-slate-text">No hay contraseñas guardadas en el historial.</p>
                )}
                {historial.map((elemento) => {
                  const visible = contrasenasVisibles.has(elemento.id_historial);
                  return (
                    <article key={elemento.id_historial} className="flex min-w-0 items-center gap-3 rounded-xl bg-white px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-text">
                          {elemento.fecha_guardado ? new Date(elemento.fecha_guardado).toLocaleString() : "Fecha no disponible"}
                        </p>
                        <p className="mt-1 break-all text-xs text-slate-text">
                          Usuario: {elemento.usuario_acceso || "Sin usuario asociado"}
                        </p>
                        <p className="mt-1 break-all font-mono text-sm text-bg-dark">
                          {elemento.contrasena
                            ? visible ? elemento.contrasena : "••••••••"
                            : "Sin contraseña guardada"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setContrasenasVisibles((actuales) => {
                          const nuevas = new Set(actuales);
                          if (nuevas.has(elemento.id_historial)) nuevas.delete(elemento.id_historial);
                          else nuevas.add(elemento.id_historial);
                          return nuevas;
                        })}
                        aria-label={visible ? "Ocultar contraseña histórica" : "Mostrar contraseña histórica"}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                      >
                        {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => copiar(elemento.contrasena, "Contraseña histórica")}
                        aria-label="Copiar contraseña histórica"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                      >
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
          <footer className="mt-6 flex flex-col-reverse gap-3 sm:ml-auto sm:max-w-lg sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={abrirSelectorCompartir}
              disabled={cargando || Boolean(error)}
              aria-label="Compartir credencial"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border-line bg-white px-5 text-sm font-semibold text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              
            </button>
            <button
              type="button"
              onClick={editar}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border-line bg-white px-5 text-sm font-semibold text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Editar
            </button>
            <button
              type="button"
              onClick={() => alEliminar?.(credencial)}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border-line bg-white px-5 text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Eliminar
            </button>
          </footer>
          {selectorCompartirAbierto && (
            <section
              aria-label="Elegir aplicación para compartir"
              className="mt-4 rounded-2xl border border-border-line bg-white p-4"
            >
              <p className="mb-3 text-sm font-semibold text-bg-dark">¿Dónde quieres compartirla?</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => compartirEn("WhatsApp", `https://wa.me/?text=${encodeURIComponent(mensajeCompartir)}`)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-line px-4 text-sm font-medium hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => compartirEn("Telegram", `https://t.me/share/url?url=${encodeURIComponent(url || "")}&text=${encodeURIComponent(mensajeCompartir)}`)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-line px-4 text-sm font-medium hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Telegram
                </button>
                <button
                  type="button"
                  onClick={compartirConOtrasApps}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-line px-4 text-sm font-medium hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  Otras apps
                </button>
                <button
                  type="button"
                  onClick={() => setSelectorCompartirAbierto(false)}
                  className="min-h-11 rounded-xl px-4 text-sm text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                >
                  Cancelar
                </button>
              </div>
            </section>
          )}
          {avisoCompartir && (
            <p role="status" className="mt-3 text-right text-sm text-slate-text">
              {avisoCompartir}
            </p>
          )}
        </section>
      </FocusTrap>
    </div>
  );
}
