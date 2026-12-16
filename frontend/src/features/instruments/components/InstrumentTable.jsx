/**
 * @uso        Tabla principal adaptable de productos financieros
 * @funciones  InstrumentTable({ instrumentos, alEditar, alVerMovimientos })
 * @datos      Muestra los campos clave y estados de cada producto
 * @eventos    Edita un instrumento o abre su historial de movimientos
 * @estados    Ninguno
 * @usadoPor   InstrumentosPage
 */
import { formatoMoneda } from "../../../features/contabilidad/utils/contabilidadHelpers";

const etiquetaTipo = { ACCOUNT: "Cuenta", CARD: "Tarjeta", CREDIT: "Crédito" };
const etiquetaEstado = { ACTIVE: "Activa", BLOCKED: "Bloqueada", INACTIVE: "Inactiva" };

function saldoDe(instrumento) {
  if (instrumento.instrument_type === "ACCOUNT" || (instrumento.instrument_type === "CARD" && instrumento.card_type === "DEBITO")) {
    return { nombre: "Disponible", valor: instrumento.available_balance };
  }
  return {
    nombre: instrumento.instrument_type === "CREDIT" ? "Pago total" : "Deuda",
    valor: instrumento.current_debt ?? instrumento.total_payoff_amount,
  };
}

export default function InstrumentTable({ instrumentos, alEditar, alVerMovimientos }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border-line/50">
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <caption className="sr-only">Productos financieros registrados</caption>
        <thead className="bg-bg-cream/70 text-xs uppercase tracking-wide text-slate-text"><tr>
          <th scope="col" className="px-4 py-3">Producto</th><th scope="col" className="px-4 py-3">Tipo</th><th scope="col" className="px-4 py-3">Saldo / deuda</th><th scope="col" className="px-4 py-3">Estado</th><th scope="col" className="px-4 py-3">Bre-B</th><th scope="col" className="px-4 py-3">Acciones</th>
        </tr></thead>
        <tbody className="divide-y divide-border-line/40">{instrumentos.map((instrumento) => {
          const saldo = saldoDe(instrumento);
          const llaves = (instrumento.breb_keys || []).filter((llave) => llave.is_active).length;
          return <tr key={instrumento.id} className="bg-white/40 hover:bg-emerald-primary/5">
            <th scope="row" className="px-4 py-3 font-normal"><p className="font-semibold text-bg-dark">{instrumento.label_name}</p><p className="text-xs text-slate-text">{instrumento.financial_entity} · {instrumento.holder_name}</p>{instrumento.instrument_number && <p className="font-mono text-xs text-slate-text">{instrumento.instrument_number}</p>}</th>
            <td className="px-4 py-3 text-slate-text">{etiquetaTipo[instrumento.instrument_type]}{instrumento.instrument_type === "CARD" ? ` · ${instrumento.card_network || "Otra"}` : ""}<span className="block text-xs">{instrumento.institution_kind === "OTHER_ENTITY" ? "Otra entidad" : "Banco"}</span></td>
            <td className="px-4 py-3"><span className="block text-xs text-slate-text">{saldo.nombre}</span><strong className="tabular-nums text-bg-dark">{formatoMoneda.format(Number(saldo.valor) || 0)}</strong>{Number(instrumento.pockets_total_balance) > 0 && <span className="block text-xs text-slate-text">Bolsillos {formatoMoneda.format(instrumento.pockets_total_balance)}</span>}</td>
            <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${instrumento.status === "BLOCKED" ? "bg-cat-expense/15 text-cat-expense" : instrumento.status === "ACTIVE" ? "bg-emerald-primary/10 text-emerald-primary" : "bg-slate-text/10 text-slate-text"}`}>{etiquetaEstado[instrumento.status] || instrumento.status}</span>{instrumento.has_pending_movements && <span className="mt-1 block text-xs font-medium text-cat-income">En proceso</span>}</td>
            <td className="px-4 py-3 text-slate-text">{llaves ? `${llaves} activas` : "—"}</td>
            <td className="px-4 py-3"><div className="flex gap-2"><button type="button" onClick={(evento) => alEditar(instrumento, evento)} className="min-h-9 rounded-lg border border-border-line px-3 text-xs font-semibold text-slate-text hover:bg-white">Editar</button><button type="button" onClick={(evento) => alVerMovimientos(instrumento, evento)} className="min-h-9 rounded-lg bg-emerald-primary px-3 text-xs font-semibold text-bg-cream hover:bg-emerald-hover">Movimientos</button></div></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  );
}
