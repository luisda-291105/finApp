/**
 * @uso        Previsualiza y crea credenciales desde archivos CSV o XLSX
 * @funciones  ImportarCredencialesModal({ abierto, credencialesActuales, triggerRef, alCerrar, alImportar })
 * @datos      Lee el archivo local y envía solo las filas seleccionadas tras confirmación
 * @eventos    Selección de archivo, selección de filas y confirmación de importación
 * @estados    filas, error, procesando, progreso, resultado
 * @usadoPor   CredencialesPage
 */
import { useEffect, useRef, useState } from "react";
import FocusTrap from "focus-trap-react";
import { FileUp, X } from "lucide-react";
import { useCierreConEsc } from "../../../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../../../hooks/useRetornoDeFoco";
import { leerArchivoCredenciales } from "../../utils/credencialesArchivos";

function opcionesTrampa(refPanel) {
  return { allowOutsideClick: true, escapeDeactivates: false, initialFocus: () => refPanel.current, returnFocusOnDeactivate: false };
}

function validarFila(fila) {
  const errores = [];
  if (!fila.titulo && !fila.nombre && !fila.dominio && !fila.recurso) errores.push("Falta título, nombre o dominio");
  if (fila.titulo.length > 255) errores.push("Título supera 255 caracteres");
  if (fila.nombre.length > 255) errores.push("Nombre supera 255 caracteres");
  if (fila.dominio.length > 255) errores.push("Dominio supera 255 caracteres");
  if (fila.recurso.length > 255) errores.push("Recurso supera 255 caracteres");
  if (fila.usuario.length > 255) errores.push("Usuario supera 255 caracteres");
  if (fila.descripcion.length > 500) errores.push("Descripción supera 500 caracteres");
  if (fila.imagen.length > 2048) errores.push("La URL de imagen supera 2048 caracteres");
  if (fila.imagen && !/^https?:\/\//i.test(fila.imagen)) errores.push("La imagen debe ser una URL HTTP o HTTPS");
  if (fila.contrasena.length > 2048 || new TextEncoder().encode(fila.contrasena).length > 3000) {
    errores.push("Contraseña supera el tamaño permitido");
  }
  return errores;
}

function claveDuplicado(recurso, usuario) {
  return `${String(recurso).trim().toLocaleLowerCase()}\u0000${String(usuario).trim().toLocaleLowerCase()}`;
}

function identificar(fila) {
  return [fila.titulo, fila.nombre, fila.dominio, fila.recurso]
    .filter((valor, indice, valores) => valor && valores.indexOf(valor) === indice)
    .join(" · ");
}

function recursoPrincipal(credencial) {
  return credencial.recurso || credencial.nombre || credencial.dominio || credencial.titulo || "";
}

export default function ImportarCredencialesModal({
  abierto,
  credencialesActuales,
  triggerRef,
  alCerrar,
  alImportar,
}) {
  const panelRef = useRef(null);
  const [filas, setFilas] = useState([]);
  const [error, setError] = useState("");
  const [procesando, setProcesando] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    if (abierto) {
      setFilas([]);
      setError("");
      setResultado(null);
      setLeyendo(false);
    } else if (!procesando) {
      setFilas([]);
      setError("");
    }
  }, [abierto]);

  useCierreConEsc({ activo: abierto, zIndex: 60, alCerrar: () => !procesando && alCerrar() });
  useRetornoDeFoco({ activo: abierto, triggerRef });
  if (!abierto) return null;

  const cerrar = () => {
    if (procesando || leyendo) return;
    setFilas([]);
    alCerrar();
  };

  const cargarArchivo = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    setLeyendo(true);
    setError("");
    setResultado(null);
    try {
      const leidas = await leerArchivoCredenciales(archivo);
      const existentes = new Set(credencialesActuales.map((credencial) =>
        claveDuplicado(recursoPrincipal(credencial), credencial.usuario || ""),
      ));
      setFilas(leidas.map((fila) => {
        const errores = validarFila(fila);
        const clave = claveDuplicado(recursoPrincipal(fila), fila.usuario);
        const duplicada = existentes.has(clave);
        existentes.add(clave);
        return { ...fila, errores, duplicada, seleccionada: errores.length === 0 && !duplicada };
      }));
    } catch (fallo) {
      setFilas([]);
      setError(fallo?.message || "No se pudo leer el archivo.");
    } finally {
      setLeyendo(false);
    }
  };

  const alternarFila = (numeroFila) => setFilas((actuales) => actuales.map((fila) =>
    fila.numeroFila === numeroFila ? { ...fila, seleccionada: !fila.seleccionada } : fila,
  ));

  const importar = async () => {
    const seleccionadas = filas.filter((fila) => fila.seleccionada && !fila.errores.length);
    if (!seleccionadas.length) return;
    setProcesando(true);
    setError("");
    try {
      const resumen = await alImportar(seleccionadas.map(({ titulo, nombre, dominio, recurso, usuario, contrasena, descripcion, imagen, numeroFila }) => ({ titulo, nombre, dominio, recurso, usuario, contrasena, descripcion, imagen, numeroFila })));
      setResultado(resumen);
      setFilas([]);
    } catch (fallo) {
      setError(fallo?.message || "No se pudo completar la importación.");
    } finally {
      setProcesando(false);
    }
  };

  const seleccionadas = filas.filter((fila) => fila.seleccionada && !fila.errores.length).length;
  const invalidas = filas.filter((fila) => fila.errores.length).length;
  const duplicadas = filas.filter((fila) => fila.duplicada).length;

  return (
    <div className="modal-overlay-dashboard z-[100] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4" onClick={(evento) => evento.target === evento.currentTarget && cerrar()}>
      <FocusTrap focusTrapOptions={opcionesTrampa(panelRef)}>
        <section ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="importar-credenciales-titulo" tabIndex={-1} className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-5 text-bg-dark shadow-xl outline-none sm:mb-0 sm:rounded-3xl sm:p-7">
          <header className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-emerald-primary">Carga desde archivo</p>
              <h2 id="importar-credenciales-titulo" className="mt-1 font-display text-2xl font-semibold">Importar credenciales</h2>
              <p className="mt-1 text-sm text-slate-text">CSV o Excel (.xlsx). El archivo se lee en este navegador.</p>
            </div>
            <button type="button" onClick={cerrar} disabled={procesando || leyendo} aria-label="Cerrar importación" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-text hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"><X className="h-5 w-5" aria-hidden="true" /></button>
          </header>

          {!resultado && <label className="mb-4 flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border-line bg-white px-4 py-3 text-sm font-semibold hover:border-emerald-primary focus-within:ring-2 focus-within:ring-emerald-primary"><FileUp className="h-5 w-5 text-emerald-primary" aria-hidden="true" />{leyendo ? "Leyendo archivo…" : "Seleccionar archivo CSV o XLSX"}<input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={cargarArchivo} disabled={leyendo || procesando} className="sr-only" /></label>}

          <div className="mb-4 rounded-xl bg-emerald-primary/5 px-4 py-3 text-sm text-slate-text">
              Columnas requeridas: <strong>usuario</strong> y <strong>contrasena</strong>, además de al menos una entre <strong>título</strong>, <strong>nombre</strong>, <strong>dominio</strong> o <strong>recurso</strong>. También se importan descripción e imagen si el archivo las incluye. Las filas inválidas se omiten; las coincidencias con credenciales existentes empiezan desmarcadas.
          </div>

          {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {resultado && <div role="status" className="mb-4 rounded-xl bg-emerald-primary/10 px-4 py-4 text-sm"><p className="font-semibold text-emerald-primary">Importación terminada</p><p className="mt-1 text-slate-text">{resultado.creadas} credenciales importadas; {resultado.fallidas.length} no se pudieron crear.</p>{resultado.fallidas.length > 0 && <ul className="mt-2 list-inside list-disc text-red-700">{resultado.fallidas.slice(0, 5).map((fallo) => <li key={fallo.numeroFila}>Fila {fallo.numeroFila}: {fallo.mensaje}</li>)}</ul>}</div>}

          {!resultado && filas.length > 0 && <>
            <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-text"><span>{filas.length} filas leídas</span><span>{seleccionadas} seleccionadas</span>{invalidas > 0 && <span>{invalidas} inválidas</span>}{duplicadas > 0 && <span>{duplicadas} posibles duplicados</span>}</div>
            <ul aria-label="Vista previa de credenciales para importar" className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              {filas.map((fila) => <li key={fila.numeroFila} className="flex items-start gap-3 rounded-xl border border-border-line bg-white px-3 py-3">
                <input type="checkbox" checked={fila.seleccionada} disabled={Boolean(fila.errores.length) || procesando} onChange={() => alternarFila(fila.numeroFila)} aria-label={`Importar fila ${fila.numeroFila}`} className="mt-1 h-4 w-4 accent-emerald-primary" />
                <div className="min-w-0 flex-1"><p className="break-all text-sm font-semibold text-bg-dark">{identificar(fila) || "Sin identificador"}</p><p className="truncate text-xs text-slate-text">{fila.usuario || "Sin usuario"} · contraseña oculta</p>{fila.errores.length > 0 && <p className="mt-1 text-xs text-red-700">{fila.errores.join(" · ")}</p>}{fila.duplicada && <p className="mt-1 text-xs text-amber-700">Coincide con recurso y usuario existentes; está excluida inicialmente.</p>}</div>
                <span className="shrink-0 text-xs text-slate-text">Fila {fila.numeroFila}</span>
              </li>)}
            </ul>
          </>}

          <footer className="mt-5 flex flex-col-reverse gap-3 border-t border-border-line pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={cerrar} disabled={procesando || leyendo} className="min-h-11 rounded-xl border border-border-line px-5 text-sm font-semibold hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50">{resultado ? "Cerrar" : "Cancelar"}</button>
            {!resultado && <button type="button" onClick={importar} disabled={!seleccionadas || procesando || leyendo} className="min-h-11 rounded-xl bg-emerald-primary px-5 text-sm font-semibold text-white hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{procesando ? "Importando…" : `Importar ${seleccionadas} credenciales`}</button>}
          </footer>
        </section>
      </FocusTrap>
    </div>
  );
}
