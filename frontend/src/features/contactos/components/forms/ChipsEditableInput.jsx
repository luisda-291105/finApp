/**
 * @uso        Campo reutilizable de chips editables en línea y agregado mediante Enter/blur
 * @funciones  ChipsEditableInput({ ... })
 * @datos      Recibe y emite una cadena separada por comas con los ítems válidos
 * @eventos    Enter, blur, clic en chip para editar, Escape para cancelar edición, clic en × para quitar
 * @estados    entrada, editandoIndice, valorEditando, errorLocal
 * @usadoPor   TelefonosInput, CorreosInput
 */
import { useEffect, useRef, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";

export default function ChipsEditableInput({
  valor,
  alCambiar,
  deshabilitado = false,
  id,
  className = "",
  parsear,
  limpiarEntrada = (texto) => texto,
  normalizarItem = (texto) => texto.trim(),
  claveItem = (texto) => texto.trim(),
  validarItem,
  prepararEdicion = (item) => item,
  type = "text",
  inputMode,
  pattern,
  maxLength = 255,
  placeholder = "",
  etiquetaCampo = "elemento",
}) {
  const [entrada, setEntrada] = useState("");
  const [editandoIndice, setEditandoIndice] = useState(null);
  const [valorEditando, setValorEditando] = useState("");
  const [errorLocal, setErrorLocal] = useState("");
  const editInputRef = useRef(null);
  const items = parsear(valor);

  useEffect(() => {
    if (editandoIndice !== null) {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    }
  }, [editandoIndice]);

  const agregarDesdeEntrada = () => {
    const partes = String(entrada ?? "")
      .split(/[,;\n]+/)
      .map((parte) => parte.trim())
      .filter(Boolean);
    if (partes.length === 0) {
      setErrorLocal("");
      return;
    }

    const siguientes = [...items];
    const claves = new Set(siguientes.map((item) => claveItem(item)).filter(Boolean));

    for (const parte of partes) {
      const limpio = normalizarItem(parte);
      if (!limpio) continue;
      const mensajeError = validarItem?.(limpio);
      if (mensajeError) {
        setErrorLocal(mensajeError);
        return;
      }
      const clave = claveItem(limpio);
      if (clave && !claves.has(clave)) {
        claves.add(clave);
        siguientes.push(limpio);
      }
    }

    alCambiar(siguientes.join(", "));
    setEntrada("");
    setErrorLocal("");
  };

  const iniciarEdicion = (indice, item) => {
    if (deshabilitado) return;
    setErrorLocal("");
    setEditandoIndice(indice);
    setValorEditando(prepararEdicion(item));
  };

  const cancelarEdicion = () => {
    setEditandoIndice(null);
    setValorEditando("");
    setErrorLocal("");
  };

  const confirmarEdicion = ({ mantenerSiInvalido = false } = {}) => {
    if (editandoIndice === null) return;
    const limpio = normalizarItem(valorEditando);
    if (!limpio) {
      cancelarEdicion();
      return;
    }

    const mensajeError = validarItem?.(limpio);
    if (mensajeError) {
      setErrorLocal(mensajeError);
      if (!mantenerSiInvalido) {
        setEditandoIndice(null);
        setValorEditando("");
      }
      return;
    }

    const claveEditada = claveItem(limpio);
    const siguientes = [];
    const claves = new Set();

    items.forEach((item, idx) => {
      const candidato = idx === editandoIndice ? limpio : item;
      const clave = claveItem(candidato);
      if (!clave || claves.has(clave)) return;
      claves.add(clave);
      siguientes.push(candidato);
    });

    if (claveEditada && !claves.has(claveEditada)) {
      siguientes.push(limpio);
    }

    alCambiar(siguientes.join(", "));
    setEditandoIndice(null);
    setValorEditando("");
    setErrorLocal("");
  };

  const quitarItem = (indice) => {
    if (editandoIndice === indice) {
      cancelarEdicion();
    } else if (editandoIndice !== null && editandoIndice > indice) {
      setEditandoIndice(editandoIndice - 1);
    }
    const siguientes = items.filter((_, i) => i !== indice);
    alCambiar(siguientes.join(", "));
    setErrorLocal("");
  };

  return (
    <div className="space-y-2">
      {items.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item, indice) =>
            editandoIndice === indice ? (
              <span
                key={`edit-${indice}`}
                onBlur={(evento) => {
                  if (!evento.currentTarget.contains(evento.relatedTarget)) {
                    confirmarEdicion({ mantenerSiInvalido: false });
                  }
                }}
                className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-emerald-primary bg-bg-cream px-2.5 py-1 text-xs font-medium text-bg-dark ring-2 ring-emerald-primary/20"
              >
                <input
                  ref={editInputRef}
                  type={type}
                  inputMode={inputMode}
                  pattern={pattern}
                  maxLength={maxLength}
                  value={valorEditando}
                  aria-label={`Editando ${etiquetaCampo} ${item}`}
                  disabled={deshabilitado}
                  onChange={(evento) => {
                    setErrorLocal("");
                    setValorEditando(limpiarEntrada(evento.target.value));
                  }}
                  onKeyDown={(evento) => {
                    if (evento.key === "Enter") {
                      evento.preventDefault();
                      confirmarEdicion({ mantenerSiInvalido: true });
                    } else if (evento.key === "Escape") {
                      evento.preventDefault();
                      evento.stopPropagation();
                      cancelarEdicion();
                    }
                  }}
                  className="w-36 min-w-0 max-w-full border-0 bg-transparent p-0 text-xs font-medium text-bg-dark outline-none"
                />
                <button
                  type="button"
                  disabled={deshabilitado}
                  onMouseDown={(evento) => evento.preventDefault()}
                  onClick={() => quitarItem(indice)}
                  aria-label={`Quitar ${etiquetaCampo} ${item}`}
                  title={`Eliminar ${etiquetaCampo}`}
                  className="chip-accion inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-red-600/20 bg-white p-0 text-red-600 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/30 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>
            ) : (
              <span
                key={`${item}-${indice}`}
                className="inline-flex items-center rounded-full border border-border-line bg-bg-cream px-2.5 py-0.5 text-xs font-medium text-bg-dark"
              >
                <button
                  type="button"
                  disabled={deshabilitado}
                  onClick={() => iniciarEdicion(indice, item)}
                  aria-label={`Editar ${etiquetaCampo} ${item}`}
                  title={`Haz clic para editar o eliminar ${etiquetaCampo}`}
                  className="chip-accion inline-flex items-center gap-1.5 border-0 bg-transparent p-0 text-left font-medium text-inherit hover:text-emerald-primary focus-visible:outline-none focus-visible:underline disabled:opacity-50"
                >
                  <span className="break-all">{item}</span>
                  <Pencil className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                </button>
              </span>
            ),
          )}
        </div>
      )}
      <div className="flex gap-2">
        <input
          id={id}
          type={type}
          inputMode={inputMode}
          pattern={pattern}
          maxLength={maxLength}
          value={entrada}
          placeholder={placeholder}
          onChange={(evento) => {
            setErrorLocal("");
            setEntrada(limpiarEntrada(evento.target.value));
          }}
          onKeyDown={(evento) => {
            if (evento.key === "Enter") {
              evento.preventDefault();
              agregarDesdeEntrada();
            }
          }}
          onBlur={agregarDesdeEntrada}
          disabled={deshabilitado}
          className={
            className ||
            "w-full min-w-0 rounded-xl border border-border-line bg-bg-cream px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-50"
          }
        />
        {entrada.trim() && (
          <button
            type="button"
            disabled={deshabilitado}
            onClick={agregarDesdeEntrada}
            className="shrink-0 rounded-xl bg-emerald-primary px-3 text-xs font-semibold text-white hover:bg-emerald-hover disabled:opacity-50"
          >
            Agregar
          </button>
        )}
      </div>
      {errorLocal && (
        <p role="alert" className="text-xs font-normal text-red-700">
          {errorLocal}
        </p>
      )}
    </div>
  );
}
