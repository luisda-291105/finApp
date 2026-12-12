/**
 * @uso        Campo de entrada múltiple de teléfonos con chips editables y agregado al presionar Enter
 * @funciones  TelefonosInput({ valor, alCambiar, deshabilitado, id, className })
 * @datos      Recibe y emite una cadena separada por comas con los teléfonos agregados
 * @eventos    Enter, blur, clic en chip para editar y clic en × para eliminar
 * @estados    Delegados en ChipsEditableInput
 * @usadoPor   ContactoForm, DetalleContactoModal
 */
import ChipsEditableInput from "./ChipsEditableInput";
import {
  formatearTelefonoColombia,
  normalizarTelefonoColombia,
  separarTelefonosContacto,
} from "../../../../utils/formatoTelefono";

function limpiarTelefono(texto) {
  return String(texto ?? "")
    .replace(/[^\d+]/g, "")
    .replace(/(?!^)\+/g, "");
}

function normalizarTelefonoEntrada(texto) {
  const limpio = limpiarTelefono(texto);
  if (!limpio) return "";
  return formatearTelefonoColombia(limpio);
}

export default function TelefonosInput({
  valor,
  alCambiar,
  deshabilitado = false,
  id = "registro-contacto-telefono",
  className = "",
}) {
  return (
    <ChipsEditableInput
      id={id}
      valor={valor}
      alCambiar={alCambiar}
      deshabilitado={deshabilitado}
      className={className}
      parsear={separarTelefonosContacto}
      limpiarEntrada={limpiarTelefono}
      normalizarItem={normalizarTelefonoEntrada}
      claveItem={normalizarTelefonoColombia}
      prepararEdicion={(telefono) => limpiarTelefono(telefono)}
      type="tel"
      inputMode="tel"
      maxLength={255}
      placeholder="Ej. 300 123 4567 (Enter para agregar)"
      etiquetaCampo="teléfono"
    />
  );
}
