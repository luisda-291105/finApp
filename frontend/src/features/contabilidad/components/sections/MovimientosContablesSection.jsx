/**
 * @uso        Listado filtrable y estados visibles de movimientos contables
 * @funciones  MovimientosContablesSection({ movimientos, filtros, ... })
 * @datos      Recibe movimientos, filtro activo y estados de consulta
 * @eventos    Cambia el filtro y abre el detalle de un movimiento
 * @estados    Ninguno
 * @usadoPor   ContabilidadPage
 */
import { useMemo, useState } from "react";
import { Card } from "../../../../components/ui";
import { Plus, Search, X } from "lucide-react";
import MovimientoItem from "../cards/MovimientoItem";
import { AlertaGlobal } from "../../../../features/error";
import { useUsuarioActivo } from "../../../../context/UsuarioActivoContext";

const TONOS_FILTRO = {
  INGRESO: {
    texto: "text-emerald-primary",
    activo: "bg-emerald-primary text-bg-cream",
    hover: "hover:bg-emerald-primary/10",
  },
  GASTO: {
    texto: "text-cat-expense",
    activo: "bg-cat-expense text-slate-text",
    hover: "hover:bg-cat-expense/10",
  },
  BOLSILLO: {
    texto: "text-cat-income",
    activo: "bg-cat-income text-slate-text",
    hover: "hover:bg-cat-income/10",
  },
};
const TONO_POR_TIPO = {
  TRANSFERENCIA: TONOS_FILTRO.GASTO,
  AHORRO: TONOS_FILTRO.BOLSILLO,
};
const TONO_NEUTRO = {
  texto: "text-slate-text",
  activo: "bg-emerald-primary text-bg-cream",
  hover: "hover:bg-emerald-primary/10",
};

/** Sección de movimientos con filtros y condiciones de carga, error o vacío. */
export default function MovimientosContablesSection({
  movimientos,
  filtros,
  filtroActivo,
  cargando,
  error,
  hayBolsillosActivos,
  disparadorMovimientoRef,
  alCambiarFiltro,
  alAbrirMovimiento,
  alAbrirDetalle,
}) {
  const { usuario } = useUsuarioActivo();
  const [busqueda, setBusqueda] = useState("");
  const movimientosFiltrados = useMemo(() => {
    const normalizar = (valor) => String(valor ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es")
      .trim();
    const consulta = normalizar(busqueda);
    if (!consulta) return movimientos;
    const nombreUsuario = usuario?.nombre || usuario?.nombreCompleto || "";
    return movimientos.filter((movimiento) => {
      const campos = [
        movimiento.fecha,
        movimiento.valor ?? movimiento.monto,
        movimiento.descripcion ?? movimiento.concepto,
        movimiento.nota,
        movimiento.referencia,
        movimiento.tipo,
        movimiento.ambito,
        movimiento.categoria,
        movimiento.medio_pago,
        nombreUsuario,
        movimiento.tercero_nombre,
      ];
      return campos.some((campo) => normalizar(campo).includes(consulta));
    });
  }, [movimientos, usuario, busqueda]);
  const { movimientosMesActual, movimientosAnteriores } = useMemo(() => {
    const ahora = new Date();
    const claveMesActual = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}`;
    const actuales = [];
    const anteriores = new Map();
    movimientosFiltrados.forEach((movimiento) => {
      const fecha = String(movimiento.fecha ?? "").slice(0, 10);
      const coincidencia = fecha.match(/^(\d{4})-(\d{2})/);
      const claveMes = coincidencia ? `${coincidencia[1]}-${coincidencia[2]}` : "sin-fecha";
      if (claveMes === claveMesActual || claveMes === "sin-fecha") {
        actuales.push(movimiento);
        return;
      }
      const [anio, mes] = claveMes.split("-");
      if (!anteriores.has(anio)) anteriores.set(anio, new Map());
      const meses = anteriores.get(anio);
      if (!meses.has(mes)) meses.set(mes, []);
      meses.get(mes).push(movimiento);
    });
    return { movimientosMesActual: actuales, movimientosAnteriores: anteriores };
  }, [movimientosFiltrados]);

  const renderizarMovimiento = (movimiento) => (
    <MovimientoItem
      key={movimiento.idMovimiento ?? movimiento.id}
      movimiento={movimiento}
      onDetalle={(evento) => alAbrirDetalle(movimiento, evento)}
    />
  );

  return (
    <Card
      como="section"
      aria-labelledby="movimientos-titulo"
      className="overflow-hidden"
    >
      <div className="flex items-center justify-between gap-4 border-b border-border-line/60 px-5 py-4">
        <div>
          <h2
            id="movimientos-titulo"
            className="font-display text-xl font-semibold text-bg-dark"
          >
            Movimientos
          </h2>
        </div>
        <button
          ref={disparadorMovimientoRef}
          type="button"
          onClick={alAbrirMovimiento}
          aria-label="Nuevo movimiento"
          title="Nuevo movimiento"
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-primary px-4 py-2.5 text-sm font-semibold text-bg-cream shadow-sm transition-colors hover:bg-emerald-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-b border-border-line/30 px-5 py-3">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filtrar movimientos por tipo"
        >
          {filtros.map((filtro) => {
            const tono =
              TONOS_FILTRO[filtro.valor] ||
              TONO_POR_TIPO[filtro.valor] ||
              TONO_NEUTRO;
            const seleccionado = filtroActivo === filtro.valor;
            return (
              <button
                key={filtro.valor}
                type="button"
                aria-pressed={seleccionado}
                onClick={() => alCambiarFiltro(filtro.valor)}
                className={`filtro-movimiento min-h-9 rounded-full px-3 text-sm font-medium transition-colors ${
                  seleccionado
                    ? tono.activo
                    : `${tono.texto} ${tono.hover}`
                }`}
              >
                {filtro.valor === "TODOS" ? "Todos" : filtro.etiqueta}
              </button>
            );
          })}
        </div>
        <label className="relative block min-w-[14rem] flex-1 sm:ml-auto sm:max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-text" aria-hidden="true" />
          <span className="sr-only">Buscar movimientos</span>
          <input
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar movimientos por fecha, valor, descripción, tipo, categoría, medio de pago o nombres"
            className="min-h-11 w-full rounded-xl border border-border-line bg-bg-cream pl-10 pr-10 text-sm text-bg-dark placeholder:text-slate-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
          />
          {busqueda && (
            <button type="button" onClick={() => setBusqueda("")} aria-label="Limpiar búsqueda de movimientos" className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-text hover:bg-white">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </label>
      </div>
      <AlertaGlobal
        tipo="error"
        mensaje={error}
        idBase="MovimientosContablesSection-error"
      />
      {cargando && (
        <p
          role="status"
          className="px-5 py-8 text-center text-sm text-slate-text"
        >
          Cargando movimientos...
        </p>
      )}
      {!cargando &&
        !error &&
        (movimientosFiltrados.length > 0 ? (
          <div className="space-y-3 px-5 pb-4">
            {movimientosMesActual.length > 0 && (
              <ul aria-label="Movimientos del mes actual" className="divide-y divide-border-line/50">
                {movimientosMesActual.map(renderizarMovimiento)}
              </ul>
            )}
            {[...movimientosAnteriores.entries()].sort(([anioA], [anioB]) => anioB.localeCompare(anioA)).map(([anio, meses]) => (
              <details key={anio} className="rounded-xl border border-border-line/50 bg-bg-cream/40 px-3">
                <summary className="cursor-pointer py-3 font-semibold text-bg-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                  {anio} <span className="text-sm font-normal text-slate-text">· { [...meses.values()].reduce((total, lista) => total + lista.length, 0) } movimientos</span>
                </summary>
                <div className="space-y-2 pb-3">
                  {[...meses.entries()].sort(([mesA], [mesB]) => mesB.localeCompare(mesA)).map(([mes, lista]) => {
                    const fechaMes = new Date(Date.UTC(Number(anio), Number(mes) - 1, 1));
                    const nombreMes = new Intl.DateTimeFormat("es-CO", { month: "long", timeZone: "UTC" }).format(fechaMes);
                    return (
                      <details key={`${anio}-${mes}`} className="rounded-lg border border-border-line/40 bg-white/50 px-3">
                        <summary className="cursor-pointer py-2.5 text-sm font-medium capitalize text-bg-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary">
                          {nombreMes} {anio} <span className="font-normal text-slate-text">· {lista.length}</span>
                        </summary>
                        <ul aria-label={`Movimientos de ${nombreMes} ${anio}`} className="divide-y divide-border-line/50">
                          {lista.map(renderizarMovimiento)}
                        </ul>
                      </details>
                    );
                  })}
                </div>
              </details>
            ))}
          </div>
        ) : (
          <p className="px-5 py-10 text-center text-slate-text">
            {busqueda ? "No hay movimientos que coincidan con la búsqueda." : "Sin movimientos registrados en este filtro."}
          </p>
        ))}
    </Card>
  );
}
