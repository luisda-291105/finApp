/**
 * @uso        Campos del formulario para crear un contacto
 * @funciones  ContactoForm({ valores, alCambiar, deshabilitado })
 * @datos      Controla nombre, teléfono y notas
 * @eventos    Cambios de campos
 * @estados    Controlados por el modal padre
 * @usadoPor   CrearContactoModal
 */
import TelefonosInput from "./TelefonosInput";
import CorreosInput from "./CorreosInput";

/** Renderiza los campos controlados del contacto. */
export default function ContactoForm({ valores, alCambiar, deshabilitado }) {
  return (
    <>
      <label
        className="flex flex-col gap-1.5 text-sm font-medium"
        htmlFor="registro-contacto-nombre"
      >
        Nombre
        <input
          id="registro-contacto-nombre"
          required
          maxLength={100}
          value={valores.nombre}
          placeholder="Ej. Laura Gómez"
          onChange={(evento) => alCambiar("nombre", evento.target.value)}
          disabled={deshabilitado}
          className="w-full min-w-0 rounded-xl border border-border-line bg-bg-cream px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"
        />
      </label>
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        <label htmlFor="registro-contacto-telefono">Teléfono</label>
        <TelefonosInput
          id="registro-contacto-telefono"
          valor={valores.telefono}
          alCambiar={(nuevoValor) => alCambiar("telefono", nuevoValor)}
          deshabilitado={deshabilitado}
        />
      </div>
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        <label htmlFor="registro-contacto-correo">Correo electrónico</label>
        <CorreosInput
          id="registro-contacto-correo"
          valor={valores.correo || ""}
          alCambiar={(nuevoValor) => alCambiar("correo", nuevoValor)}
          deshabilitado={deshabilitado}
        />
      </div>
      <label
        className="flex flex-col gap-1.5 text-sm font-medium"
        htmlFor="registro-contacto-cargo"
      >
        Cargo
        <input
          id="registro-contacto-cargo"
          maxLength={150}
          value={valores.cargo || ""}
          placeholder="Ej. Analista financiero"
          onChange={(evento) => alCambiar("cargo", evento.target.value)}
          disabled={deshabilitado}
          className="w-full min-w-0 rounded-xl border border-border-line bg-bg-cream px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"
        />
      </label>
      <label
        className="flex flex-col gap-1.5 text-sm font-medium"
        htmlFor="registro-contacto-empresa"
      >
        Empresa
        <input
          id="registro-contacto-empresa"
          maxLength={150}
          value={valores.empresa || ""}
          placeholder="Ej. FinApp"
          onChange={(evento) => alCambiar("empresa", evento.target.value)}
          disabled={deshabilitado}
          className="w-full min-w-0 rounded-xl border border-border-line bg-bg-cream px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"
        />
      </label>
      <label
        className="flex flex-col gap-1.5 text-sm font-medium"
        htmlFor="registro-contacto-notas"
      >
        Notas
        <textarea
          id="registro-contacto-notas"
          maxLength={500}
          rows={3}
          value={valores.notas}
          placeholder="Añade notas sobre este contacto"
          onChange={(evento) => alCambiar("notas", evento.target.value)}
          disabled={deshabilitado}
          className="w-full min-w-0 resize-y rounded-xl border border-border-line bg-bg-cream px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="registro-contacto-foto-url">
        Imagen desde URL
        <input
          id="registro-contacto-foto-url"
          type="url"
          maxLength={2048}
          value={valores.foto_url || ""}
          placeholder="https://ejemplo.com/foto.jpg"
          onChange={(evento) => alCambiar("foto_url", evento.target.value)}
          disabled={deshabilitado}
          className="w-full min-w-0 rounded-xl border border-border-line bg-bg-cream px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"
        />
      </label>
    </>
  );
}
