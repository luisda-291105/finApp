import DetalleFinancieroModal from "./DetalleFinancieroModal";

export default function DetalleBalanceModal({ abierto, triggerRef, alCerrar }) {
  return (
    <DetalleFinancieroModal
      tipo={abierto ? "BALANCE" : null}
      triggerRef={triggerRef}
      alCerrar={alCerrar}
    />
  );
}
