/**
 * @uso        Formulario dinámico de alta y edición de instrumentos financieros
 * @funciones  InstrumentModal({ abierto, instrumento, cuentas, alCerrar, alGuardar })
 * @datos      Recoge los campos comunes y específicos de cada tipo de producto
 * @eventos    Guarda el instrumento y sus llaves Bre-B asociadas
 * @estados    tipo, valores, llaves, error y enviando
 * @usadoPor   InstrumentosPage
 */
import { useEffect, useMemo, useRef, useState } from "react";
import FocusTrap from "focus-trap-react";
import { Plus, Trash2 } from "lucide-react";
import { useCierreConEsc } from "../../../hooks/useCierreConEsc";
import { useRetornoDeFoco } from "../../../hooks/useRetornoDeFoco";

const CLASES_INPUT = "min-h-11 w-full rounded-xl border border-border-line bg-white px-3 text-sm text-bg-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary";
const OPCIONES = {
  instrument_type: [["ACCOUNT", "Cuenta"], ["CARD", "Tarjeta"], ["CREDIT", "Crédito"]],
  institution_kind: [["BANK", "Banco"], ["OTHER_ENTITY", "Otra entidad"]],
  status: [["ACTIVE", "Activa"], ["BLOCKED", "Bloqueada"], ["INACTIVE", "Inactiva"]],
  account_type: [["AHORRO", "Ahorros"], ["CORRIENTE", "Corriente"], ["CREDITO", "Crédito"]],
  card_type: [["DEBITO", "Débito"], ["CREDITO", "Crédito"]],
  card_network: [["VISA", "Visa"], ["MASTERCARD", "Mastercard"], ["OTHER", "Otra"]],
  breb_key_type: [["PHONE", "Celular"], ["ID", "Cédula"], ["EMAIL", "Correo"], ["ALIAS", "Alias"]],
};
const CAMPOS = {
  base: [
    ["holder_name", "Titular", "text", true], ["label_name", "Nombre o alias", "text", true],
    ["financial_entity", "Entidad financiera", "text", true], ["instrument_number", "Número de cuenta o tarjeta", "text"],
    ["expiration_date", "Vencimiento (MM/YY)", "text"], ["status", "Estado", "select"],
    ["institution_kind", "Clase de entidad", "select"], ["clearing_balance", "Saldo en canje", "number"],
  ],
  ACCOUNT: [["account_type", "Tipo de cuenta", "select", true], ["total_balance", "Saldo total", "number"], ["available_balance", "Saldo disponible", "number"], ["pending_charge", "Cobro pendiente", "number"], ["pockets_total_balance", "Saldo total en bolsillos", "number"], ["plan_type", "Tipo de plan", "text"], ["is_4x1000_exempt", "Exenta del 4x1000", "checkbox"]],
  CARD: [["card_type", "Tipo de tarjeta", "select", true], ["card_network", "Red", "select", true], ["linked_account_id", "Cuenta conectada", "account"], ["limit_balance", "Saldo límite", "number"], ["credit_limit_total", "Cupo total", "number"], ["credit_limit_available", "Cupo disponible", "number"], ["current_debt", "Deuda actual", "number"], ["minimum_payment", "Pago mínimo", "number"], ["exchange_rate", "Tasa de cambio", "number"], ["next_payment_date", "Próximo pago", "date"], ["fund_balance", "Saldo en fondo", "number"]],
  CREDIT: [["credit_number", "Número de crédito", "text", true], ["total_payoff_amount", "Pago total", "number"], ["next_installment_amount", "Próxima cuota", "number"], ["payment_due_date", "Fecha de pago", "date"], ["past_due_amount", "Valor en mora", "number"], ["days_past_due", "Días en mora", "number"], ["interest_rate_type", "Tipo de tasa", "text"], ["interest_rate", "Tasa de interés", "number"], ["unapplied_payment", "Pago por aplicar", "number"]],
};
const valorInicial = (instrumento, tipo) => ({
  instrument_type: tipo || "ACCOUNT", institution_kind: "BANK", holder_name: "", label_name: "", financial_entity: "", status: "ACTIVE",
  ...instrumento,
});

export default function InstrumentModal({ abierto, instrumento = null, cuentas = [], triggerRef, alCerrar, alGuardar, alEliminar }) {
  const panelRef = useRef(null);
  const [tipo, setTipo] = useState("ACCOUNT");
  const [valores, setValores] = useState(valorInicial(null, "ACCOUNT"));
  const [llaves, setLlaves] = useState([]);
  const [tipoLlave, setTipoLlave] = useState("PHONE");
  const [valorLlave, setValorLlave] = useState("");
  const [cvv, setCvv] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const esEdicion = Boolean(instrumento?.id);
  const campos = useMemo(() => [
    ...CAMPOS.base,
    ...(CAMPOS[tipo] || []),
  ], [tipo]);

  const cerrar = () => {
    setCvv("");
    alCerrar();
  };
  useCierreConEsc({ activo: abierto, zIndex: 80, alCerrar: () => !enviando && cerrar() });
  useRetornoDeFoco({ activo: abierto, triggerRef });

  useEffect(() => {
    if (!abierto) return;
    const nuevoTipo = instrumento?.instrument_type || "ACCOUNT";
    setTipo(nuevoTipo);
    setValores(valorInicial(instrumento, nuevoTipo));
    setLlaves(instrumento?.breb_keys || []);
    setCvv("");
    setError("");
  }, [abierto, instrumento]);

  if (!abierto) return null;
  const cambiar = (campo, valor) => setValores((actuales) => ({ ...actuales, [campo]: valor }));
  const agregarLlave = () => {
    const limpia = valorLlave.trim();
    if (!limpia) return;
    setLlaves((actuales) => [...actuales, { key_type: tipoLlave, key_value: limpia, is_active: true }]);
    setValorLlave("");
  };
  const enviar = async (evento) => {
    evento.preventDefault();
    setEnviando(true);
    setError("");
    const payload = {
      instrument_type: tipo,
      ...Object.fromEntries(campos.map(([campo]) => [campo, valores[campo]])),
      breb_keys: llaves,
    };
    if (cvv) payload.security_code = cvv;
    for (const [campo, , formato] of campos) {
      if (formato === "number" && payload[campo] !== "" && payload[campo] != null) payload[campo] = Number(payload[campo]);
      if (formato === "number" && payload[campo] === "") payload[campo] = null;
      if (formato === "account" && !payload[campo]) payload[campo] = null;
    }
    try {
      await alGuardar(instrumento?.id, payload);
      cerrar();
    } catch (fallo) {
      setError(fallo?.message || "No se pudo guardar el instrumento.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="modal-overlay-dashboard z-[120] flex items-end justify-center bg-bg-dark/70 p-0 sm:items-center sm:p-4" onMouseDown={(evento) => evento.target === evento.currentTarget && !enviando && cerrar()}>
      <FocusTrap focusTrapOptions={{ allowOutsideClick: true, escapeDeactivates: false, initialFocus: () => panelRef.current, returnFocusOnDeactivate: false }}><section ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="instrument-modal-title" tabIndex={-1} className="glass-surface modal-sheet-mobile relative mb-[var(--bottom-nav-alto)] max-h-[88dvh] w-full max-w-3xl overflow-y-auto rounded-t-[1.75rem] border border-border-line/30 bg-bg-cream/95 p-5 text-bg-dark shadow-xl outline-none sm:mb-0 sm:max-h-[92vh] sm:rounded-3xl sm:p-7">
        <header className="mb-5 flex items-start justify-between gap-4 border-b border-border-line/40 pb-4">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-emerald-primary">Productos financieros</p><h2 id="instrument-modal-title" className="mt-1 font-display text-2xl font-semibold">{esEdicion ? "Editar instrumento" : "Nuevo producto"}</h2><p className="mt-1 text-sm text-slate-text">FinApp registra y analiza los productos que tienes en otras entidades.</p></div>
          <button type="button" onClick={cerrar} aria-label="Cerrar formulario" className="rounded-lg p-2 text-slate-text hover:bg-white">×</button>
        </header>
        {!esEdicion && <fieldset className="mb-5 grid grid-cols-3 gap-2" aria-label="Tipo de instrumento">
          {OPCIONES.instrument_type.map(([valor, etiqueta]) => <button key={valor} type="button" aria-pressed={tipo === valor} onClick={() => { setTipo(valor); cambiar("instrument_type", valor); }} className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${tipo === valor ? "border-emerald-primary bg-emerald-primary text-bg-cream" : "border-border-line bg-white text-slate-text hover:bg-bg-cream"}`}>{etiqueta}</button>)}
        </fieldset>}
        <form onSubmit={enviar} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {campos.map(([campo, etiqueta, formato, requerido]) => (
              <label key={campo} className={`block text-sm font-medium ${formato === "checkbox" ? "flex min-h-11 items-center gap-3 rounded-xl border border-border-line bg-white px-3" : ""}`}>
                {formato === "checkbox" ? <><input type="checkbox" checked={Boolean(valores[campo])} onChange={(evento) => cambiar(campo, evento.target.checked)} className="h-4 w-4 accent-emerald-primary" />{etiqueta}</> : <>{etiqueta}{formato === "select" ? <select required={requerido} value={valores[campo] || ""} onChange={(evento) => cambiar(campo, evento.target.value)} className={`${CLASES_INPUT} mt-1`}>{campo !== "status" && <option value="">Selecciona</option>}{(OPCIONES[campo] || []).map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}</select> : formato === "account" ? <select value={valores[campo] || ""} onChange={(evento) => cambiar(campo, evento.target.value)} className={`${CLASES_INPUT} mt-1`}><option value="">Sin cuenta conectada</option>{cuentas.map((cuenta) => <option key={cuenta.id} value={cuenta.id}>{cuenta.label_name} · {cuenta.financial_entity}</option>)}</select> : <input required={requerido} type={formato === "number" ? "number" : formato} min={formato === "number" ? "0" : undefined} step={campo === "exchange_rate" || campo === "interest_rate" ? "0.0001" : formato === "number" ? "0.01" : undefined} pattern={campo === "expiration_date" ? "(0[1-9]|1[0-2])/\\d{2}" : undefined} placeholder={campo === "expiration_date" ? "MM/YY" : undefined} value={valores[campo] ?? ""} onChange={(evento) => cambiar(campo, evento.target.value)} className={`${CLASES_INPUT} mt-1`} />}</>}
              </label>
            ))}
          </div>

          {tipo === "CARD" && <label className="block text-sm font-medium">CVV / CVC (opcional)<input type="password" inputMode="numeric" maxLength={4} autoComplete="new-password" value={cvv} onChange={(evento) => setCvv(evento.target.value.replace(/\D/g, "").slice(0, 4))} className={`${CLASES_INPUT} mt-1`} /><span className="mt-1 block text-xs text-slate-text">No se almacena por seguridad.</span></label>}

          <section className="rounded-2xl border border-border-line/50 bg-white/60 p-4" aria-labelledby="breb-title">
            <div className="mb-3"><h3 id="breb-title" className="font-semibold">Llaves Bre-B</h3><p className="text-xs text-slate-text">Asocia las llaves registradas en la entidad externa.</p></div>
            <div className="grid gap-2 sm:grid-cols-[0.8fr_1fr_auto]">
              <select aria-label="Tipo de llave Bre-B" value={tipoLlave} onChange={(evento) => setTipoLlave(evento.target.value)} className={CLASES_INPUT}>{OPCIONES.breb_key_type.map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}</select>
              <input aria-label="Valor de llave Bre-B" value={valorLlave} onChange={(evento) => setValorLlave(evento.target.value)} placeholder="Celular, correo o alias" className={CLASES_INPUT} />
              <button type="button" onClick={agregarLlave} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-primary px-4 text-sm font-semibold text-bg-cream hover:bg-emerald-hover"><Plus className="h-4 w-4" aria-hidden="true" />Agregar</button>
            </div>
            {llaves.length > 0 && <ul className="mt-3 space-y-2">{llaves.map((llave, indice) => <li key={`${llave.key_type}-${llave.key_value}-${indice}`} className="flex items-center justify-between gap-3 rounded-lg bg-bg-cream px-3 py-2 text-sm"><span>{OPCIONES.breb_key_type.find(([valor]) => valor === llave.key_type)?.[1]} · {llave.key_value}</span><button type="button" aria-label={`Quitar llave ${llave.key_value}`} onClick={() => setLlaves((actuales) => actuales.filter((_, posicion) => posicion !== indice))} className="rounded p-1 text-cat-expense hover:bg-white"><Trash2 className="h-4 w-4" aria-hidden="true" /></button></li>)}</ul>}
          </section>
          {error && <p role="alert" className="rounded-xl border border-cat-expense/40 bg-cat-expense/10 p-3 text-sm text-cat-expense">{error}</p>}
          <footer className="flex flex-col-reverse gap-2 border-t border-border-line/40 pt-4 sm:flex-row sm:items-center sm:justify-between">{esEdicion ? <button type="button" onClick={alEliminar} disabled={enviando} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-cat-expense hover:bg-cat-expense/10">Desactivar producto</button> : <span />}<div className="flex flex-col-reverse gap-2 sm:flex-row"><button type="button" onClick={cerrar} disabled={enviando} className="min-h-11 rounded-xl border border-border-line px-4 text-sm font-semibold text-slate-text hover:bg-white">Cancelar</button><button type="submit" disabled={enviando} className="min-h-11 rounded-xl bg-emerald-primary px-5 text-sm font-semibold text-bg-cream hover:bg-emerald-hover disabled:opacity-60">{enviando ? "Guardando…" : "Guardar producto"}</button></div></footer>
        </form>
      </section></FocusTrap>
    </div>
  );
}
