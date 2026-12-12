/**
 * @uso        Modal específico para registrar un contacto
 * @funciones  CrearContactoModal({ abierto, alCerrar, triggerRef, alGuardar })
 * @datos      Crea un contacto vinculado al usuario activo
 * @eventos    Submit, Escape y controles de cierre
 * @estados    valores, error y cargando
 * @usadoPor   ContactosPage
 */
import { useEffect, useRef, useState } from "react";
import FocusTrap from "focus-trap-react";
import { BotonCerrar } from "../../../../components/ui";
import { useCierreConEsc } from "../../../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../../../hooks/useRetornoDeFoco";
import { useUsuarioActivo } from "../../../../context/UsuarioActivoContext";
import { crearContacto, crearRelacionContacto, obtenerContactos } from "../../services/contactosService";
import ContactoForm from "../forms/ContactoForm";
import { AlertaGlobal } from "../../../../features/error";

function opcionesTrampa(refPanel) {
  return {
    allowOutsideClick: true,
    escapeDeactivates: false,
    initialFocus: () => refPanel.current,
    returnFocusOnDeactivate: false,
  };
}

/** Crea un contacto y espera el resultado antes de cerrar el diálogo. */
export default function CrearContactoModal({
  abierto,
  alCerrar,
  triggerRef,
  alGuardar,
}) {
  const panelRef = useRef(null);
  const { usuario } = useUsuarioActivo();
  const [valores, setValores] = useState({
    nombre: "",
    telefono: "",
    correo: "",
    cargo: "",
    empresa: "",
    notas: "",
    foto_url: "",
  });
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [contactosDisponibles, setContactosDisponibles] = useState([]);
  const [destinoRelacion, setDestinoRelacion] = useState("");
  const [tipoRelacion, setTipoRelacion] = useState("Conoce a");
  useEffect(() => {
    if (abierto) {
      setValores({
        nombre: "",
        telefono: "",
        correo: "",
        cargo: "",
        empresa: "",
        notas: "",
        foto_url: "",
      });
      setError("");
      obtenerContactos().then((respuesta) => {
        const datos = Array.isArray(respuesta) ? respuesta : respuesta?.datos || respuesta?.data || [];
        setContactosDisponibles(Array.isArray(datos) ? datos : []);
      }).catch(() => setContactosDisponibles([]));
      setDestinoRelacion("");
      setTipoRelacion("Conoce a");
    }
  }, [abierto]);
  useCierreConEsc({
    activo: abierto,
    zIndex: 60,
    alCerrar: () => !cargando && alCerrar(),
  });
  useRetornoDeFoco({ activo: abierto, triggerRef });
  if (!abierto) return null;
  const cambiar = (campo, valor) =>
    setValores((actuales) => ({ ...actuales, [campo]: valor }));
  const enviar = async (evento) => {
    evento.preventDefault();
    if (!usuario?.idUsuario) {
      setError("Inicia sesión para registrar datos en tu cuenta.");
      return;
    }
    setCargando(true);
    setError("");
    const payload = {
      nombre: String(valores.nombre ?? "").trim(),
      telefono: String(valores.telefono ?? "").trim() || null,
      correo: String(valores.correo ?? "").trim() || null,
      notas: String(valores.notas ?? "").trim() || null,
      cargo: String(valores.cargo ?? "").trim() || null,
      empresa: String(valores.empresa ?? "").trim() || null,
      foto_url: String(valores.foto_url ?? "").trim() || null,
    };
    try {
      const respuesta = await crearContacto(payload);
      if (destinoRelacion) {
        const contactoCreado = respuesta?.datos || respuesta?.data || respuesta;
        const idCreado = contactoCreado?.idContacto || contactoCreado?.id_contacto;
        if (!idCreado) throw new Error("El contacto se creó, pero no se pudo obtener su identificador para guardar la relación.");
        await crearRelacionContacto(idCreado, destinoRelacion, tipoRelacion.trim());
      }
      await alGuardar?.();
      alCerrar();
    } catch (fallo) {
      setError(fallo?.message || "No se pudo guardar el contacto.");
    } finally {
      setCargando(false);
    }
  };
  return (
    <div
      className="modal-overlay-dashboard z-[100] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4"
      onClick={(evento) =>
        evento.target === evento.currentTarget && !cargando && alCerrar()
      }
    >
      <FocusTrap focusTrapOptions={opcionesTrampa(panelRef)}>
        <section
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="crear-contacto-titulo"
          tabIndex={-1}
          className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-6 text-bg-dark shadow-xl outline-none sm:mb-0 sm:rounded-3xl"
        >
          <header className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2
                id="crear-contacto-titulo"
                className="font-display text-xl font-semibold"
              >
                Registrar contacto
              </h2>
              <p className="mt-1 text-sm text-slate-text">
                El registro quedará vinculado a{" "}
                {usuario?.nombre || "tu usuario activo"}.
              </p>
            </div>
            <BotonCerrar
              ariaLabel="Cerrar registrar contacto"
              alCerrar={() => !cargando && alCerrar()}
            />
          </header>
          <form onSubmit={enviar} className="space-y-4">
            <ContactoForm
              valores={valores}
              alCambiar={cambiar}
              deshabilitado={cargando}
            />
            <fieldset className="space-y-2 border-t border-border-line/30 pt-4">
              <legend className="text-sm font-semibold">Relación con otro contacto</legend>
              <p className="text-xs text-slate-text">Opcional. Se guardará al crear el contacto.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <select value={destinoRelacion} onChange={(evento) => setDestinoRelacion(evento.target.value)} disabled={cargando} className="min-h-10 rounded-xl border border-border-line px-3 text-sm">
                  <option value="">Seleccionar contacto</option>
                  {contactosDisponibles.map((item) => <option key={item.idContacto || item.id_contacto} value={item.idContacto || item.id_contacto}>{item.nombre || "Contacto sin nombre"}</option>)}
                </select>
                <input value={tipoRelacion} onChange={(evento) => setTipoRelacion(evento.target.value)} maxLength={40} disabled={cargando || !destinoRelacion} placeholder="Tipo de relación" className="min-h-10 rounded-xl border border-border-line px-3 text-sm" />
              </div>
            </fieldset>
            <AlertaGlobal
              tipo="error"
              mensaje={error}
              idBase="CrearContactoModal-error"
            />
            <button
              type="submit"
              disabled={cargando}
              className="min-h-10 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-bg-cream transition-colors hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cargando ? "Guardando…" : "Guardar registro"}
            </button>
          </form>
        </section>
      </FocusTrap>
    </div>
  );
}
