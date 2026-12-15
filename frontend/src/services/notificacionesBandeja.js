const CLAVE_BANDEJA = "finapp_bandeja_notificaciones_correos";
const EVENTO_BANDEJA = "finapp:bandeja-notificaciones-cambio";
const DURACION_NOTIFICACION_MS = 24 * 60 * 60 * 1000;

function vigente(notificacion, ahora = Date.now()) {
  const fecha = new Date(notificacion?.fecha || 0).getTime();
  if (!Number.isFinite(fecha) || fecha <= 0) return false;
  return ahora - fecha <= DURACION_NOTIFICACION_MS;
}

export function leerNotificacionesBandeja() {
  try {
    const datos = JSON.parse(window.localStorage.getItem(CLAVE_BANDEJA) || "[]");
    const lista = Array.isArray(datos) ? datos : [];
    return lista.filter((item) => vigente(item));
  } catch {
    return [];
  }
}

export function guardarNotificacionesBandeja(notificaciones) {
  try {
    const lista = (Array.isArray(notificaciones) ? notificaciones : []).filter((item) =>
      vigente(item),
    );
    window.localStorage.setItem(CLAVE_BANDEJA, JSON.stringify(lista));
    window.setTimeout(() => {
      window.dispatchEvent(new window.Event(EVENTO_BANDEJA));
    }, 0);
  } catch {
    // Si el almacenamiento falla, la notificación permanece en memoria.
  }
}

function paginaActual() {
  if (typeof window === "undefined") return "";
  return window.location?.pathname || "";
}

export function registrarNotificacionBandeja(notificacion) {
  if (!notificacion?.id || !notificacion?.mensaje) return;
  const actuales = leerNotificacionesBandeja();
  const existente = actuales.find((item) => item.id === notificacion.id);
  const nueva = {
    id: notificacion.id,
    asunto: notificacion.asunto || "Aviso de FinApp",
    mensaje: notificacion.mensaje,
    fecha: notificacion.fecha || new Date().toISOString(),
    leida:
      existente?.mensaje === notificacion.mensaje
        ? existente.leida
        : false,
    origen: notificacion.origen || "aplicacion",
    tipo: notificacion.tipo || "advertencia",
    cuentaGmail: notificacion.cuentaGmail || "",
    pagina: notificacion.pagina || existente?.pagina || paginaActual(),
  };
  const actualizadas = existente
    ? actuales.map((item) => (item.id === nueva.id ? nueva : item))
    : [nueva, ...actuales];
  guardarNotificacionesBandeja(actualizadas);
}

export { EVENTO_BANDEJA };
