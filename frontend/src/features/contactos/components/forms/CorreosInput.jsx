/**
 * @uso        Campo de entrada múltiple de correos con chips editables y agregado al presionar Enter
 * @funciones  CorreosInput({ valor, alCambiar, deshabilitado, id, className })
 * @datos      Recibe y emite una cadena separada por comas con los correos agregados
 * @eventos    Enter, blur, clic en chip para editar y clic en × para eliminar
 * @estados    Delegados en ChipsEditableInput
 * @usadoPor   ContactoForm, DetalleContactoModal
 */
import ChipsEditableInput from "./ChipsEditableInput";
import {
  esCorreoValido,
  separarCorreosContacto,
} from "../../../../utils/formatoCorreo";

export default function CorreosInput({
  valor,
  alCambiar,
  deshabilitado = false,
  id = "registro-contacto-correo",
  className = "",
}) {
  return (
    <ChipsEditableInput
      id={id}
      valor={valor}
      alCambiar={alCambiar}
      deshabilitado={deshabilitado}
      className={className}
      parsear={separarCorreosContacto}
      normalizarItem={(texto) => texto.trim().toLocaleLowerCase()}
      claveItem={(texto) => texto.trim().toLocaleLowerCase()}
      validarItem={(texto) =>
        esCorreoValido(texto) ? null : "Ingresa un correo electrónico válido."
      }
      type="email"
      inputMode="email"
      maxLength={254}
      placeholder="Ej. correo@ejemplo.com (Enter para agregar)"
      etiquetaCampo="correo"
    />
  );
}
