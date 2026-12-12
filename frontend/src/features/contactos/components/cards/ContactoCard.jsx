/**
 * @uso        Resumen seleccionable de un contacto
 * @funciones  ContactoCard({ contacto, alAbrir })
 * @datos      Presenta nombre, teléfono, correo y notas en tamaño uniforme
 * @eventos    Click, Enter o espacio para abrir detalle
 * @estados    Ninguno
 * @usadoPor   ContactosPage
 */
import { Mail, Phone, StickyNote, UserRound } from "lucide-react";
import { useTema } from "../../../../context/TemaContext";
import {
  formatearTelefonoColombia,
  separarTelefonosContacto,
} from "../../../../utils/formatoTelefono";
import { separarCorreosContacto } from "../../../../utils/formatoCorreo";

/** Presenta el resumen del contacto y delega su apertura. */
export default function ContactoCard({ contacto, alAbrir }) {
  const { tema } = useTema();
  const temaOscuro = tema === "oscuro";
  const superficie = temaOscuro
    ? "border-border-line/50 bg-bg-dark/90 hover:bg-bg-dark/80"
    : "border-slate-300 bg-slate-100 shadow-md hover:bg-slate-200";
  const telefonos = separarTelefonosContacto(contacto.telefono);
  const telefonoCompleto = telefonos.map(formatearTelefonoColombia).join(", ");
  const correos = separarCorreosContacto(contacto.correo);
  const correoCompleto = correos.join(", ");
  const puesto = [contacto.cargo, contacto.empresa].filter(Boolean).join(" · ");

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={alAbrir}
      onKeyDown={(evento) => {
        if (evento.key === "Enter" || evento.key === " ") {
          evento.preventDefault();
          alAbrir(evento);
        }
      }}
      aria-label={`Ver contacto ${contacto.nombre || "sin nombre"}`}
      className={`flex h-64 min-h-64 w-full cursor-pointer flex-col overflow-hidden rounded-xl border p-4 text-left transition-colors hover:border-emerald-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary ${superficie}`}
    >
      <div className="flex min-h-14 items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-primary/10 text-emerald-primary">
          {contacto.foto_url ? (
            <img
              src={contacto.foto_url}
              alt={`Imagen de ${contacto.nombre}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <UserRound className="h-6 w-6" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h2
            className="truncate font-display text-lg font-semibold text-bg-dark"
            title={contacto.nombre || "Contacto sin nombre"}
          >
            {contacto.nombre || "Contacto sin nombre"}
          </h2>
          <p className="truncate text-xs text-emerald-primary" title={puesto || "Sin trabajo"}>
            {puesto || "Sin trabajo"}
          </p>
        </div>
      </div>

      <dl className="mt-4 flex min-h-0 flex-1 flex-col justify-between gap-2 overflow-hidden text-sm">
        <div className="flex min-w-0 items-center gap-2 text-slate-text">
          <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
          <dt className="sr-only">Teléfono</dt>
          <dd className="flex min-w-0 items-center gap-2">
            <span className="truncate" title={telefonoCompleto || "Sin teléfono"}>
              {telefonos.length
                ? formatearTelefonoColombia(telefonos[0])
                : "Sin teléfono"}
            </span>
            {telefonos.length > 1 && (
              <span
                className="shrink-0"
                aria-label={`${telefonos.length - 1} teléfonos adicionales`}
                title={telefonos.slice(1).map(formatearTelefonoColombia).join(", ")}
              >
                ...
              </span>
            )}
          </dd>
        </div>

        <div className="flex min-w-0 items-center gap-2 text-slate-text">
          <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
          <dt className="sr-only">Correo</dt>
          <dd className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate" title={correoCompleto || "Sin correo"}>
              {correos.length ? correos[0] : "Sin correo"}
            </span>
            {correos.length > 1 && (
              <span
                className="shrink-0"
                aria-label={`${correos.length - 1} correos adicionales`}
                title={correos.slice(1).join(", ")}
              >
                ...
              </span>
            )}
          </dd>
        </div>

        <div className="flex min-h-0 items-start gap-2 text-slate-text">
          <StickyNote className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <dt className="sr-only">Notas</dt>
          <dd
            className="line-clamp-2 min-w-0 flex-1 break-words"
            title={contacto.notas || "Sin notas"}
          >
            {contacto.notas || "Sin notas"}
          </dd>
        </div>
      </dl>
    </article>
  );
}
