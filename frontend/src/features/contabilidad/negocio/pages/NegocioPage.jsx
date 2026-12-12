/**
 * @uso        Página de Negocio - contabilidad orientada a negocios (solo diseño gráfico)
 * @funciones  NegocioPage()
 * @datos      Muestra un diseño visual sin lógica de negocio
 * @eventos    Ninguno
 * @estados    Ninguno
 * @usadoPor   App.jsx mediante la API pública de features/contabilidad
 */
import { AvisoEnDesarrollo } from "../../../enDesarrollo";
import { Card } from "../../../../components/ui";

export default function NegocioPage() {
  return (
    <section aria-labelledby="negocio-title" className="space-y-6 pt-6 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-w-0">
        <div className="min-w-0">
          <p className="text-sm font-medium text-emerald-primary">
            FinApp / Panel
          </p>
          <h1
            id="negocio-title"
            className="mt-1 font-display text-2xl sm:text-3xl font-medium text-bg-dark truncate"
          >
            Negocio
          </h1>
          <p className="mt-1 text-sm text-slate-text truncate">
            Contabilidad y gestión orientada a negocios.
          </p>
        </div>
      </div>
      <AvisoEnDesarrollo
        titulo="Módulo Negocio en desarrollo"
        mensaje="Esta sección está en fase de diseño gráfico. La funcionalidad de contabilidad para negocios se implementará próximamente."
        className="w-full"
      />
      <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="p-4 sm:p-6 space-y-4 min-w-0">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-emerald-primary/10 flex items-center justify-center">
              <svg className="w-6 h-6 text-emerald-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-bg-dark truncate">Resumen financiero</h3>
              <p className="text-sm text-slate-text truncate">Visión general de ingresos, gastos y balance</p>
            </div>
          </div>
          <div className="space-y-2 border-t border-border-line pt-4">
            <div className="flex justify-between text-sm">
              <span className="text-slate-text truncate">Ingresos mensuales</span>
              <span className="font-medium text-emerald-primary whitespace-nowrap">$0.00</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-text truncate">Gastos mensuales</span>
              <span className="font-medium text-red-600 whitespace-nowrap">$0.00</span>
            </div>
            <div className="flex justify-between text-sm font-medium pt-2 border-t border-border-line">
              <span className="text-bg-dark truncate">Balance neto</span>
              <span className="text-bg-cream whitespace-nowrap">$0.00</span>
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-6 space-y-4 min-w-0">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-bg-dark truncate">Facturación</h3>
              <p className="text-sm text-slate-text truncate">Emisión y seguimiento de facturas</p>
            </div>
          </div>
          <div className="space-y-3 border-t border-border-line pt-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-sm text-slate-text truncate">Facturas pendientes</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap shrink-0">0</span>
            </div>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-sm text-slate-text truncate">Facturas pagadas</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-200 whitespace-nowrap shrink-0">0</span>
            </div>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-sm text-slate-text truncate">Borradores</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200 whitespace-nowrap shrink-0">0</span>
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-6 space-y-4 min-w-0">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center">
              <svg className="w-6 h-6 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-bg-dark truncate">Clientes y proveedores</h3>
              <p className="text-sm text-slate-text truncate">Gestión de contactos comerciales</p>
            </div>
          </div>
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
            <div className="space-y-3 border-l-2 border-purple-500/20 pl-4 min-w-0">
              <h4 className="text-sm font-medium text-purple-500">Clientes</h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-sm text-slate-text truncate">Activos</span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 whitespace-nowrap shrink-0">0</span>
                </div>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-sm text-slate-text truncate">Cuentas por cobrar</span>
                  <span className="font-medium text-emerald-primary whitespace-nowrap">$0.00</span>
                </div>
              </div>
            </div>
            <div className="space-y-3 border-l-2 border-red-500/20 pl-4 min-w-0">
              <h4 className="text-sm font-medium text-red-500">Proveedores</h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-sm text-slate-text truncate">Registrados</span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 whitespace-nowrap shrink-0">0</span>
                </div>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-sm text-slate-text truncate">Cuentas por pagar</span>
                  <span className="font-medium text-red-600 whitespace-nowrap">$0.00</span>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-4 sm:p-6 space-y-4 min-w-0">
        <h2 className="font-display text-lg font-semibold text-bg-dark">Próximas funcionalidades</h2>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <div className="p-4 rounded-xl border border-border-line bg-emerald-primary/5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-emerald-primary/10 flex items-center justify-center mb-3 shrink-0">
              <svg className="w-5 h-5 text-emerald-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h4 className="font-medium text-bg-dark truncate">Libro diario</h4>
            <p className="mt-1 text-sm text-slate-text truncate">Registro cronológico de operaciones</p>
          </div>
          <div className="p-4 rounded-xl border border-border-line bg-blue-500/5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center mb-3 shrink-0">
              <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h4 className="font-medium text-bg-dark truncate">Plan de cuentas</h4>
            <p className="mt-1 text-sm text-slate-text truncate">Estructura contable personalizable</p>
          </div>
          <div className="p-4 rounded-xl border border-border-line bg-purple-500/5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center mb-3 shrink-0">
              <svg className="w-5 h-5 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h4 className="font-medium text-bg-dark truncate">IVA e impuestos</h4>
            <p className="mt-1 text-sm text-slate-text truncate">Cálculo y declaraciones automáticas</p>
          </div>
          <div className="p-4 rounded-xl border border-border-line bg-amber-500/5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center mb-3 shrink-0">
              <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h4 className="font-medium text-bg-dark truncate">Reportes financieros</h4>
            <p className="mt-1 text-sm text-slate-text truncate">Balances, PyG y flujos de caja</p>
          </div>
        </div>
      </Card>
    </section>
  );
}
