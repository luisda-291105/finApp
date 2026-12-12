/**
 * @uso        Crear o editar los campos visibles de una credencial
 * @funciones  CredencialFormularioModal({ credencial, abierto, triggerRef, alCerrar, alGuardar })
 * @datos      Envía nombre, dominio, usuario, URL de imagen y contraseña sin precargar el secreto
 * @eventos    Submit, cambios de campos y cierre del diálogo
 * @estados    valores, vistaPrevia, error, guardando, mostrarContrasena
 * @usadoPor   CredencialesPage
 */
import { useEffect, useRef, useState } from "react";
import FocusTrap from "focus-trap-react";
import { Eye, EyeOff, X, Plus } from "lucide-react";
import { Favicon } from "../../../../components/ui";
import { useCierreConEsc } from "../../../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../../../hooks/useRetornoDeFoco";
import {
  generarNombreDesdeDominio,
  normalizarNombreCredencial,
} from "../../utils/generarNombreDesdeDominio";
import { urlFaviconProveedor } from "../../../../utils/favicon";
import DuplicadoCredencialModal from "./DuplicadoCredencialModal";

function opcionesTrampa(refPanel) {
  return {
    allowOutsideClick: true,
    escapeDeactivates: false,
    initialFocus: () => refPanel.current,
    returnFocusOnDeactivate: false,
  };
}

export default function CredencialFormularioModal({
  credencial,
  abierto,
  triggerRef,
  alCerrar,
  alGuardar,
}) {
  const panelRef = useRef(null);
  const guardadoEnCursoRef = useRef(false);
  const nombreGeneradoRef = useRef("");
  const [valores, setValores] = useState({
    nombre: "",
    dominio: "",
    usuario: "",
    contrasena: "",
    imagen: "",
    descripcion: "",
  });
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [limpiarContrasena, setLimpiarContrasena] = useState(false);
  const [cambiosPendientes, setCambiosPendientes] = useState(false);
  const [duplicado, setDuplicado] = useState(null);
  const [solicitudPendiente, setSolicitudPendiente] = useState(null);
  const [camposExpandidos, setCamposExpandidos] = useState({
    imagen: false,
    nombre: false,
    dominio: false,
    usuario: false,
    contrasena: false,
    descripcion: false,
  });

  useEffect(() => {
    if (!abierto) return;
    const imagenGuardada = String(credencial?.imagen ?? credencial?.imagen_url ?? "");
    const imagenUrl = /^https?:\/\//i.test(imagenGuardada) ? imagenGuardada : "";
    const fuente = String(credencial?.dominio || "");
    setValores({
      nombre: String(credencial?.nombre || (!credencial?.dominio ? credencial?.recurso : "") || ""),
      dominio: String(credencial?.dominio || ""),
      usuario: String(credencial?.usuario || ""),
      descripcion: String(credencial?.descripcion || ""),
      contrasena: "",
      imagen: imagenUrl || urlFaviconProveedor(fuente),
    });
    setError("");
    setMostrarContrasena(false);
    setLimpiarContrasena(false);
    setCambiosPendientes(false);
    setDuplicado(null);
    setSolicitudPendiente(null);
    nombreGeneradoRef.current = "";
  }, [abierto, credencial]);

  const cerrar = () => {
    if (guardando || duplicado) return;
    if (cambiosPendientes && !window.confirm("¿Descartar los cambios de esta credencial?")) return;
    alCerrar();
  };

  useCierreConEsc({ activo: abierto && !duplicado, zIndex: 60, alCerrar: cerrar });
  useRetornoDeFoco({ activo: abierto, triggerRef });

  if (!abierto) return null;

  const cambiar = (campo, valor) => {
    setValores((actuales) => ({ ...actuales, [campo]: valor }));
    if (campo === "nombre") nombreGeneradoRef.current = "";
    setCambiosPendientes(true);
  };

  const alternarCampo = (campo) => {
    setCamposExpandidos((actuales) => ({ ...actuales, [campo]: !actuales[campo] }));
  };

  const cambiarDominio = (dominio) => {
    setValores((actuales) => {
      const faviconAnterior = urlFaviconProveedor(actuales.dominio);
      const imagen = !actuales.imagen || (faviconAnterior && actuales.imagen === faviconAnterior)
        ? urlFaviconProveedor(dominio)
        : actuales.imagen;
      const nombreActual = actuales.nombre.trim();
      const puedeSugerir = !nombreActual || nombreActual === nombreGeneradoRef.current;
      if (!puedeSugerir) return { ...actuales, dominio, imagen };

      const nombreGenerado = generarNombreDesdeDominio(dominio);
      nombreGeneradoRef.current = nombreGenerado;
      return { ...actuales, dominio, imagen, nombre: nombreGenerado };
    });
    setCambiosPendientes(true);
  };

  const ejecutarGuardado = async (payload, confirmarDuplicado) => {
    if (guardadoEnCursoRef.current) return;
    guardadoEnCursoRef.current = true;
    setGuardando(true);
    setError("");
    try {
      await alGuardar(payload, credencial?.idCredencial, { confirmarDuplicado });
      setCambiosPendientes(false);
      setDuplicado(null);
      setSolicitudPendiente(null);
      alCerrar();
    } catch (fallo) {
      const datosFallo = fallo?.datos?.datos || fallo?.datos;
      const esDuplicado =
        fallo?.status === 409 &&
        (datosFallo?.codigo === "DUPLICADO_EXACTO" || datosFallo?.codigo === "CASI_DUPLICADO");
      if (esDuplicado) {
        setDuplicado(datosFallo);
        setSolicitudPendiente(payload);
      } else {
        setError(fallo?.message || "No se pudo guardar la credencial.");
      }
    } finally {
      guardadoEnCursoRef.current = false;
      setGuardando(false);
    }
  };

  const enviar = (evento) => {
    evento.preventDefault();
    const nombre = (valores.nombre ?? "").trim();
    const dominio = (valores.dominio ?? "").trim();
    const usuario = (valores.usuario ?? "").trim();
    const contrasena = String(valores.contrasena ?? "");
    if (nombre.length > 255 || dominio.length > 255 || usuario.length > 255) {
      setError("Nombre, dominio y usuario admiten hasta 255 caracteres.");
      return;
    }
    if (contrasena.length > 2048) {
      setError("La contraseña admite hasta 2048 caracteres.");
      return;
    }
    const imagen = (valores.imagen ?? "").trim();
    if (imagen && !/^https?:\/\//i.test(imagen)) {
      setError("La URL de la imagen debe empezar por http:// o https://.");
      return;
    }
    if (imagen.length > 2048) {
      setError("La URL de la imagen admite hasta 2048 caracteres.");
      return;
    }
    ejecutarGuardado({
      nombre,
      dominio,
      usuario,
      descripcion: (valores.descripcion ?? "").trim(),
      imagen,
      contrasena: limpiarContrasena ? "" : contrasena === "" ? null : contrasena,
    }, false);
  };

  const confirmarDuplicado = () => {
    if (!solicitudPendiente) return;
    ejecutarGuardado(solicitudPendiente, true);
  };

  const esEdicion = Boolean(credencial);
  const titulo = esEdicion ? "Editar credencial" : "Nueva credencial";
  const urlImagen = valores.imagen;
  const fuenteFavicon = valores.dominio;

  return (
    <>
    <div
      className="modal-overlay-dashboard z-[100] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4"
      onClick={(evento) => evento.target === evento.currentTarget && cerrar()}
    >
      <FocusTrap active={!duplicado} focusTrapOptions={opcionesTrampa(panelRef)}>
        <section
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="credencial-formulario-titulo"
          tabIndex={-1}
          className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-5 text-bg-dark shadow-xl outline-none sm:mb-0 sm:rounded-3xl sm:p-7"
        >
          <header className="mb-6 flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-emerald-primary">Bóveda personal</p>
              <h2 id="credencial-formulario-titulo" className="mt-1 font-display text-2xl font-semibold">
                {titulo}
              </h2>
              {esEdicion && <p className="mt-1 text-sm text-slate-text">La contraseña actual se conserva si dejas este campo vacío.</p>}
            </div>
            <button type="button" onClick={cerrar} aria-label="Cerrar formulario" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>
          <form onSubmit={enviar} className="space-y-4">
            {/* Campo Imagen - colapsable */}
            <div>
              {camposExpandidos.imagen ? (
                <div className="space-y-3 animate-slide-down">
                  <span className="block text-sm font-medium">Imagen</span>
                  <div className="flex items-center gap-4">
                    {valores.imagen ? (
                      <img src={valores.imagen} alt="Vista previa de la imagen" className="h-14 w-14 rounded-xl border border-border-line object-cover" />
                    ) : (
                      <Favicon
                        url={fuenteFavicon}
                        tamano={56}
                        alt="Favicon del sitio"
                        className="h-14 w-14"
                      />
                    )}
                  </div>
                  <label htmlFor="credencial-imagen-url" className="block text-sm font-medium">URL de la imagen</label>
                  <input id="credencial-imagen-url" type="url" inputMode="url" value={urlImagen} onChange={(evento) => cambiar("imagen", evento.target.value)} maxLength={2048} disabled={guardando} placeholder="https://ejemplo.com/imagen.png" className="min-h-12 w-full rounded-xl border border-border-line bg-white px-4 text-bg-dark outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50" />
                  {urlImagen ? (
                    <p className="mt-2 break-all text-xs text-slate-text">Imagen desde: {urlImagen}</p>
                  ) : fuenteFavicon ? (
                    <p className="mt-2 break-all text-xs text-slate-text">Vista previa: icono del sitio {fuenteFavicon}</p>
                  ) : null}
                  <button type="button" onClick={() => alternarCampo("imagen")} className="text-sm text-emerald-primary hover:underline">Ocultar imagen</button>
                </div>
              ) : (
                <button type="button" onClick={() => alternarCampo("imagen")} className="flex items-center gap-2 w-full rounded-xl border border-border-line bg-white/10 px-4 py-3 text-left text-sm font-medium text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  <Plus className="h-5 w-5 text-emerald-primary shrink-0" aria-hidden="true" />
                  Añadir imagen
                </button>
              )}
            </div>

            {/* Campo Nombre - colapsable */}
            <div>
              {camposExpandidos.nombre ? (
                <div className="space-y-2 animate-slide-down">
                  <label htmlFor="credencial-nombre" className="block text-sm font-medium">Nombre</label>
                  <input id="credencial-nombre" value={valores.nombre} onChange={(evento) => cambiar("nombre", normalizarNombreCredencial(evento.target.value))} maxLength={255} autoComplete="off" placeholder="Ej. coddy" className="min-h-12 w-full rounded-xl border border-border-line bg-white px-4 text-bg-dark outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20" />
                  <button type="button" onClick={() => alternarCampo("nombre")} className="text-sm text-emerald-primary hover:underline">Ocultar nombre</button>
                </div>
              ) : (
                <button type="button" onClick={() => alternarCampo("nombre")} className="flex items-center gap-2 w-full rounded-xl border border-border-line bg-white/10 px-4 py-3 text-left text-sm font-medium text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  <Plus className="h-5 w-5 text-emerald-primary shrink-0" aria-hidden="true" />
                  Añadir nombre
                </button>
              )}
            </div>

            {/* Campo Dominio - colapsable */}
            <div>
              {camposExpandidos.dominio ? (
                <div className="space-y-2 animate-slide-down">
                  <label htmlFor="credencial-dominio" className="block text-sm font-medium">Dominio</label>
                  <input id="credencial-dominio" value={valores.dominio} onChange={(evento) => cambiarDominio(evento.target.value)} maxLength={255} autoComplete="url" placeholder="Ej. servidor.example.com" className="min-h-12 w-full rounded-xl border border-border-line bg-white px-4 text-bg-dark outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20" />
                  <button type="button" onClick={() => alternarCampo("dominio")} className="text-sm text-emerald-primary hover:underline">Ocultar dominio</button>
                </div>
              ) : (
                <button type="button" onClick={() => alternarCampo("dominio")} className="flex items-center gap-2 w-full rounded-xl border border-border-line bg-white/10 px-4 py-3 text-left text-sm font-medium text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  <Plus className="h-5 w-5 text-emerald-primary shrink-0" aria-hidden="true" />
                  Añadir dominio
                </button>
              )}
            </div>
            {/* Campo Descripción - colapsable */}
            <div>
              {camposExpandidos.descripcion ? (
                <div className="space-y-2 animate-slide-down">
                  <label htmlFor="credencial-descripcion" className="block text-sm font-medium">Descripción</label>
                  <textarea
                    id="credencial-descripcion"
                    value={valores.descripcion}
                    onChange={(evento) => cambiar("descripcion", evento.target.value)}
                    maxLength={500}
                    rows={3}
                    placeholder="Notas o descripción opcional"
                    className="min-h-20 w-full rounded-xl border border-border-line bg-white px-4 py-3 text-bg-dark outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20"
                  />
                  <button type="button" onClick={() => alternarCampo("descripcion")} className="text-sm text-emerald-primary hover:underline">Ocultar descripción</button>
                </div>
              ) : (
                <button type="button" onClick={() => alternarCampo("descripcion")} className="flex items-center gap-2 w-full rounded-xl border border-border-line bg-white/10 px-4 py-3 text-left text-sm font-medium text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  <Plus className="h-5 w-5 text-emerald-primary shrink-0" aria-hidden="true" />
                  Añadir descripción
                </button>
              )}
            </div>

            {/* Campo Contraseña - colapsable */}
            <div>
              {camposExpandidos.contrasena ? (
                <div className="space-y-2 animate-slide-down">
                  <label htmlFor="credencial-contrasena" className="block text-sm font-medium">{esEdicion ? "Nueva contraseña" : "Contraseña"}</label>
                  <div className="relative">
                    <input id="credencial-contrasena" type={mostrarContrasena ? "text" : "password"} value={valores.contrasena} onChange={(evento) => cambiar("contrasena", evento.target.value)} maxLength={2048} autoComplete="new-password" placeholder={esEdicion ? "Deja en blanco para conservarla" : "Escribe la contraseña o clave"} className="min-h-12 w-full rounded-xl border border-border-line bg-white px-4 pr-14 text-bg-dark outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20" />
                    <button type="button" onClick={() => setMostrarContrasena((actual) => !actual)} aria-label={mostrarContrasena ? "Ocultar contraseña escrita" : "Mostrar contraseña escrita"} aria-pressed={mostrarContrasena} className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-lg text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                      {mostrarContrasena ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                    </button>
                  </div>
                  <button type="button" onClick={() => alternarCampo("contrasena")} className="text-sm text-emerald-primary hover:underline">Ocultar contraseña</button>
                  {esEdicion && (
                    <label className="flex items-center gap-2 text-sm text-slate-text">
                      <input
                        type="checkbox"
                        checked={limpiarContrasena}
                        onChange={(evento) => setLimpiarContrasena(evento.target.checked)}
                        className="h-4 w-4 accent-emerald-primary"
                      />
                      Eliminar la contraseña guardada
                    </label>
                  )}
                </div>
              ) : (
                <button type="button" onClick={() => alternarCampo("contrasena")} className="flex items-center gap-2 w-full rounded-xl border border-border-line bg-white/10 px-4 py-3 text-left text-sm font-medium text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  <Plus className="h-5 w-5 text-emerald-primary shrink-0" aria-hidden="true" />
                  Añadir contraseña
                </button>
              )}
            </div>

            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <footer className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={cerrar} disabled={guardando} className="min-h-11 rounded-xl border border-border-line px-5 text-sm font-semibold hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50">Cancelar</button>
              <button type="submit" disabled={guardando} className="min-h-11 rounded-xl bg-emerald-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{guardando ? "Guardando…" : esEdicion ? "Guardar cambios" : "Guardar credencial"}</button>
            </footer>
          </form>
        </section>
      </FocusTrap>
    </div>
    <DuplicadoCredencialModal
      duplicado={duplicado}
      guardando={guardando}
      alCerrar={() => {
        setDuplicado(null);
        setSolicitudPendiente(null);
      }}
      alConfirmar={confirmarDuplicado}
    />
    </>
  );
}
