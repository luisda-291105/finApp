/**
 * @uso        Gestiona el catálogo propio de clientes y proveedores
 * @funciones  TercerosModal({ abierto, terceros, ... })
 * @datos      Datos de identificación, contacto, importación y exportación
 * @eventos    Crear, editar, desactivar, importar y exportar terceros
 * @estados    Formulario, búsqueda, confirmación y vista previa
 * @usadoPor   BolsillosContablesCondiciones
 */
import { useMemo, useRef, useState } from "react";
import { Download, FileUp, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import * as XLSX from "xlsx";
import ModalDetalleRegistro from "../../../../components/domain/modales/ModalDetalleRegistro";
import { useAlertas } from "../../../../context/AlertasContext";
import {
  claveDocumentoTercero,
  exportarTerceros,
  leerTerceros,
} from "../../services/archivoTerceros";

const FORMULARIO_VACIO = {
  nombre: "",
  tipo_documento: "cedula",
  numero_documento: "",
  digito_verificacion: "",
  tipo: "cliente",
  correo: "",
  telefono: "",
  direccion: "",
  regimen: "",
};

const CAMPOS_TEXTO = "mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3 py-2 text-sm text-bg-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary";

function payloadDesdeFormulario(formulario) {
  return {
    ...formulario,
    nombre: formulario.nombre.trim(),
    numero_documento: formulario.numero_documento.trim(),
    digito_verificacion: formulario.tipo_documento === "nit" && formulario.digito_verificacion !== ""
      ? Number(formulario.digito_verificacion)
      : null,
    correo: formulario.correo.trim() || null,
    telefono: formulario.telefono.trim() || null,
    direccion: formulario.direccion.trim() || null,
    regimen: formulario.regimen.trim() || null,
  };
}

/** Modal de consulta y administración de terceros, con importación y exportación tabular. */
export default function TercerosModal({
  abierto,
  terceros = [],
  triggerRef,
  alCerrar,
  alCrear,
  alActualizar,
  alEliminar,
}) {
  const archivoRef = useRef(null);
  const [busqueda, setBusqueda] = useState("");
  const [formularioAbierto, setFormularioAbierto] = useState(false);
  const [terceroEditando, setTerceroEditando] = useState(null);
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [vistaPrevia, setVistaPrevia] = useState(null);
  const [terceroPorDesactivar, setTerceroPorDesactivar] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const { mostrarAlerta } = useAlertas();

  const tercerosFiltrados = useMemo(() => {
    const normalizarBusqueda = (valor) => String(valor ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es")
      .trim();
    const texto = normalizarBusqueda(busqueda);
    if (!texto) return terceros;
    return terceros.filter((tercero) => [
      tercero.nombre,
      tercero.tipo,
      tercero.tipo_documento || tercero.tipoDocumento,
      tercero.numero_documento || tercero.numeroDocumento,
      tercero.digito_verificacion ?? tercero.digitoVerificacion,
      tercero.correo,
      tercero.telefono,
      tercero.direccion,
      tercero.regimen,
    ].some((valor) => normalizarBusqueda(valor).includes(texto)));
  }, [terceros, busqueda]);

  const abrirCrear = () => {
    setFormularioAbierto(true);
    setTerceroEditando(null);
    setFormulario(FORMULARIO_VACIO);
    setError("");
    setVistaPrevia(null);
  };

  const abrirEditar = (tercero) => {
    setFormularioAbierto(true);
    setTerceroEditando(tercero);
    setFormulario({
      ...FORMULARIO_VACIO,
      nombre: tercero.nombre || "",
      tipo_documento: tercero.tipo_documento || tercero.tipoDocumento || "cedula",
      numero_documento: tercero.numero_documento || tercero.numeroDocumento || "",
      digito_verificacion: String(tercero.digito_verificacion ?? tercero.digitoVerificacion ?? ""),
      tipo: tercero.tipo || "cliente",
      correo: tercero.correo || "",
      telefono: tercero.telefono || "",
      direccion: tercero.direccion || "",
      regimen: tercero.regimen || "",
    });
    setError("");
    setVistaPrevia(null);
  };

  const guardar = async (evento) => {
    evento.preventDefault();
    if (ocupado) return;
    const datos = payloadDesdeFormulario(formulario);
    setOcupado(true);
    setError("");
    try {
      if (terceroEditando) {
        await alActualizar?.(terceroEditando.idTercero ?? terceroEditando.id, datos);
        mostrarAlerta("Tercero actualizado correctamente.", { tipo: "exito" });
      } else {
        await alCrear?.(datos);
        mostrarAlerta("Tercero creado correctamente.", { tipo: "exito" });
      }
      setFormulario(FORMULARIO_VACIO);
      setTerceroEditando(null);
      setFormularioAbierto(false);
    } catch (fallo) {
      setError(fallo?.message || "No se pudo guardar el tercero.");
    } finally {
      setOcupado(false);
    }
  };

  const cargarArchivo = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    setError("");
    setTerceroEditando(null);
    setFormularioAbierto(false);
    setFormulario(FORMULARIO_VACIO);
    try {
      const libro = XLSX.read(await archivo.arrayBuffer(), { type: "array", cellDates: true });
      const nombreHoja = libro.SheetNames[0];
      if (!nombreHoja) throw new Error("El archivo no contiene una hoja de datos.");
      const resultado = leerTerceros(libro.Sheets[nombreHoja]);
      const documentos = new Set(terceros.map(claveDocumentoTercero));
      const nuevos = [];
      let duplicados = resultado.duplicados;
      resultado.terceros.forEach((tercero) => {
        const clave = claveDocumentoTercero(tercero);
        if (documentos.has(clave)) {
          duplicados += 1;
          return;
        }
        documentos.add(clave);
        nuevos.push(tercero);
      });
      setVistaPrevia({ ...resultado, terceros: nuevos, duplicados, nombre: archivo.name });
    } catch (fallo) {
      mostrarAlerta(fallo?.message || "No se pudo leer el archivo.", { tipo: "error" });
    }
  };

  const importar = async () => {
    if (!vistaPrevia?.terceros.length || ocupado) return;
    setOcupado(true);
    setError("");
    let creados = 0;
    try {
      for (const tercero of vistaPrevia.terceros) {
        await alCrear?.(tercero);
        creados += 1;
      }
      setVistaPrevia(null);
      mostrarAlerta(`${creados} tercero(s) importado(s).`, { tipo: "exito" });
    } catch (fallo) {
      setError(`Se importaron ${creados} de ${vistaPrevia.terceros.length} terceros. ${fallo?.message || "No se pudo guardar el siguiente registro."}`);
      if (creados > 0) {
        setVistaPrevia((actual) => actual ? { ...actual, terceros: actual.terceros.slice(creados) } : actual);
      }
    } finally {
      setOcupado(false);
    }
  };

  const desactivar = async () => {
    if (!terceroPorDesactivar || ocupado) return;
    setOcupado(true);
    setError("");
    try {
      await alEliminar?.(terceroPorDesactivar.idTercero ?? terceroPorDesactivar.id);
      mostrarAlerta("Tercero desactivado. Sus movimientos históricos se conservan.", { tipo: "exito" });
      setTerceroPorDesactivar(null);
    } catch (fallo) {
      setError(fallo?.message || "No se pudo desactivar el tercero.");
    } finally {
      setOcupado(false);
    }
  };

  const volverALista = () => {
    setFormularioAbierto(false);
    setTerceroEditando(null);
    setFormulario(FORMULARIO_VACIO);
    setError("");
  };

  return (
    <ModalDetalleRegistro
      abierto={abierto}
      titulo="Terceros"
      alCerrar={alCerrar}
      triggerRef={triggerRef}
      ancho="max-w-3xl"
      etiquetaCerrar="Cerrar terceros"
    >
      {!vistaPrevia ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-text">Administra clientes, proveedores y sus datos de facturación.</p>
            {!formularioAbierto && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={abrirCrear} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-primary px-3 py-2 text-sm font-semibold text-bg-cream">
                  <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo tercero
                </button>
                <button type="button" onClick={() => archivoRef.current?.click()} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border-line px-3 py-2 text-sm font-medium text-bg-dark">
                  <FileUp className="h-4 w-4" aria-hidden="true" /> Importar
                </button>
                <details className="relative">
                  <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-border-line px-3 py-2 text-sm font-medium text-bg-dark">
                    <Download className="h-4 w-4" aria-hidden="true" /> Exportar
                  </summary>
                  <div className="absolute right-0 z-20 mt-2 grid min-w-36 gap-1 rounded-xl border border-border-line bg-bg-cream p-2 shadow-lg">
                    <button type="button" onClick={() => exportarTerceros(terceros, "csv")} className="rounded-lg px-3 py-2 text-left text-sm hover:bg-white">Descargar CSV</button>
                    <button type="button" onClick={() => exportarTerceros(terceros, "xlsx")} className="rounded-lg px-3 py-2 text-left text-sm hover:bg-white">Descargar Excel</button>
                  </div>
                </details>
              </div>
            )}
            <input ref={archivoRef} type="file" accept=".csv,.xlsx,.xls" aria-label="Importar terceros desde CSV o Excel" className="sr-only" onChange={cargarArchivo} />
          </div>

          {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

          {formularioAbierto ? (
            <form onSubmit={guardar} className="space-y-4 rounded-2xl border border-border-line/50 bg-bg-cream/90 p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold text-bg-dark">{terceroEditando ? "Editar tercero" : "Nuevo tercero"}</h3>
                <button type="button" onClick={volverALista} aria-label="Cancelar edición" className="rounded-lg p-2 text-slate-text hover:bg-white"><X className="h-4 w-4" aria-hidden="true" /></button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium text-bg-dark">Nombre o razón social<input required maxLength={255} value={formulario.nombre} onChange={(e) => setFormulario((actual) => ({ ...actual, nombre: e.target.value }))} className={CAMPOS_TEXTO} /></label>
                <label className="text-sm font-medium text-bg-dark">Tipo de tercero<select value={formulario.tipo} onChange={(e) => setFormulario((actual) => ({ ...actual, tipo: e.target.value }))} className={CAMPOS_TEXTO}><option value="cliente">Cliente</option><option value="proveedor">Proveedor</option><option value="ambos">Cliente y proveedor</option></select></label>
                <label className="text-sm font-medium text-bg-dark">Tipo de documento<select value={formulario.tipo_documento} onChange={(e) => setFormulario((actual) => ({ ...actual, tipo_documento: e.target.value, digito_verificacion: e.target.value === "nit" ? actual.digito_verificacion : "" }))} className={CAMPOS_TEXTO}><option value="cedula">Cédula</option><option value="nit">NIT</option><option value="pasaporte">Pasaporte</option><option value="otro">Otro</option></select></label>
                <div className="grid grid-cols-[1fr_5rem] gap-2">
                  <label className="text-sm font-medium text-bg-dark">Número de documento<input required maxLength={30} value={formulario.numero_documento} onChange={(e) => setFormulario((actual) => ({ ...actual, numero_documento: e.target.value }))} className={CAMPOS_TEXTO} /></label>
                  {formulario.tipo_documento === "nit" && <label className="text-sm font-medium text-bg-dark">DV<input inputMode="numeric" maxLength={1} pattern="[0-9]" value={formulario.digito_verificacion} onChange={(e) => setFormulario((actual) => ({ ...actual, digito_verificacion: e.target.value.replace(/\D/g, "").slice(0, 1) }))} className={CAMPOS_TEXTO} /></label>}
                </div>
                <label className="text-sm font-medium text-bg-dark">Correo<input type="email" maxLength={254} value={formulario.correo} onChange={(e) => setFormulario((actual) => ({ ...actual, correo: e.target.value }))} className={CAMPOS_TEXTO} /></label>
                <label className="text-sm font-medium text-bg-dark">Teléfono<input maxLength={30} value={formulario.telefono} onChange={(e) => setFormulario((actual) => ({ ...actual, telefono: e.target.value }))} className={CAMPOS_TEXTO} /></label>
                <label className="text-sm font-medium text-bg-dark">Dirección<input maxLength={255} value={formulario.direccion} onChange={(e) => setFormulario((actual) => ({ ...actual, direccion: e.target.value }))} className={CAMPOS_TEXTO} /></label>
                <label className="text-sm font-medium text-bg-dark">Régimen<input maxLength={100} value={formulario.regimen} onChange={(e) => setFormulario((actual) => ({ ...actual, regimen: e.target.value }))} className={CAMPOS_TEXTO} /></label>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={volverALista} disabled={ocupado} className="min-h-10 rounded-lg border border-border-line px-4 text-sm">Cancelar</button>
                <button type="submit" disabled={ocupado} className="min-h-10 rounded-lg bg-emerald-primary px-4 text-sm font-semibold text-bg-cream disabled:opacity-50">{ocupado ? "Guardando…" : "Guardar"}</button>
              </div>
            </form>
          ) : null}

          {!formularioAbierto && (
            <>
              <label className="relative block">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-text" aria-hidden="true" />
                <span className="sr-only">Buscar terceros</span>
                <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre, tipo, documento, correo, teléfono, dirección o régimen" className={`${CAMPOS_TEXTO} pl-10 pr-10`} />
                {busqueda && (
                  <button
                    type="button"
                    onClick={() => setBusqueda("")}
                    aria-label="Limpiar búsqueda"
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-text hover:bg-bg-cream"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </label>
              {tercerosFiltrados.length ? (
                <ul aria-label="Terceros registrados" className="max-h-[45vh] space-y-2 overflow-y-auto">
                  {tercerosFiltrados.map((tercero) => {
                    const id = tercero.idTercero ?? tercero.id;
                    const documento = tercero.numero_documento || tercero.numeroDocumento;
                    const tipoDocumento = tercero.tipo_documento || tercero.tipoDocumento;
                    return (
                      <li key={id} className="flex flex-col gap-3 rounded-xl border border-border-line/50 bg-bg-cream/60 p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-bg-dark">{tercero.nombre}</p>
                          <p className="mt-0.5 text-sm text-slate-text">{tipoDocumento?.toUpperCase()} · {documento}{tercero.digito_verificacion != null || tercero.digitoVerificacion != null ? `-${tercero.digito_verificacion ?? tercero.digitoVerificacion}` : ""} · {tercero.tipo || "Tercero"}</p>
                          <p className="truncate text-xs text-slate-text">{[tercero.correo, tercero.telefono].filter(Boolean).join(" · ") || "Sin datos de contacto"}</p>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <button type="button" onClick={() => abrirEditar(tercero)} aria-label={`Editar ${tercero.nombre}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-line px-3 text-sm hover:border-emerald-primary"><Pencil className="h-4 w-4" aria-hidden="true" /> Editar</button>
                          <button type="button" onClick={() => { setTerceroPorDesactivar(tercero); setError(""); }} aria-label={`Desactivar ${tercero.nombre}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-300 px-3 text-sm text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" aria-hidden="true" /> Desactivar</button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-xl bg-bg-cream p-5 text-center text-sm text-slate-text">{terceros.length ? "No hay terceros que coincidan con la búsqueda." : "Aún no hay terceros registrados."}</p>
              )}
            </>
          )}

          {terceroPorDesactivar && (
            <div className="rounded-xl border border-amber-500/50 bg-amber-50 p-4" role="group" aria-label="Confirmar desactivación">
              <p className="text-sm text-amber-950">¿Desactivar a <strong>{terceroPorDesactivar.nombre}</strong>? Sus datos se quitarán de este catálogo y se conservarán en movimientos históricos.</p>
              <div className="mt-3 flex justify-end gap-2"><button type="button" onClick={() => setTerceroPorDesactivar(null)} disabled={ocupado} className="min-h-9 rounded-lg border border-amber-700/30 px-3 text-sm">Cancelar</button><button type="button" onClick={desactivar} disabled={ocupado} className="min-h-9 rounded-lg bg-red-700 px-3 text-sm font-semibold text-white">{ocupado ? "Desactivando…" : "Confirmar"}</button></div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div><p className="text-sm text-slate-text">{vistaPrevia.nombre}: {vistaPrevia.terceros.length} tercero(s) listo(s) para importar.</p><p className="mt-1 text-xs text-slate-text">Columnas obligatorias: nombre, tipo_documento, numero_documento y tipo.</p></div>
            <button type="button" onClick={() => setVistaPrevia(null)} aria-label="Cancelar importación" className="rounded-lg p-2 text-slate-text hover:bg-white"><X className="h-4 w-4" aria-hidden="true" /></button>
          </div>
          {vistaPrevia.duplicados > 0 && <p role="status" className="rounded-xl border border-amber-500/50 bg-amber-50 p-3 text-sm text-amber-900">Se omitirán {vistaPrevia.duplicados} tercero(s) con documento duplicado.</p>}
          {vistaPrevia.errores.length > 0 && <div className="rounded-xl border border-red-300 bg-red-50 p-3"><p className="text-sm font-semibold text-red-800">{vistaPrevia.errores.length} fila(s) no se importarán.</p><ul className="mt-2 max-h-40 list-inside list-disc overflow-y-auto text-xs text-red-800">{vistaPrevia.errores.map((mensaje, indice) => <li key={`${indice}-${mensaje}`}>{mensaje}</li>)}</ul></div>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2"><button type="button" disabled={ocupado} onClick={() => { setVistaPrevia(null); setError(""); }} className="min-h-10 rounded-lg border border-border-line px-4 text-sm">Cancelar</button><button type="button" disabled={ocupado || vistaPrevia.terceros.length === 0} onClick={importar} className="min-h-10 rounded-lg bg-emerald-primary px-4 text-sm font-semibold text-bg-cream disabled:opacity-50">{ocupado ? "Importando…" : `Importar ${vistaPrevia.terceros.length}`}</button></div>
        </div>
      )}
    </ModalDetalleRegistro>
  );
}
