/**
 * @uso        Resumen visual de una credencial, sin renderizar su secreto
 * @funciones  CredencialCard({ credencial, alRevelar, alEditar, alEliminar })
 * @datos      Presenta imagen, recurso y usuario de acceso
 * @eventos    Solicita revelar, editar o eliminar la credencial
 * @estados    Ninguno
 * @usadoPor   CredencialesPage
 */
import { KeyRound, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Favicon } from "../../../../components/ui";

function encontrarFuenteFavicon(credencial) {
  if (credencial.dominio?.trim()) return credencial.dominio;

  const candidatos = [credencial.recurso, credencial.nombre].filter(Boolean);
  const pareceHost = (valor) => {
    const texto = String(valor).trim();
    return /^https?:\/\//i.test(texto)
      || /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}(?::\d+)?(?:[/?#]|$)/i.test(texto)
      || /^localhost(?::\d+)?(?:[/?#]|$)/i.test(texto)
      || /^\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:[/?#]|$)/.test(texto);
  };

  return candidatos.find(pareceHost) || "";
}

export default function CredencialCard({
  credencial,
  alRevelar,
  alEditar,
  alEliminar,
}) {
  const nombre = credencial.nombre || credencial.recurso || credencial.dominio || credencial.ip || "Recurso sin nombre";
  const fuenteFavicon = encontrarFuenteFavicon(credencial);
  const [imagenRota, setImagenRota] = useState("");
  const mostrarImagen = Boolean(credencial.imagen && credencial.imagen !== imagenRota);
  const referencias = [credencial.dominio, credencial.ip]
    .filter((valor) => valor && valor !== nombre)
    .join(" · ");

  return (
    <article className="glass-card flex min-w-0 flex-col items-stretch gap-3 rounded-2xl p-4 shadow-sm transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:gap-4 xl:gap-2 xl:p-3">
      <button
        type="button"
        onClick={alRevelar}
        aria-label={`Abrir credencial ${nombre}`}
        className="flex min-h-16 w-full min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl text-left outline-none transition-colors hover:bg-emerald-primary/5 focus-visible:ring-2 focus-visible:ring-emerald-primary sm:w-auto sm:gap-4 xl:gap-2"
      >
        {mostrarImagen ? (
          <img
            src={credencial.imagen}
            alt=""
            loading="lazy"
            width="48"
            height="48"
            onError={() => setImagenRota(credencial.imagen)}
            className="h-12 w-12 shrink-0 rounded-xl object-cover"
          />
        ) : fuenteFavicon ? (
          <Favicon url={fuenteFavicon} tamano={48} alt="" className="h-12 w-12" />
        ) : (
          <span
            aria-hidden="true"
            className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-emerald-primary/10 text-emerald-primary"
          >
            <KeyRound className="h-5 w-5" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block break-all font-semibold leading-snug text-bg-dark sm:truncate" title={nombre}>
            {nombre}
          </span>
          {referencias && <span className="mt-1 block break-all text-xs leading-snug text-slate-text sm:truncate">{referencias}</span>}
          <span className="mt-1 block break-all text-sm leading-snug text-slate-text sm:truncate">
            Usuario: {credencial.usuario || "Sin usuario asociado"}
          </span>
          <span className="mt-1 block text-xs text-slate-text" aria-label="Contraseña oculta">
            Contraseña <span className="ml-1 font-mono tracking-[0.18em]">••••••••</span>
          </span>
        </span>
      </button>
      <div className="flex shrink-0 items-center justify-end gap-1 border-t border-border-line/70 pt-2 sm:border-0 sm:pt-0">
        <button
          type="button"
          onClick={alEditar}
          aria-label={`Editar ${nombre}`}
          className="grid h-11 w-11 place-items-center rounded-xl text-slate-text transition-colors hover:bg-emerald-primary/10 hover:text-emerald-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
        >
          <Pencil className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={alEliminar}
          aria-label={`Eliminar ${nombre}`}
          className="grid h-11 w-11 place-items-center rounded-xl text-slate-text transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
        >
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
