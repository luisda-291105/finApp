/**
 * @uso        Mostrar el favicon de un sitio con respaldo y estado de carga
 * @funciones  Favicon({ url, dominio, tamano, alt, className })
 * @datos      Dominio o URL del sitio; URLs de Google Favicon y /favicon.ico
 * @eventos    Carga y error de la imagen
 * @estados    Intento (principal, respaldo o genérico), carga y caché compartida
 * @usadoPor   Card de credenciales y cualquier vista que muestre sitios por dominio
 */
import { useEffect, useMemo, useState } from "react";
import {
  claveCacheFavicon,
  guardarFaviconCache,
  normalizarDominio,
  normalizarTamanoFavicon,
  obtenerFaviconCache,
  urlFaviconGoogle,
  urlFaviconRespaldo,
} from "../../utils/favicon";

const INTENTO_PRINCIPAL = 0;
const INTENTO_RESPALDO = 1;
const INTENTO_GENERICO = 2;

function estadoInicial(clave) {
  const cache = obtenerFaviconCache(clave);
  if (!cache) return { intento: INTENTO_PRINCIPAL, cargando: Boolean(clave) };
  if (cache.fallo) return { intento: INTENTO_GENERICO, cargando: false };
  return { intento: cache.intento ?? INTENTO_PRINCIPAL, cargando: false };
}

function IconoGenerico({ tamano }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={tamano}
      height={tamano}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-2/3 w-2/3"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18" />
    </svg>
  );
}

export default function Favicon({
  url,
  dominio,
  tamano = 128,
  alt,
  className = "",
  ...props
}) {
  const dominioNormalizado = useMemo(
    () => normalizarDominio(dominio ?? url),
    [dominio, url],
  );
  const tamanoSeguro = useMemo(() => normalizarTamanoFavicon(tamano), [tamano]);
  const clave = useMemo(
    () => claveCacheFavicon(dominioNormalizado, tamanoSeguro),
    [dominioNormalizado, tamanoSeguro],
  );

  const [estado, setEstado] = useState(() => estadoInicial(clave));

  // Al cambiar de sitio o de tamaño se reinicia el intento con el resultado cacheado.
  useEffect(() => {
    setEstado(estadoInicial(clave));
  }, [clave]);

  const src =
    estado.intento === INTENTO_PRINCIPAL
      ? urlFaviconGoogle(dominioNormalizado, tamanoSeguro)
      : estado.intento === INTENTO_RESPALDO
        ? urlFaviconRespaldo(dominioNormalizado)
        : "";
  const etiqueta = alt || (dominioNormalizado ? `Favicon de ${dominioNormalizado}` : "Icono de sitio");
  const mostrarGenerico = !src || estado.cargando;

  const alCargar = () => {
    setEstado({ intento: estado.intento, cargando: false });
    guardarFaviconCache(clave, { intento: estado.intento, url: src });
  };

  const alFallar = () => {
    if (estado.intento === INTENTO_PRINCIPAL) {
      setEstado({ intento: INTENTO_RESPALDO, cargando: true });
      return;
    }
    setEstado({ intento: INTENTO_GENERICO, cargando: false });
    guardarFaviconCache(clave, { fallo: true });
  };

  const dimensiones = { width: tamanoSeguro, height: tamanoSeguro };

  return (
    <span
      className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-xl bg-emerald-primary/10 text-emerald-primary ${className}`.trim()}
      style={dimensiones}
      role={!src ? "img" : undefined}
      aria-label={!src ? etiqueta : undefined}
      {...props}
    >
      {mostrarGenerico && <IconoGenerico tamano={tamanoSeguro} />}
      {src && (
        <img
          key={src}
          src={src}
          alt={etiqueta}
          width={tamanoSeguro}
          height={tamanoSeguro}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={alCargar}
          onError={alFallar}
          className="col-start-1 row-start-1 h-full w-full object-contain transition-opacity duration-150"
          style={{ opacity: estado.cargando ? 0 : 1 }}
        />
      )}
    </span>
  );
}
