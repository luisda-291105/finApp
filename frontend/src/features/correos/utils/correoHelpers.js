/**
 * @uso        Transformaciones y filtros puros de los datos de correo
 * @funciones  extraerLista, normalizarDireccion, quitarFuentesDuplicadas, fechaLegible, mapaMovimientosPorCorreo, esCorreoContable, coincideCategoria, coincideTipoMovimiento, tipoMovimientoCorreo, coincideDestino, combinarTarjetasCorreo, agruparFuentesPorCuenta
 * @datos      Respuestas de fuente, cuentas Gmail y mensajes
 * @eventos    Ninguno
 * @estados    Ninguno
 * @usadoPor   useCorreos, CorreoCuentaCard y BandejaCorreosModal
 */
import { clasificarMovimientoCorreo } from "./correoFinancieroHelpers";

export const CATEGORIAS_CORREO = [
  { id: "TODOS", etiqueta: "Todos" },
  { id: "IMPORTANTES", etiqueta: "Importantes" },
  { id: "NO_IMPORTANTES", etiqueta: "No importantes" },
  { id: "CONTABLES", etiqueta: "Contables" },
  { id: "ESTUDIOS", etiqueta: "Estudios" },
  { id: "ENTRETENIMIENTO", etiqueta: "Entretenimiento" },
  { id: "OTROS", etiqueta: "Otros" },
];

/** Filtros de tipo contable para correos: gasto, ingreso, por revisar y ahorros. */
export const FILTROS_TIPO_MOVIMIENTO = [
  { valor: "TODOS", etiqueta: "Todos" },
  { valor: "GASTO", etiqueta: "Gastos" },
  { valor: "INGRESO", etiqueta: "Ingresos" },
  { valor: "POR_REVISAR", etiqueta: "Por revisar" },
  { valor: "AHORRO", etiqueta: "Ahorros" },
];

export function extraerLista(respuesta) {
  if (Array.isArray(respuesta)) return respuesta;
  return respuesta?.data || respuesta?.content || [];
}

export function normalizarDireccion(direccion) {
  return String(direccion || "")
    .trim()
    .toLocaleLowerCase("es");
}

export function separarRemitente(remitente) {
  const texto = String(remitente || "").trim();
  const direccion = texto.match(/<?([^<>\s]+@[^<>\s]+)>?/);
  const nombre = direccion
    ? texto.replace(direccion[0], "").replace(/[\"']/g, "").trim()
    : "";
  return {
    nombre: nombre || (direccion ? direccion[1].split("@")[0] : texto),
    email: direccion?.[1] || "",
  };
}

export function separarDestinatarios(destinatarios, respaldo = "") {
  const texto = `${destinatarios || ""} ${respaldo || ""}`;
  const encontrados =
    texto.match(
      /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+/g,
    ) || [];
  const unicos = new Map(
    encontrados.map((correo) => [correo.toLowerCase(), correo]),
  );
  return [...unicos.values()];
}

export function quitarFuentesDuplicadas(fuentes) {
  const unicas = new Map();
  fuentes.forEach((fuente) => {
    const clave = normalizarDireccion(fuente.contenido);
    if (!clave) return;
    const existente = unicas.get(clave);
    if (!existente || (existente.estado === false && fuente.estado !== false))
      unicas.set(clave, fuente);
  });
  return [...unicas.values()];
}

export function fechaLegible(fecha) {
  const instante = new Date(fecha);
  if (Number.isNaN(instante.getTime())) return fecha || "";
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(instante);
}

const PATRON_AHORRO =
  /ahorro|ahorros|bolsillo|alcancia|cdat|fiducuenta|savings/;
const PATRON_POR_REVISAR =
  /por revisar|pendiente de revisar|pendiente por revisar/;
const PATRON_INGRESO =
  /nomina|salario|abono|consignacion|deposito|transferencia recibida|ingreso|reembolso|devolucion|income|payroll|refund|credited/;
const PATRON_GASTO =
  /compra|compras|factura|recibo|pago|pagaste|cobro|debito|retiro|retiraste|consumo|suscrip|subscription|invoice|receipt|payment|purchase|category.?purchases|cargo|transferiste|transferencia/;

function claveMovimientoGmail(correo) {
  const mensajeId = String(correo?.id || "").trim();
  if (!mensajeId) return { exacta: "", respaldo: "" };
  const cuentaId = String(correo?.cuentaGmailId || "").trim();
  return {
    exacta: cuentaId ? `${cuentaId}:${mensajeId}` : "",
    respaldo: mensajeId,
  };
}

function normalizarTipoDesdeMovimiento(movimiento) {
  if (!movimiento) return null;
  const estado = String(movimiento.estadoRevision || "")
    .trim()
    .toUpperCase();
  const tipo = String(movimiento.tipo || "")
    .trim()
    .toUpperCase();
  if (estado === "POR_REVISAR" || tipo === "POR_REVISAR") return "POR_REVISAR";
  if (tipo === "AHORRO") return "AHORRO";
  if (tipo === "INGRESO") return "INGRESO";
  if (tipo === "GASTO" || tipo === "TRANSFERENCIA") return "GASTO";
  return null;
}

/** Indexa movimientos con origen Gmail por su origenId (`cuentaId:mensajeId`) y por mensajeId. */
export function mapaMovimientosPorCorreo(movimientos = []) {
  const porClave = new Map();
  if (!Array.isArray(movimientos)) return porClave;
  for (const movimiento of movimientos) {
    if (
      String(movimiento?.origenTipo || "")
        .trim()
        .toUpperCase() !== "GMAIL"
    ) {
      continue;
    }
    const origenId = String(movimiento?.origenId || "").trim();
    if (!origenId) continue;
    const tipoNormalizado = normalizarTipoDesdeMovimiento(movimiento);
    if (!tipoNormalizado) continue;
    const separador = origenId.indexOf(":");
    const mensajeId =
      separador > 0 && separador < origenId.length - 1
        ? origenId.slice(separador + 1)
        : origenId;
    if (!porClave.has(origenId) || tipoNormalizado === "POR_REVISAR") {
      porClave.set(origenId, tipoNormalizado);
    }
    if (
      mensajeId &&
      (!porClave.has(mensajeId) || tipoNormalizado === "POR_REVISAR")
    ) {
      porClave.set(mensajeId, tipoNormalizado);
    }
  }
  return porClave;
}

function buscarTipoMovimientoEnMapa(correo, mapaMovimientos) {
  if (!mapaMovimientos || mapaMovimientos.size === 0) return null;
  const { exacta, respaldo } = claveMovimientoGmail(correo);
  return (
    (exacta && mapaMovimientos.get(exacta)) ||
    (respaldo && mapaMovimientos.get(respaldo)) ||
    null
  );
}

/** Indica si un correo pertenece a Contables por su clasificación o por tener un movimiento asociado. */
export function esCorreoContable(correo, mapaMovimientos = null) {
  return Boolean(
    correo?.esContable || buscarTipoMovimientoEnMapa(correo, mapaMovimientos),
  );
}

export function coincideCategoria(correo, categoria, mapaMovimientos = null) {
  const contable = esCorreoContable(correo, mapaMovimientos);
  const tieneClasificacion = Boolean(
    contable || correo.esEstudios || correo.esEntretenimiento,
  );
  switch (categoria) {
    case "IMPORTANTES":
      return Boolean(correo.esImportante);
    case "NO_IMPORTANTES":
      return !correo.esImportante && tieneClasificacion;
    case "CONTABLES":
      return contable;
    case "ESTUDIOS":
      return Boolean(correo.esEstudios);
    case "ENTRETENIMIENTO":
      return Boolean(correo.esEntretenimiento);
    case "OTROS":
      return !correo.esImportante && !tieneClasificacion;
    default:
      return true;
  }
}

/** Deriva el tipo contable (GASTO/INGRESO/POR_REVISAR/AHORRO) priorizando los movimientos de Contabilidad. */
export function tipoMovimientoCorreo(correo, mapaMovimientos = null) {
  const tipoRegistrado = buscarTipoMovimientoEnMapa(correo, mapaMovimientos);
  if (tipoRegistrado) return tipoRegistrado;
  const clasificacion = clasificarMovimientoCorreo(correo);
  if (clasificacion?.tipo === "INGRESO") return "INGRESO";
  if (
    clasificacion?.tipo === "GASTO" ||
    clasificacion?.tipo === "TRANSFERENCIA"
  ) {
    return "GASTO";
  }
  const texto =
    `${correo?.asunto || ""} ${correo?.remitente || ""} ${correo?.fragmento || ""} ${(correo?.nombresEtiquetas || []).join(" ")}`
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es-CO");
  if (PATRON_POR_REVISAR.test(texto)) return "POR_REVISAR";
  if (PATRON_AHORRO.test(texto)) return "AHORRO";
  if (PATRON_INGRESO.test(texto)) return "INGRESO";
  if (PATRON_GASTO.test(texto)) return "GASTO";
  return "POR_REVISAR";
}

/** Aplica el filtro de tipo contable: solo restringe a correos contables; TODOS deja pasar todo. */
export function coincideTipoMovimiento(correo, tipo, mapaMovimientos = null) {
  if (!tipo || tipo === "TODOS") return true;
  if (!esCorreoContable(correo, mapaMovimientos)) return false;
  return tipoMovimientoCorreo(correo, mapaMovimientos) === tipo;
}

export function coincideDestino(correo, direccion) {
  return String(correo.destinatario || "")
    .toLocaleLowerCase("es")
    .split(/[;,]/)
    .some((destino) => {
      const direccionEncontrada = destino.match(/<?([^<>\s,;]+@[^<>\s,;]+)>?/);
      return direccionEncontrada?.[1] === normalizarDireccion(direccion);
    });
}

export function combinarTarjetasCorreo(
  fuentes,
  cuentasGmail,
  cuentaSeleccionadaId,
) {
  const tarjetasPorDireccion = new Map();
  fuentes.forEach((fuente) => {
    const clave = normalizarDireccion(fuente.contenido);
    if (clave)
      tarjetasPorDireccion.set(clave, { ...fuente, tipoTarjeta: "FUENTE" });
  });
  cuentasGmail.forEach((cuenta) => {
    const clave = normalizarDireccion(cuenta.email);
    if (!clave) return;
    const fuenteExistente = tarjetasPorDireccion.get(clave);
    if (fuenteExistente) {
      const debePreferirse = String(cuenta.id) === String(cuentaSeleccionadaId);
      tarjetasPorDireccion.set(clave, {
        ...fuenteExistente,
        cuentaGmailId:
          debePreferirse || !fuenteExistente.cuentaGmailId
            ? cuenta.id
            : fuenteExistente.cuentaGmailId,
      });
      return;
    }
    tarjetasPorDireccion.set(clave, {
      idFuente: `gmail-${cuenta.id}`,
      contenido: cuenta.email,
      tipo: "CORREO",
      estado: true,
      tipoTarjeta: "CUENTA_GMAIL",
      cuentaGmailId: cuenta.id,
    });
  });
  return [...tarjetasPorDireccion.values()];
}

/**
 * Agrupa las fuentes por la cuenta Gmail a la que pertenecen.
 * Evita consultar una cuenta con fuentes de otra: el backend devuelve los mensajes
 * cacheados de la cuenta y, al repartirlos con las mismas claves `idFuente`, la
 * última cuenta sobrescribía los mensajes de las anteriores.
 * Orden: respeta el orden de `cuentasGmail`; cada grupo incluye la cuenta aunque no
 * tenga fuentes propias, para consultar también su bandeja.
 */
export function agruparFuentesPorCuenta(
  fuentes,
  cuentasGmail,
  cuentaSeleccionadaId,
) {
  const cuentas = (cuentasGmail || []).filter((cuenta) => cuenta?.id);
  if (cuentas.length === 0) return [];
  const grupos = new Map(
    cuentas.map((cuenta) => [
      String(cuenta.id),
      { cuentaId: cuenta.id, fuentes: [] },
    ]),
  );
  const idPorDireccion = new Map();
  cuentas.forEach((cuenta) => {
    const direccion = normalizarDireccion(cuenta.email);
    if (direccion) idPorDireccion.set(direccion, String(cuenta.id));
  });
  const idRespaldo = grupos.has(String(cuentaSeleccionadaId))
    ? String(cuentaSeleccionadaId)
    : String(cuentas[0].id);
  (fuentes || []).forEach((fuente) => {
    if (!fuente) return;
    const idDeclarado = fuente.cuentaGmailId
      ? String(fuente.cuentaGmailId)
      : "";
    const idPorCorreo =
      idPorDireccion.get(normalizarDireccion(fuente.contenido)) || "";
    const cuentaId = grupos.has(idDeclarado)
      ? idDeclarado
      : idPorCorreo || idRespaldo;
    grupos.get(cuentaId)?.fuentes.push(fuente);
  });
  return [...grupos.values()];
}
