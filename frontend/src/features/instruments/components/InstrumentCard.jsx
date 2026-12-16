/**
 * @uso        Tarjeta de resumen de una cuenta, tarjeta o crédito
 * @funciones  InstrumentCard({ instrumento, alEditar, alVerMovimientos })
 * @datos      Presenta saldos, estado, cupos, mora y llaves activas
 * @eventos    Editar instrumento o abrir su historial
 * @estados    Ninguno
 * @usadoPor   InstrumentosPage
 */
import { ArrowDownLeft, ArrowUpRight, CreditCard, Landmark, MoreHorizontal, Wallet } from "lucide-react";
import { formatoMoneda } from "../../../features/contabilidad/utils/contabilidadHelpers";

const tipoNombre = { ACCOUNT: "Cuenta", CARD: "Tarjeta", CREDIT: "Crédito" };

export default function InstrumentCard({ instrumento, alEditar, alVerMovimientos }) {
  const esCuenta = instrumento.instrument_type === "ACCOUNT";
  const esTarjeta = instrumento.instrument_type === "CARD";
  const Icono = esCuenta ? Landmark : esTarjeta ? CreditCard : Wallet;
  const deuda = Number(instrumento.current_debt ?? instrumento.total_payoff_amount) || 0;
  const cupoTotal = Number(instrumento.credit_limit_total) || 0;
  const cupoDisponible = Number(instrumento.credit_limit_available) || 0;
  const usoCupo = cupoTotal > 0 ? Math.min(100, Math.round(((cupoTotal - cupoDisponible) / cupoTotal) * 100)) : 0;
  const llavesActivas = (instrumento.breb_keys || []).filter((llave) => llave.is_active).length;
  const montoPrincipal = esCuenta || (esTarjeta && instrumento.card_type === "DEBITO")
    ? Number(instrumento.available_balance) || 0
    : deuda;
  const etiquetaMonto = esCuenta || (esTarjeta && instrumento.card_type === "DEBITO")
    ? "Saldo disponible"
    : esTarjeta ? "Deuda actual" : "Pago total";

  return (
    <article className="glass-card flex min-h-64 flex-col justify-between rounded-2xl border border-border-line/50 p-5 shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-primary/10 text-emerald-primary">
              <Icono className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium uppercase tracking-wide text-slate-text">{instrumento.financial_entity}</p>
              <h2 className="truncate font-display text-lg font-semibold text-bg-dark">{instrumento.label_name}</h2>
            </div>
          </div>
          <button type="button" onClick={alEditar} aria-label={`Editar ${instrumento.label_name}`} className="rounded-lg p-2 text-slate-text hover:bg-emerald-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-bg-cream px-2.5 py-1 text-slate-text">{tipoNombre[instrumento.instrument_type]}</span>
          {esTarjeta && <span className="rounded-full bg-cat-income/15 px-2.5 py-1 text-cat-income">{instrumento.card_network || "Otra red"} · {instrumento.card_type}</span>}
          {instrumento.status === "BLOCKED" && <span className="rounded-full bg-cat-expense/15 px-2.5 py-1 text-cat-expense">Bloqueada</span>}
          {instrumento.status === "INACTIVE" && <span className="rounded-full bg-slate-text/10 px-2.5 py-1 text-slate-text">Inactiva</span>}
          {instrumento.has_pending_movements && <span className="rounded-full bg-cat-income/15 px-2.5 py-1 text-cat-income">En proceso</span>}
          {esCuenta && instrumento.is_4x1000_exempt && <span className="rounded-full bg-emerald-primary/10 px-2.5 py-1 text-emerald-primary">Exenta 4x1000</span>}
          {instrumento.institution_kind === "OTHER_ENTITY" && <span className="rounded-full bg-cat-other/15 px-2.5 py-1 text-cat-other">Otra entidad</span>}
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs text-slate-text">{etiquetaMonto}</p>
            <p className="font-display text-2xl font-semibold tabular-nums text-bg-dark">{formatoMoneda.format(montoPrincipal)}</p>
          </div>
          <p className="font-mono text-sm text-slate-text">{instrumento.instrument_number || instrumento.credit_number || "Sin número"}</p>
        </div>
        {esCuenta && Number(instrumento.pockets_total_balance) > 0 && (
          <p className="mt-2 text-xs text-slate-text">En bolsillos {formatoMoneda.format(instrumento.pockets_total_balance)}</p>
        )}
        {esTarjeta && instrumento.card_type === "CREDITO" && cupoTotal > 0 && (
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-xs text-slate-text"><span>Cupo utilizado · {usoCupo}%</span><span>Disponible {formatoMoneda.format(cupoDisponible)}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-border-line"><div className="h-full rounded-full bg-emerald-primary" style={{ width: `${usoCupo}%` }} /></div>
          </div>
        )}
        {instrumento.instrument_type === "CREDIT" && Number(instrumento.past_due_amount) > 0 && (
          <p className="mt-3 text-sm font-semibold text-cat-expense">En mora {formatoMoneda.format(instrumento.past_due_amount)} · {instrumento.days_past_due} días</p>
        )}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-line/40 pt-3">
        <p className="truncate text-xs text-slate-text">{llavesActivas ? `${llavesActivas} llaves Bre-B activas` : instrumento.expiration_date ? `Vence ${instrumento.expiration_date}` : instrumento.account_type || instrumento.card_network || instrumento.interest_rate_type || "Sin datos adicionales"}</p>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={alVerMovimientos} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-slate-text hover:bg-bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
            <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" /><ArrowUpRight className="-ml-2 h-3.5 w-3.5" aria-hidden="true" /> Movimientos
          </button>
          <button type="button" onClick={alEditar} className="min-h-9 rounded-lg bg-emerald-primary px-3 text-xs font-semibold text-bg-cream hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">Ver</button>
        </div>
      </div>
    </article>
  );
}
