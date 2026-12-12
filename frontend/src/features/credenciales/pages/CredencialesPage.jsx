/**
 * @uso        Listado personal para buscar y administrar contraseñas y claves
 * @funciones  CredencialesPage()
 * @datos      Coordina useCredenciales, listado, importación/exportación y diálogos del feature
 * @eventos    Búsqueda, crear, revelar, editar, eliminar y reintentar
 * @estados    termino, formularios, progreso de archivos, secreto temporal y errores de operación
 * @usadoPor   App.jsx mediante la API pública de features/credenciales
 */
import { useEffect, useRef, useState } from "react";
import { Download, FileUp, KeyRound, Plus, Search, X } from "lucide-react";
import { Card } from "../../../components/ui";
import CredencialCard from "../components/cards/CredencialCard";
import ConfirmarEliminarCredencialModal from "../components/modals/ConfirmarEliminarCredencialModal";
import ContrasenaModal from "../components/modals/ContrasenaModal";
import ExportarCredencialesModal from "../components/modals/ExportarCredencialesModal";
import ImportarCredencialesModal from "../components/modals/ImportarCredencialesModal";
import CredencialFormularioModal from "../components/modals/CredencialFormularioModal";
import { useCredenciales } from "../hooks/useCredenciales";
import {
  guardarCredencial,
  revelarContrasena,
} from "../services/credencialesService";
import { descargarCredenciales } from "../utils/credencialesArchivos";
import { urlFaviconProveedor } from "../../../utils/favicon";

export default function CredencialesPage() {
  const {
    credenciales,
    cargando,
    error,
    cargar,
    guardar,
    borrar,
    consultarTodas,
  } = useCredenciales();
  const [termino, setTermino] = useState("");
  const [formularioAbierto, setFormularioAbierto] = useState(false);
  const [importacionAbierta, setImportacionAbierta] = useState(false);
  const [credencialesParaImportar, setCredencialesParaImportar] = useState([]);
  const [preparandoImportacion, setPreparandoImportacion] = useState(false);
  const [errorImportacion, setErrorImportacion] = useState("");
  const [credencialesParaExportar, setCredencialesParaExportar] = useState([]);
  const [preparandoExportacion, setPreparandoExportacion] = useState(false);
  const [errorExportacion, setErrorExportacion] = useState("");
  const [exportacionAbierta, setExportacionAbierta] = useState(false);
  const [credencialEditando, setCredencialEditando] = useState(null);
  const [credencialRevelada, setCredencialRevelada] = useState(null);
  const [secreto, setSecreto] = useState("");
  const [cargandoSecreto, setCargandoSecreto] = useState(false);
  const [errorSecreto, setErrorSecreto] = useState("");
  const [credencialEliminar, setCredencialEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState("");
  const [aviso, setAviso] = useState("");
  const altaRef = useRef(null);
  const disparadorRef = useRef(null);
  const solicitudSecretoRef = useRef(0);
  const primeraBusquedaRef = useRef(true);

  useEffect(() => {
    if (primeraBusquedaRef.current) {
      primeraBusquedaRef.current = false;
      return undefined;
    }
    const temporizador = window.setTimeout(() => cargar(termino), 250);
    return () => window.clearTimeout(temporizador);
  }, [cargar, termino]);

  const abrirFormulario = (evento, credencial = null) => {
    disparadorRef.current = evento.currentTarget;
    setCredencialEditando(credencial);
    setFormularioAbierto(true);
  };

  const cerrarFormulario = () => {
    setFormularioAbierto(false);
    setCredencialEditando(null);
  };

  const abrirSecreto = async (evento, credencial) => {
    disparadorRef.current = evento.currentTarget;
    const solicitud = ++solicitudSecretoRef.current;
    const idCredencial = String(
      credencial?.idCredencial || credencial?.id_credencial || "",
    ).trim();
    if (!idCredencial) {
      setCredencialRevelada(credencial);
      setSecreto("");
      setErrorSecreto("Esta credencial no tiene un identificador válido.");
      setCargandoSecreto(false);
      return;
    }
    setCredencialRevelada(credencial);
    setSecreto("");
    setErrorSecreto("");
    setCargandoSecreto(true);
    try {
      const respuesta = await revelarContrasena(idCredencial);
      if (solicitud === solicitudSecretoRef.current) {
        setSecreto(String(respuesta?.datos?.contrasena ?? respuesta?.contrasena ?? ""));
      }
    } catch (fallo) {
      if (solicitud === solicitudSecretoRef.current) {
        setErrorSecreto(
          fallo?.message || "No se pudo consultar esta contraseña.",
        );
      }
    } finally {
      if (solicitud === solicitudSecretoRef.current) setCargandoSecreto(false);
    }
  };

  const cerrarSecreto = () => {
    solicitudSecretoRef.current += 1;
    setCredencialRevelada(null);
    setSecreto("");
    setErrorSecreto("");
    setCargandoSecreto(false);
  };

  const confirmarEliminacion = async () => {
    if (!credencialEliminar) return;
    setEliminando(true);
    setErrorEliminar("");
    try {
      await borrar(credencialEliminar.idCredencial);
      disparadorRef.current = altaRef.current;
      setCredencialEliminar(null);
      setAviso(`Se eliminó ${credencialEliminar.recurso}.`);
      altaRef.current?.focus();
    } catch (fallo) {
      setErrorEliminar(fallo?.message || "No se pudo eliminar la credencial.");
    } finally {
      setEliminando(false);
    }
  };

  const abrirImportacion = async (evento) => {
    disparadorRef.current = evento.currentTarget;
    setPreparandoImportacion(true);
    setErrorImportacion("");
    try {
      setCredencialesParaImportar(await consultarTodas());
      setImportacionAbierta(true);
    } catch (fallo) {
      setErrorImportacion(
        fallo?.message || "No se pudieron revisar tus credenciales existentes.",
      );
    } finally {
      setPreparandoImportacion(false);
    }
  };

  const abrirExportacion = async (evento) => {
    disparadorRef.current = evento.currentTarget;
    setPreparandoExportacion(true);
    setErrorExportacion("");
    try {
      const todas = await consultarTodas();
      setCredencialesParaExportar(todas);
      if (!todas.length) {
        setErrorExportacion("No hay credenciales para exportar.");
        return;
      }
      setExportacionAbierta(true);
    } catch (fallo) {
      setErrorExportacion(
        fallo?.message || "No se pudieron consultar tus credenciales.",
      );
    } finally {
      setPreparandoExportacion(false);
    }
  };

  const importarLote = async (filas) => {
    const fallidas = [];
    let creadas = 0;
    for (const fila of filas) {
      const fuenteIcono = fila.dominio || fila.recurso || fila.nombre || fila.titulo;
      const datos = {
        titulo: fila.titulo || null,
        nombre: fila.nombre || "",
        dominio: fila.dominio || "",
        recurso: fila.recurso || "",
        usuario: fila.usuario,
        contrasena: fila.contrasena || null,
        descripcion: fila.descripcion || "",
        imagen: fila.imagen || urlFaviconProveedor(fuenteIcono) || null,
      };
      try {
        await guardarCredencial(datos);
        creadas += 1;
      } catch (fallo) {
        const datosFallo = fallo?.datos?.datos || fallo?.datos;
        // El usuario ya seleccionó la fila en la vista previa: un casi duplicado se confirma,
        // pero un duplicado exacto sigue bloqueado.
        if (
          fallo?.status === 409 &&
          datosFallo?.codigo === "CASI_DUPLICADO"
        ) {
          try {
            await guardarCredencial(datos, undefined, {
              confirmarDuplicado: true,
            });
            creadas += 1;
            continue;
          } catch (reintento) {
            fallidas.push({
              numeroFila: fila.numeroFila,
              mensaje: reintento?.message || "No se pudo crear.",
            });
            continue;
          }
        }
        fallidas.push({
          numeroFila: fila.numeroFila,
          mensaje: fallo?.message || "No se pudo crear.",
        });
      }
    }
    await cargar(termino);
    return { creadas, fallidas };
  };

  const exportarLote = async (formato, actualizarProgreso) => {
    const filas = [];
    for (
      let indice = 0;
      indice < credencialesParaExportar.length;
      indice += 1
    ) {
      const credencial = credencialesParaExportar[indice];
      actualizarProgreso(indice + 1, credencialesParaExportar.length);
      const respuesta = await revelarContrasena(credencial.idCredencial);
      filas.push({
        titulo: credencial.titulo || "",
        nombre: credencial.nombre || "",
        dominio: credencial.dominio || "",
        recurso: credencial.recurso || "",
        usuario: credencial.usuario || "",
        contrasena: String(respuesta?.datos?.contrasena ?? respuesta?.contrasena ?? ""),
        descripcion: credencial.descripcion || "",
        imagen: credencial.imagen || credencial.imagen_url || "",
      });
    }
    await descargarCredenciales(filas, formato);
  };

  const terminos = termino.trim();

  return (
    <section aria-labelledby="credenciales-titulo" className="space-y-6 pt-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-emerald-primary">
            FinApp / Privacidad
          </p>
          <h1
            id="credenciales-titulo"
            className="mt-1 font-display text-3xl font-medium text-bg-dark"
          >
            Contraseñas
          </h1>
          <p className="mt-1 max-w-xl text-sm text-slate-text">
            Guarda y consulta de forma privada los accesos a tus servicios y
            dispositivos.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <button
            ref={altaRef}
            type="button"
            onClick={(evento) => abrirFormulario(evento)}
            aria-label="Nueva credencial"
            data-tooltip="Nueva credencial"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-emerald-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary focus-visible:ring-offset-2 relative group"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="tooltip absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-bg-dark rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
              Nueva credencial
            </span>
          </button>
          <button
            type="button"
            onClick={abrirImportacion}
            disabled={preparandoImportacion || cargando}
            aria-label={
              preparandoImportacion ? "Preparando importación…" : "Importar"
            }
            data-tooltip="Importar"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border-line bg-white px-4 py-2.5 text-sm font-semibold text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-50 relative group"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              fill="currentColor"
              class="bi bi-file-earmark-arrow-down"
              viewBox="0 0 16 16"
            >
              <path d="M8.5 6.5a.5.5 0 0 0-1 0v3.793L6.354 9.146a.5.5 0 1 0-.708.708l2 2a.5.5 0 0 0 .708 0l2-2a.5.5 0 0 0-.708-.708L8.5 10.293z" />
              <path d="M14 14V4.5L9.5 0H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2M9.5 3A1.5 1.5 0 0 0 11 4.5h2V14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h5.5z" />
            </svg>
            <span className="tooltip absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-bg-dark rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
              Importar
            </span>
          </button>
          <button
            type="button"
            onClick={abrirExportacion}
            disabled={preparandoExportacion || cargando}
            aria-label={
              preparandoExportacion ? "Preparando exportación…" : "Exportar"
            }
            data-tooltip="Exportar"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border-line bg-white px-4 py-2.5 text-sm font-semibold text-bg-dark hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-50 relative group"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              fill="currentColor"
              class="bi bi-file-earmark-arrow-up"
              viewBox="0 0 16 16"
            >
              <path d="M8.5 11.5a.5.5 0 0 1-1 0V7.707L6.354 8.854a.5.5 0 1 1-.708-.708l2-2a.5.5 0 0 1 .708 0l2 2a.5.5 0 0 1-.708.708L8.5 7.707z" />
              <path d="M14 14V4.5L9.5 0H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2M9.5 3A1.5 1.5 0 0 0 11 4.5h2V14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h5.5z" />
            </svg>
            <span className="tooltip absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-bg-dark rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
              Exportar
            </span>
          </button>
        </div>
      </header>

      <Card className="space-y-5 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-bg-dark">
              Tus accesos
            </h2>
            <p className="text-sm text-slate-text">
              Busca por nombre, dominio o usuario.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:max-w-md sm:flex-row">
            <label className="relative block w-full">
              <span className="sr-only">Buscar credenciales</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-text"
                aria-hidden="true"
              />
              <input
                type="search"
                value={termino}
                onChange={(evento) => setTermino(evento.target.value)}
                placeholder="Buscar credenciales"
                className="min-h-11 w-full rounded-xl border border-border-line bg-white py-2 pl-10 pr-11 text-bg-dark outline-none focus:border-emerald-primary focus:ring-2 focus:ring-emerald-primary/20"
              />
              {termino && (
                <button
                  type="button"
                  onClick={() => setTermino("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-lg text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </label>
          </div>
        </div>

        {aviso && (
          <p
            role="status"
            className="rounded-xl bg-emerald-primary/10 px-4 py-3 text-sm text-emerald-primary"
          >
            {aviso}
          </p>
        )}
        {errorImportacion && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {errorImportacion}
          </p>
        )}
        {errorExportacion && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {errorExportacion}
          </p>
        )}
        {cargando && (
          <div
            role="status"
            aria-live="polite"
            className="flex min-h-32 items-center justify-center gap-3 text-sm text-slate-text"
          >
            <span
              className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-primary/20 border-t-emerald-primary motion-reduce:animate-none"
              aria-hidden="true"
            />
            Buscando tus credenciales…
          </div>
        )}
        {!cargando && error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => cargar(termino)}
              className="mt-3 min-h-10 font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              Reintentar
            </button>
          </div>
        )}
        {!cargando && !error && credenciales.length === 0 && (
          <div className="grid min-h-56 place-items-center rounded-2xl border border-dashed border-border-line bg-bg-cream/50 px-5 py-8 text-center">
            <div className="max-w-sm">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-primary/10 text-emerald-primary">
                <KeyRound className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-lg font-semibold text-bg-dark">
                {terminos
                  ? "No encontramos coincidencias"
                  : "Tu bóveda está lista"}
              </h3>
              <p className="mt-1 text-sm text-slate-text">
                {terminos
                  ? "Prueba con otro nombre, dominio o usuario."
                  : "Añade tu primera credencial para tener tus accesos organizados en un solo lugar."}
              </p>
              {terminos ? (
                <button
                  type="button"
                  onClick={() => setTermino("")}
                  className="mt-4 min-h-11 px-3 text-sm font-semibold text-emerald-primary underline underline-offset-4"
                >
                  Limpiar búsqueda
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(evento) => abrirFormulario(evento)}
                  className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-white hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary focus-visible:ring-offset-2"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Crear primera credencial
                </button>
              )}
            </div>
          </div>
        )}
        {!cargando && !error && credenciales.length > 0 && (
          <ul
            aria-label="Credenciales guardadas"
            className="grid min-w-0 gap-3 lg:grid-cols-2 xl:grid-cols-4"
          >
            {credenciales.map((credencial) => (
              <li key={credencial.idCredencial} className="min-w-0">
                <CredencialCard
                  credencial={credencial}
                  alRevelar={(evento) => abrirSecreto(evento, credencial)}
                  alEditar={(evento) => abrirFormulario(evento, credencial)}
                  alEliminar={(evento) => {
                    disparadorRef.current = evento.currentTarget;
                    setCredencialEliminar(credencial);
                    setErrorEliminar("");
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <CredencialFormularioModal
        abierto={formularioAbierto}
        credencial={credencialEditando}
        triggerRef={disparadorRef}
        alCerrar={cerrarFormulario}
        alGuardar={guardar}
      />
      <ImportarCredencialesModal
        abierto={importacionAbierta}
        credencialesActuales={credencialesParaImportar}
        triggerRef={disparadorRef}
        alCerrar={() => setImportacionAbierta(false)}
        alImportar={importarLote}
      />
      <ExportarCredencialesModal
        abierto={exportacionAbierta}
        cantidad={credencialesParaExportar.length}
        triggerRef={disparadorRef}
        alCerrar={() => setExportacionAbierta(false)}
        alExportar={exportarLote}
      />
      <ContrasenaModal
        credencial={credencialRevelada}
        abierta={Boolean(credencialRevelada)}
        cargando={cargandoSecreto}
        error={errorSecreto}
        contrasena={secreto}
        triggerRef={disparadorRef}
        alCerrar={cerrarSecreto}
        alEditar={(evento, credencial) => {
          disparadorRef.current = evento.currentTarget;
          cerrarSecreto();
          setCredencialEditando(credencial);
          setFormularioAbierto(true);
        }}
        alEliminar={(credencial) => {
          disparadorRef.current = altaRef.current;
          cerrarSecreto();
          setCredencialEliminar(credencial);
          setErrorEliminar("");
        }}
      />
      <ConfirmarEliminarCredencialModal
        credencial={credencialEliminar}
        cargando={eliminando}
        error={errorEliminar}
        triggerRef={disparadorRef}
        alCerrar={() => setCredencialEliminar(null)}
        alConfirmar={confirmarEliminacion}
      />
    </section>
  );
}
