import { Plus, RefreshCw, Search } from "lucide-react";

function IconoFiltrar() {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="currentColor"
    >
      <rect width="320" height="32" x="96" y="197.333" />
      <rect width="176" height="32" x="168" y="298.667" />
      <rect width="80" height="32" x="216" y="400" />
      <rect width="416" height="32" x="48" y="96" />
    </svg>
  );
}

function IconoImportar() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-file-earmark-arrow-down" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8.5 6.5a.5.5 0 0 0-1 0v3.793L6.354 9.146a.5.5 0 1 0-.708.708l2 2a.5.5 0 0 0 .708 0l2-2a.5.5 0 0 0-.708-.708L8.5 10.293z" />
      <path d="M14 14V4.5L9.5 0H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2M9.5 3A1.5 1.5 0 0 0 11 4.5h2V14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h5.5z" />
    </svg>
  );
}

function IconoExportar() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-file-earmark-arrow-up" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8.5 11.5a.5.5 0 0 1-1 0V7.707L6.354 8.854a.5.5 0 1 1-.708-.708l2-2a.5.5 0 0 1 .708 0l2 2a.5.5 0 0 1-.708.708L8.5 7.707z" />
      <path d="M14 14V4.5L9.5 0H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2M9.5 3A1.5 1.5 0 0 0 11 4.5h2V14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h5.5z" />
    </svg>
  );
}

export default function ContactosToolbar({
  busqueda,
  alCambiarBusqueda,
  origenFiltro,
  alBuscar,
  alFiltrarOrigen,
  alActualizar,
  alImportarArchivo,
  alExportarArchivo,
  alCrear,
  refs,
}) {
  const botonOrigen = (
    <button
      ref={refs.origen}
      type="button"
      onClick={alFiltrarOrigen}
      aria-label={
        origenFiltro === "TODOS"
          ? "Filtrar contactos por origen"
          : `Origen seleccionado: ${origenFiltro}`
      }
      title={
        origenFiltro === "TODOS"
          ? "Filtrar por origen"
          : `Origen: ${origenFiltro}`
      }
      aria-pressed={origenFiltro !== "TODOS"}
      className={`inline-flex min-h-11 items-center justify-center rounded-lg border px-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-accent ${origenFiltro === "TODOS" ? "border-border-line bg-bg-cream text-bg-dark hover:border-emerald-primary" : "border-emerald-primary bg-emerald-primary/10 text-emerald-primary"}`}
    >
      <IconoFiltrar />
    </button>
  );

  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium text-emerald-primary">
          FinApp / Panel
        </p>
        <h1
          id="dashboard-title"
          className="mt-1 font-display text-3xl font-medium text-bg-dark"
        >
          Contactos
        </h1>
      </div>
      <div className="flex w-full flex-nowrap items-center gap-2 overflow-x-auto sm:w-auto sm:flex-none">
        <label className="relative hidden min-w-0 sm:flex sm:items-center">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-text"
            aria-hidden="true"
          />
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => alCambiarBusqueda(evento.target.value)}
            placeholder="Buscar contactos"
            aria-label="Buscar contactos por nombre, correo, teléfono, cargo o empresa"
            className="min-h-10 w-full rounded-lg border border-border-line bg-bg-cream pl-9 pr-3 text-sm text-bg-dark placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary sm:w-40 lg:w-56"
          />
        </label>
        <button
          ref={refs.busqueda}
          type="button"
          onClick={alBuscar}
          aria-label="Buscar contactos"
          title="Buscar contactos"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-line bg-bg-cream text-bg-dark hover:border-emerald-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-accent sm:hidden"
        >
          <Search className="h-5 w-5" aria-hidden="true" />
        </button>
        {botonOrigen}
        <button type="button" onClick={alImportarArchivo} aria-label="Importar contactos desde archivo" title="Importar CSV, Excel o VCF" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border-line bg-bg-cream px-3 text-bg-dark hover:border-emerald-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"><IconoImportar /></button>
        <button type="button" onClick={alExportarArchivo} aria-label="Exportar contactos" title="Exportar CSV, Excel o VCF" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border-line bg-bg-cream px-3 text-bg-dark hover:border-emerald-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"><IconoExportar /></button>
        <button
          ref={refs.crear}
          type="button"
          onClick={alCrear}
          aria-label="Agregar nuevo contacto"
          title="Nuevo contacto"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-emerald-primary px-3 text-sm font-medium text-bg-cream shadow-md transition-colors hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-accent"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
