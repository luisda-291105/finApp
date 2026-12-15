/**
 * @uso        Acciones de importación y exportación de movimientos contables
 * @funciones  ImportarExportarMovimientos({ movimientos, alImportar })
 * @datos      Archivos CSV/Excel y movimientos existentes de Contabilidad
 * @eventos    Selecciona archivos, descarga y crea movimientos validados
 * @estados    Archivo, vista previa y estado de importación
 * @usadoPor   ContabilidadHeader
 */
import { useRef, useState } from "react";
import { Download, FileUp } from "lucide-react";
import * as XLSX from "xlsx";
import { useAlertas } from "../../../../context/AlertasContext";
import { actualizarMovimiento, crearMovimiento, listarMovimientos } from "../../services/movimientosService";
import {
  clavesDuplicadoMovimiento,
  exportarMovimientos,
  leerMovimientos,
} from "../../services/archivoMovimientos";

/** Permite intercambiar los movimientos del listado mediante CSV o Excel. */
export default function ImportarExportarMovimientos({
  movimientos = [],
  alImportar,
}) {
  const archivoRef = useRef(null);
  const [vistaPrevia, setVistaPrevia] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const { mostrarAlerta } = useAlertas();

  const seleccionarArchivo = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    setError("");
    try {
      const libro = XLSX.read(await archivo.arrayBuffer(), { type: "array", cellDates: true });
      const nombreHoja = libro.SheetNames[0];
      if (!nombreHoja) throw new Error("El archivo no contiene una hoja de datos.");
      const resultado = leerMovimientos(libro.Sheets[nombreHoja]);
      const respuesta = await listarMovimientos(null, "TODOS");
      const existentes = Array.isArray(respuesta)
        ? respuesta
        : respuesta?.datos ?? respuesta?.data?.datos ?? respuesta?.data ?? respuesta?.content;
      if (!Array.isArray(existentes)) {
        throw new Error("No se pudieron revisar los movimientos existentes para evitar duplicados.");
      }
      const porId = new Map(existentes.map((movimiento) => [
        String(movimiento.idMovimiento ?? movimiento.id), movimiento,
      ]).filter(([id]) => id && id !== "undefined"));
      const porReferencia = new Map();
      const huellas = new Set();
      existentes.forEach((movimiento) => {
        const claves = clavesDuplicadoMovimiento(movimiento);
        claves.forEach((clave) => huellas.add(clave));
        const referencia = claves[0];
        if (referencia?.startsWith('["referencia"')) porReferencia.set(referencia, movimiento);
      });
      const movimientosImportables = [];
      const idsProcesados = new Set();
      let duplicados = 0;
      resultado.movimientos.forEach((movimiento) => {
        const claves = clavesDuplicadoMovimiento(movimiento);
        const existente = (movimiento.idMovimiento && porId.get(String(movimiento.idMovimiento)))
          || (claves[0]?.startsWith('["referencia"') ? porReferencia.get(claves[0]) : null);
        if (existente) {
          const id = String(existente.idMovimiento ?? existente.id);
          if (idsProcesados.has(id)) {
            duplicados += 1;
            return;
          }
          idsProcesados.add(id);
          movimientosImportables.push({ ...movimiento, idMovimiento: id });
          return;
        }
        if (claves.some((clave) => huellas.has(clave))) {
          duplicados += 1;
          return;
        }
        claves.forEach((clave) => huellas.add(clave));
        movimientosImportables.push(movimiento);
      });
      setVistaPrevia({
        ...resultado,
        movimientos: movimientosImportables,
        actualizaciones: movimientosImportables.filter((movimiento) => movimiento.idMovimiento).length,
        duplicados,
        nombre: archivo.name,
      });
    } catch (fallo) {
      mostrarAlerta(fallo?.message || "No se pudo leer el archivo.", { tipo: "error" });
    }
  };

  const importar = async () => {
    if (!vistaPrevia?.movimientos.length || ocupado) return;
    setOcupado(true);
    setError("");
    let procesados = 0;
    let actualizados = 0;
    let creados = 0;
    try {
      for (const movimiento of vistaPrevia.movimientos) {
        const { idMovimiento, ...datos } = movimiento;
        if (idMovimiento) {
          await actualizarMovimiento(idMovimiento, datos);
          actualizados += 1;
        } else {
          await crearMovimiento(datos);
          creados += 1;
        }
        procesados += 1;
      }
      setVistaPrevia(null);
      alImportar?.();
      mostrarAlerta(`${creados} movimiento(s) creado(s) y ${actualizados} actualizado(s).`, { tipo: "exito" });
    } catch (fallo) {
      setError(`Se procesaron ${procesados} de ${vistaPrevia.movimientos.length} movimientos (${creados} creados y ${actualizados} actualizados). ${fallo?.message || "No se pudo guardar el siguiente movimiento."}`);
      if (procesados > 0) {
        setVistaPrevia((actual) => actual ? { ...actual, movimientos: actual.movimientos.slice(procesados) } : actual);
        alImportar?.();
      }
    } finally {
      setOcupado(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <button
            type="button"
            onClick={() => archivoRef.current?.click()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-line px-3 py-2.5 text-sm font-semibold text-bg-dark hover:bg-bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            Importar
          </button>
          <input
            ref={archivoRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            aria-label="Seleccionar archivo CSV o Excel para importar"
            className="sr-only"
            onChange={seleccionarArchivo}
          />
        </div>
        <details className="relative">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-border-line px-3 py-2.5 text-sm font-semibold text-bg-dark hover:bg-bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
            <Download className="h-4 w-4" aria-hidden="true" />
            Exportar
          </summary>
          <div className="absolute right-0 z-20 mt-2 grid min-w-36 gap-1 rounded-xl border border-border-line bg-bg-cream p-2 shadow-lg">
            <button type="button" onClick={() => exportarMovimientos(movimientos, "csv")} className="rounded-lg px-3 py-2 text-left text-sm text-bg-dark hover:bg-bg-cream/70">Descargar CSV</button>
            <button type="button" onClick={() => exportarMovimientos(movimientos, "xlsx")} className="rounded-lg px-3 py-2 text-left text-sm text-bg-dark hover:bg-bg-cream/70">Descargar Excel</button>
          </div>
        </details>
      </div>
      {vistaPrevia && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-bg-dark/60 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="importar-movimientos-titulo" className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-bg-cream p-6 shadow-2xl">
            <h2 id="importar-movimientos-titulo" className="font-display text-xl font-semibold text-bg-dark">Importar movimientos</h2>
            <p className="mt-2 text-sm text-slate-text">{vistaPrevia.nombre}: {vistaPrevia.movimientos.length} fila(s) lista(s), {vistaPrevia.actualizaciones} actualización(es) y {vistaPrevia.movimientos.length - vistaPrevia.actualizaciones} creación(es).</p>
            {vistaPrevia.duplicados > 0 && (
              <p role="status" className="mt-3 rounded-xl border border-amber-500/50 bg-amber-50 p-3 text-sm text-amber-900">
                Se omitirán {vistaPrevia.duplicados} movimiento(s) que ya existen o están repetidos en el archivo.
                <span className="mt-1 block text-xs">Se compara primero la fecha de factura y la referencia; si no hay referencia, se comparan fecha, valor, tipo, ámbito y descripción.</span>
              </p>
            )}
            {vistaPrevia.errores.length > 0 && (
              <div className="mt-4 rounded-xl border border-amber-500/50 bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-900">{vistaPrevia.errores.length} fila(s) no se importarán:</p>
                <ul className="mt-2 max-h-40 list-inside list-disc space-y-1 overflow-y-auto text-xs text-amber-900">
                  {vistaPrevia.errores.map((mensaje, indice) => <li key={`${indice}-${mensaje}`}>{mensaje}</li>)}
                </ul>
              </div>
            )}
            {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
            <p className="mt-4 text-xs text-slate-text">Las columnas requeridas son fecha, valor, descripción y tipo. El ámbito puede ser personal o negocio; las filas que sigan anuladas no se importan.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" disabled={ocupado} onClick={() => { setVistaPrevia(null); setError(""); }} className="min-h-10 rounded-xl border border-border-line px-4 text-sm font-medium text-bg-dark">Cancelar</button>
              <button type="button" disabled={ocupado || vistaPrevia.movimientos.length === 0} onClick={importar} className="min-h-10 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-bg-cream disabled:cursor-not-allowed disabled:opacity-50">{ocupado ? "Importando…" : `Aplicar ${vistaPrevia.movimientos.length}`}</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
