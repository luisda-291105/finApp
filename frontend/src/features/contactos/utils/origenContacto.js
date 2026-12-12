const PREFIJO_CONTACTOS_GOOGLE = "GOOGLE_CONTACTS:";
const PREFIJO_ARCHIVO_CONTACTOS = "ARCHIVO:";

/** Devuelve el correo Gmail desde el que se importó, cuando está disponible. */
export function obtenerCorreoOrigenContacto(contacto, cuentasGmail = []) {
  const origen = String(contacto?.origen || "");
  if (contacto?.correoOrigen) return contacto.correoOrigen;
  if (!origen.startsWith(PREFIJO_CONTACTOS_GOOGLE)) return "";
  const cuentaId = origen.slice(PREFIJO_CONTACTOS_GOOGLE.length).split(":")[0];
  return (
    cuentasGmail.find((cuenta) => String(cuenta.id) === cuentaId)?.email || ""
  );
}

/** Devuelve la categoría de origen del contacto. */
export function obtenerOrigenContacto(contacto) {
  const origen = String(contacto?.origen || "");
  if (origen.startsWith(PREFIJO_CONTACTOS_GOOGLE)) return "Google Contacts";
  if (origen.startsWith(PREFIJO_ARCHIVO_CONTACTOS)) return origen.slice(PREFIJO_ARCHIVO_CONTACTOS.length) || "Archivo";
  return "FinApp";
}

/** Clasifica si el contacto llegó desde correo o se creó directamente en FinApp. */
export function obtenerTipoOrigenContacto(contacto) {
  const origen = String(contacto?.origen || "");
  if (origen.startsWith(PREFIJO_CONTACTOS_GOOGLE)) return "Correo";
  if (origen.startsWith(PREFIJO_ARCHIVO_CONTACTOS)) return "Importación";
  return "Manual";
}
