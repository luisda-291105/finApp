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

function validarTelefono(texto) {
  let digitos = String(texto ?? "").replace(/\D/g, "");
  if (digitos.startsWith("00")) digitos = digitos.slice(2);
  const internacional = String(texto ?? "").trim().startsWith("+") || String(texto ?? "").trim().startsWith("00");
  const tienePrefijoColombia = digitos.startsWith("57");
  const nacional = tienePrefijoColombia ? digitos.slice(2) : digitos;

  if (tienePrefijoColombia || (!internacional && nacional.length <= 10)) {
    if (nacional.length !== 10) {
      return "El celular colombiano debe tener exactamente 10 dígitos.";
    }
    if (nacional.startsWith("3") || /^60[1245678]\d{7}$/.test(nacional)) return null;
    return "El celular colombiano debe empezar por 3 y tener 10 dígitos.";
  }

  if (nacional.length < 8 || nacional.length > 15) {
    return "El teléfono debe tener entre 8 y 15 dígitos internacionales.";
  }
  return null;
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
      validarItem={validarTelefono}
      claveItem={normalizarTelefonoColombia}
      prepararEdicion={(telefono) => limpiarTelefono(telefono)}
      type="tel"
      inputMode="tel"
      pattern="(?:\\+?57)?(?:3\\d{9}|60[1245678]\\d{7})|\\+\\d{8,15}"
      maxLength={255}
      placeholder="Ej. 300 123 4567 (Enter para agregar)"
      etiquetaCampo="teléfono"
    />
  );
}
