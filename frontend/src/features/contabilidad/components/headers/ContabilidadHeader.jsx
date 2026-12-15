/**
 * @uso        Encabezado y acciones principales de Contabilidad
 * @funciones  ContabilidadHeader({ movimientos, alImportar })
 * @datos      Recibe los movimientos visibles y el callback de recarga tras importar
 * @eventos    Importar o exportar movimientos contables
 * @estados    Ninguno
 * @usadoPor   ContabilidadPage
 */
import ImportarExportarMovimientos from "./ImportarExportarMovimientos";

/** Encabezado que concentra las acciones globales de la página contable. */
export default function ContabilidadHeader({ movimientos, alImportar }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium text-emerald-primary">
          FinApp / Panel
        </p>
        <h1
          id="contabilidad-titulo"
          className="mt-1 font-display text-3xl font-medium text-bg-dark"
        >
          Contabilidad
        </h1>
        <p className="mt-1 text-sm text-slate-text">
          Revisa tus gastos, ahorros y balance disponible.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <ImportarExportarMovimientos
          movimientos={movimientos}
          alImportar={alImportar}
        />
      </div>
    </header>
  );
}
