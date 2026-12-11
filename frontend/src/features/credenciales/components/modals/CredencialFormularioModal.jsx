/**
 * @uso        Crear o editar los campos visibles de una credencial
 * @funciones  CredencialFormularioModal({ credencial, abierto, triggerRef, alCerrar, alGuardar })
 * @datos      Envía nombre, dominio, IP, usuario, imagen y contraseña sin precargar el secreto
 * @eventos    Submit, selección de imagen, revelado local y cierre del diálogo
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
import DuplicadoCredencialModal from "./DuplicadoCredencialModal";

const MAX_IMAGEN_BYTES = 2 * 1024 * 1024;
const TIPOS_IMAGEN = ["image/png", "image/jpeg", "image/gif", "image/webp"];

function opcionesTrampa(refPanel) {
  return {
    allowOutsideClick: true,
    escapeDeactivates: false,
    initialFocus: () => refPanel.current,
    returnFocusOnDeactivate: false,
  };
}

function leerImagen(archivo) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result || ""));
    lector.onerror = () => rechazar(new Error("No se pudo leer la imagen."));
    lector.readAsDataURL(archivo);
  });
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
    ip: "",
    usuario: "",
    contrasena: "",
    imagen: "",
    descripcion: "",
  });
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [leyendoImagen, setLeyendoImagen] = useState(false);
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [cambiosPendientes, setCambiosPendientes] = useState(false);
  const [duplicado, setDuplicado] = useState(null);
  const [solicitudPendiente, setSolicitudPendiente] = useState(null);
  const [camposExpandidos, setCamposExpandidos] = useState({
    imagen: false,
    nombre: false,
    dominio: false,
    ip: false,
    usuario: false,
    contrasena: false,
    descripcion: false,
  });

  useEffect(() => {
    if (!abierto) return;
    setValores({
      nombre: String(credencial?.nombre || (!credencial?.dominio && !credencial?.ip ? credencial?.recurso : "") || ""),
      dominio: String(credencial?.dominio || ""),
      ip: String(credencial?.ip || ""),
      usuario: String(credencial?.usuario || ""),
      descripcion: String(credencial?.descripcion || ""),
      contrasena: "",
      imagen: String(credencial?.imagen || ""),
    });
    setError("");
    setMostrarContrasena(false);
    setCambiosPendientes(false);
    setDuplicado(null);
    setSolicitudPendiente(null);
    nombreGeneradoRef.current = "";
  }, [abierto, credencial]);

  const cerrar = () => {
    if (guardando || leyendoImagen || duplicado) return;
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
      const nombreActual = actuales.nombre.trim();
      const puedeSugerir = !nombreActual || nombreActual === nombreGeneradoRef.current;
      if (!puedeSugerir) return { ...actuales, dominio };

      const nombreGenerado = generarNombreDesdeDominio(dominio);
      nombreGeneradoRef.current = nombreGenerado;
      return { ...actuales, dominio, nombre: nombreGenerado };
    });
    setCambiosPendientes(true);
  };

  const seleccionarImagen = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    if (!TIPOS_IMAGEN.includes(archivo.type)) {
      setError("Usa una imagen PNG, JPG, GIF o WebP.");
      return;
    }
    if (archivo.size > MAX_IMAGEN_BYTES) {
      setError("La imagen no puede superar 2 MB.");
      return;
    }
    setLeyendoImagen(true);
    setError("");
    try {
      cambiar("imagen", await leerImagen(archivo));
    } catch (fallo) {
      setError(fallo.message || "No se pudo leer la imagen.");
    } finally {
      setLeyendoImagen(false);
    }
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
      const esDuplicado =
        fallo?.status === 409 &&
        (fallo?.datos?.codigo === "DUPLICADO_EXACTO" || fallo?.datos?.codigo === "CASI_DUPLICADO");
      if (esDuplicado) {
        setDuplicado(fallo.datos);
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
    const ip = (valores.ip ?? "").trim();
    const usuario = (valores.usuario ?? "").trim();
    const contrasena = (valores.contrasena ?? "").trim();
    if (nombre.length > 255 || dominio.length > 255 || ip.length > 45 || usuario.length > 255) {
      setError("Nombre y dominio admiten hasta 255 caracteres, la IP 45 y el usuario 255.");
      return;
    }
    if (contrasena.length > 2048) {
      setError("La contraseña admite hasta 2048 caracteres.");
      return;
    }
    const imagen = (valores.imagen ?? "").trim();
    const imagenEsArchivo = imagen.startsWith("data:");
    if (!imagenEsArchivo && imagen && !/^https?:\/\//i.test(imagen)) {
      setError("La URL de la imagen debe empezar por http:// o https://.");
      return;
    }
    if (!imagenEsArchivo && imagen.length > 2048) {
      setError("La URL de la imagen admite hasta 2048 caracteres.");
      return;
    }
    ejecutarGuardado({
      nombre,
      dominio,
      ip,
      usuario,
      descripcion: (valores.descripcion ?? "").trim(),
      imagen,
      contrasena: contrasena || null,
    }, false);
  };

  const confirmarDuplicado = () => {
    if (!solicitudPendiente) return;
    ejecutarGuardado(solicitudPendiente, true);
  };

  const esEdicion = Boolean(credencial);
  const titulo = esEdicion ? "Editar credencial" : "Nueva credencial";
  const imagenEsArchivo = valores.imagen.startsWith("data:");
  const urlImagen = imagenEsArchivo ? "" : valores.imagen;
  const fuenteFavicon = valores.dominio || valores.ip;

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
                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-border-line px-3 text-sm font-medium hover:bg-black/5 focus-within:ring-2 focus-within:ring-emerald-primary">
                        {leyendoImagen ? "Leyendo imagen…" : "Elegir imagen"}
                        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={seleccionarImagen} disabled={guardando || leyendoImagen} className="sr-only" />
                      </label>
                      {valores.imagen && <button type="button" onClick={() => cambiar("imagen", "")} disabled={guardando} className="min-h-11 rounded-xl px-3 text-sm text-slate-text underline decoration-border-line underline-offset-4 hover:text-bg-dark">Quitar imagen</button>}
                    </div>
                  </div>
                  <label htmlFor="credencial-imagen-url" className="block text-sm font-medium">URL de la imagen</label>
                  <input id="credencial-imagen-url" type="url" inputMode="url" value={urlImagen} onChange={(evento) => cambiar("imagen", evento.target.value)} maxLength={2048} disabled={guardando || leyendoImagen} placeholder="https://ejemplo.com/imagen.png" className="min-h-12 w-full rounded-xl border border-border-line bg-white px-4 text-bg-dark outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20 disabled:opacity-50" />
                  {imagenEsArchivo ? (
                    <p className="mt-2 text-xs text-slate-text">Origen: archivo cargado desde tu dispositivo. Escribe una URL o elige otro archivo para reemplazarlo.</p>
                  ) : urlImagen ? (
                    <p className="mt-2 break-all text-xs text-slate-text">Origen de la imagen: {urlImagen}</p>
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

            {/* Campo IP - colapsable */}
            <div>
              {camposExpandidos.ip ? (
                <div className="space-y-2 animate-slide-down">
                  <label htmlFor="credencial-ip" className="block text-sm font-medium">IP</label>
                  <input id="credencial-ip" value={valores.ip} onChange={(evento) => cambiar("ip", evento.target.value)} maxLength={45} autoComplete="off" placeholder="Ej. 192.168.1.1" className="min-h-12 w-full rounded-xl border border-border-line bg-white px-4 text-bg-dark outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20" />
                  <button type="button" onClick={() => alternarCampo("ip")} className="text-sm text-emerald-primary hover:underline">Ocultar IP</button>
                </div>
              ) : (
                <button type="button" onClick={() => alternarCampo("ip")} className="flex items-center gap-2 w-full rounded-xl border border-border-line bg-white/10 px-4 py-3 text-left text-sm font-medium text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  <Plus className="h-5 w-5 text-emerald-primary shrink-0" aria-hidden="true" />
                  Añadir IP
                </button>
              )}
            </div>

            {/* Campo Usuario - colapsable */}
            <div>
              {camposExpandidos.usuario ? (
                <div className="space-y-2 animate-slide-down">
                  <label htmlFor="credencial-usuario" className="block text-sm font-medium">Usuario</label>
                  <input id="credencial-usuario" value={valores.usuario} onChange={(evento) => cambiar("usuario", evento.target.value)} maxLength={255} autoComplete="username" placeholder="Nombre de usuario o cuenta" className="min-h-12 w-full rounded-xl border border-border-line bg-white px-4 text-bg-dark outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20" />
                  <button type="button" onClick={() => alternarCampo("usuario")} className="text-sm text-emerald-primary hover:underline">Ocultar usuario</button>
                </div>
              ) : (
                <button type="button" onClick={() => alternarCampo("usuario")} className="flex items-center gap-2 w-full rounded-xl border border-border-line bg-white/10 px-4 py-3 text-left text-sm font-medium text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  <Plus className="h-5 w-5 text-emerald-primary shrink-0" aria-hidden="true" />
                  Añadir usuario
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
              <button type="button" onClick={cerrar} disabled={guardando || leyendoImagen} className="min-h-11 rounded-xl border border-border-line px-5 text-sm font-semibold hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50">Cancelar</button>
              <button type="submit" disabled={guardando || leyendoImagen} className="min-h-11 rounded-xl bg-emerald-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{guardando ? "Guardando…" : esEdicion ? "Guardar cambios" : "Guardar credencial"}</button>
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
