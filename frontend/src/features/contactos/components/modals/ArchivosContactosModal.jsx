/**
 * @uso        Importa y exporta contactos en archivos locales
 * @funciones  ArchivosContactosModal({ modo, abierto, contactos, alCerrar, alImportar })
 * @datos      CSV, XLSX y VCF
 * @eventos    Selección, importación y descarga
 * @estados    Archivo, formato y resultado
 * @usadoPor   ContactosPage
 */
import { useEffect, useState } from "react";
import { crearContacto } from "../../services/contactosService";
import { descargarContactos, leerArchivoContactos } from "../../utils/contactosArchivos";

function claveCorreo(valor) { return String(valor || "").trim().toLocaleLowerCase(); }
function claveNombre(valor) { return String(valor || "").trim().replace(/\s+/g, " ").toLocaleLowerCase(); }
function claveTelefono(valor) {
  const digitos = String(valor || "").replace(/\D/g, "");
  // Compara el formato colombiano nacional con el internacional (+57).
  return digitos.length === 12 && digitos.startsWith("57") ? digitos.slice(2) : digitos;
}
function esDuplicado(fila, existentes) {
  const telefono = claveTelefono(fila.telefono);
  const correo = claveCorreo(fila.correo);
  const nombre = claveNombre(fila.nombre);
  return existentes.some((actual) => {
    const telActual = claveTelefono(actual.telefono);
    if (telefono && telActual && telefono === telActual) return true;
    const coincidencias = [
      [nombre, claveNombre(actual.nombre)],
      [telefono, telActual],
      [correo, claveCorreo(actual.correo)],
    ].filter(([valor]) => valor);
    return coincidencias.length > 0 && coincidencias.every(([valor, existente]) => valor === existente);
  });
}

export default function ArchivosContactosModal({ modo, abierto, contactos, alCerrar, alImportar }) {
  const [formato, setFormato] = useState("csv");
  const [filas, setFilas] = useState([]);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [nombreArchivo, setNombreArchivo] = useState("");
  const [progreso, setProgreso] = useState(0);
  useEffect(() => { if (abierto) { setFormato("csv"); setFilas([]); setError(""); setResultado(null); setNombreArchivo(""); setProgreso(0); } }, [abierto, modo]);
  if (!abierto) return null;
  const importarArchivo = async (evento) => {
    const archivo = evento.target.files?.[0]; evento.target.value = ""; if (!archivo) return;
    setOcupado(true); setError(""); setResultado(null);
    try {
      setNombreArchivo(archivo.name);
      const leidas = await leerArchivoContactos(archivo);
      const vistas = [...contactos];
      setFilas(leidas.map((fila) => {
        const duplicado = esDuplicado(fila, vistas);
        vistas.push(fila);
        return { ...fila, duplicado };
      }));
    } catch (fallo) { setFilas([]); setError(fallo?.message || "No se pudo leer el archivo."); } finally { setOcupado(false); }
  };
  const importar = async () => {
    setOcupado(true); setError(""); const fallidas = []; let creados = 0;
    const seleccionables = filas.filter((fila) => !fila.duplicado);
    for (const [indice, fila] of seleccionables.entries()) {
      try { await crearContacto({ ...Object.fromEntries(["nombre", "telefono", "correo", "cargo", "empresa", "notas", "foto_url"].map((campo) => [campo, String(fila[campo] || "").trim() || null])), origen: `ARCHIVO:${nombreArchivo}` }); creados += 1; }
      catch (fallo) { fallidas.push({ fila: fila.numeroFila, mensaje: fallo?.message || "Datos inválidos" }); }
      setProgreso(indice + 1);
    }
    setResultado({ creados, fallidas, duplicados: filas.length - seleccionables.length });
    if (creados) await alImportar?.();
    setOcupado(false);
  };
  const exportar = async () => { setOcupado(true); setError(""); try { await descargarContactos(contactos, formato); alCerrar(); } catch (fallo) { setError(fallo?.message || "No se pudo crear el archivo."); } finally { setOcupado(false); } };
  return <div className="modal-overlay-dashboard z-[100] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4" onClick={(e) => e.target === e.currentTarget && !ocupado && alCerrar()}>
    <section role="dialog" aria-modal="true" aria-labelledby="archivos-contactos-titulo" className="glass-surface modal-sheet-mobile mb-[var(--bottom-nav-alto)] max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-6 text-bg-dark shadow-xl sm:mb-0 sm:rounded-3xl">
      <h2 id="archivos-contactos-titulo" className="font-display text-xl font-semibold">{modo === "importar" ? "Importar contactos" : "Exportar contactos"}</h2>
      {modo === "importar" ? <>
        <p className="mt-1 text-sm text-slate-text">Selecciona un archivo CSV, Excel (.xlsx) o vCard (.vcf). Puedes revisar los registros antes de importarlos.</p>
        {!resultado && <label className="mt-4 block cursor-pointer rounded-xl border border-dashed border-border-line bg-white p-4 text-center text-sm font-semibold">Seleccionar archivo<input type="file" accept=".csv,.xlsx,.vcf,text/csv,text/vcard,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={importarArchivo} className="sr-only" disabled={ocupado} /></label>}
        {filas.length > 0 && !resultado && <ul aria-label="Vista previa de contactos" className="mt-4 max-h-64 space-y-2 overflow-auto">{filas.map((fila) => <li key={fila.numeroFila} className="rounded-lg border border-border-line bg-white px-3 py-2 text-sm"><strong>{fila.nombre || "Sin nombre"}</strong><span className="ml-2 text-slate-text">{fila.telefono || fila.correo}</span>{fila.duplicado && <span className="ml-2 text-xs font-medium text-amber-700">Duplicado; se omitirá</span>}</li>)}</ul>}
        {resultado && <p role="status" className="mt-4 text-sm">Importados: {resultado.creados}. Duplicados omitidos: {resultado.duplicados}. No importados: {resultado.fallidas.length}.{resultado.fallidas.slice(0, 3).map((f) => <span key={f.fila} className="block text-red-700">Fila {f.fila}: {f.mensaje}</span>)}</p>}
        {filas.length > 0 && !resultado && <button type="button" onClick={importar} disabled={ocupado || filas.every((fila) => fila.duplicado)} className="mt-4 min-h-11 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-white disabled:opacity-50">{ocupado ? "Importando…" : `Importar ${filas.filter((fila) => !fila.duplicado).length} contactos`}</button>}
        {ocupado && modo === "importar" && <p role="status" className="mt-2 text-sm text-slate-text">Guardando contacto {progreso + 1} de {filas.filter((fila) => !fila.duplicado).length}…</p>}
      </> : <>
        <label className="mt-4 block text-sm font-medium">Formato</label><select value={formato} onChange={(e) => setFormato(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-border-line bg-white px-3"><option value="csv">CSV (.csv)</option><option value="xlsx">Excel (.xlsx)</option><option value="vcf">vCard (.vcf)</option></select>
        <p className="mt-3 text-sm text-slate-text">Se exportarán {contactos.length} contactos.</p>
      </>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <footer className="mt-5 flex justify-end gap-2"><button type="button" onClick={alCerrar} disabled={ocupado} className="min-h-10 rounded-xl border border-border-line px-4 text-sm">{resultado ? "Cerrar" : "Cancelar"}</button>{modo === "exportar" && <button type="button" onClick={exportar} disabled={ocupado || !contactos.length} className="min-h-10 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-white">{ocupado ? "Preparando…" : "Descargar archivo"}</button>}</footer>
    </section>
  </div>;
}
