import { useState, useMemo } from "react";
import { Eye, EyeOff, Shield, ShieldAlert, ShieldCheck } from "lucide-react";
import { CLASE_ENTRADA } from "./authFormStyles";
import { AlertaGlobal } from "../../../../features/error";

/**
 * Calcula la fortaleza de la contraseña
 * @param {string} password
 * @returns {{ nivel: number, etiqueta: string, color: string, icono: React.ComponentType }}
 */
function calcularFortalezaContrasena(password) {
  if (!password) return { nivel: 0, etiqueta: "", color: "text-white/40", icono: Shield };

  let puntuacion = 0;
  // Longitud
  if (password.length >= 8) puntuacion += 1;
  if (password.length >= 12) puntuacion += 1;
  // Variedad de caracteres
  if (/[a-z]/.test(password)) puntuacion += 1;
  if (/[A-Z]/.test(password)) puntuacion += 1;
  if (/[0-9]/.test(password)) puntuacion += 1;
  if (/[^a-zA-Z0-9]/.test(password)) puntuacion += 1;

  if (puntuacion <= 2) return { nivel: 1, etiqueta: "Débil", color: "text-red-400", icono: ShieldAlert };
  if (puntuacion <= 4) return { nivel: 2, etiqueta: "Media", color: "text-yellow-400", icono: Shield };
  return { nivel: 3, etiqueta: "Fuerte", color: "text-emerald-400", icono: ShieldCheck };
}

export default function RegistroForm({
  identificacion,
  region,
  nombre,
  correo,
  telefono,
  contrasena,
  alCambiarIdentificacion,
  alCambiarRegion,
  alCambiarNombre,
  alCambiarCorreo,
  alCambiarTelefono,
  alCambiarContrasena,
  alEnviar,
  cargando,
  mensaje,
}) {
  const [mostrarContrasena, setMostrarContrasena] = useState(false);

  // Filtrar solo números para identificación y teléfono
  const manejarIdentificacion = (valor) => {
    const soloNumeros = valor.replace(/\D/g, "");
    alCambiarIdentificacion(soloNumeros);
  };

  const manejarTelefono = (valor) => {
    const soloNumeros = valor.replace(/\D/g, "");
    alCambiarTelefono(soloNumeros);
  };

  // Calcular fortaleza de contraseña
  const fortaleza = useMemo(() => calcularFortalezaContrasena(contrasena), [contrasena]);
  const cumpleMinimo = contrasena.length >= 8;

  return (
    <form onSubmit={alEnviar} className="space-y-5">
      <input
        id="auth-registro-identificacion"
        type="text"
        required
        inputMode="numeric"
        pattern="[0-9]{6,12}"
        autoComplete="username"
        aria-label="Identificación"
        value={identificacion}
        onChange={(evento) => manejarIdentificacion(evento.target.value)}
        placeholder="Identificación"
        minLength={6}
        maxLength={12}
        className={CLASE_ENTRADA}
      />
      <input
        id="auth-registro-nombre"
        type="text"
        required
        autoComplete="name"
        aria-label="Nombre completo"
        value={nombre}
        onChange={(evento) => alCambiarNombre(evento.target.value)}
        placeholder="Nombre completo"
        className={CLASE_ENTRADA}
      />
      <input
        id="auth-registro-correo"
        type="email"
        required
        autoComplete="email"
        aria-label="Correo electrónico"
        value={correo}
        onChange={(evento) => alCambiarCorreo(evento.target.value)}
        placeholder="Correo electrónico"
        className={CLASE_ENTRADA}
      />
      <div className="flex gap-2">
        <select
          id="auth-registro-region"
          aria-label="Región del teléfono"
          value={region}
          onChange={(evento) => alCambiarRegion(evento.target.value)}
          className={`${CLASE_ENTRADA} w-28`}
        >
          <option value="+57">+57 Colombia</option>
        </select>
        <input
          id="auth-registro-telefono"
          type="tel"
          required
          inputMode="numeric"
          pattern="[0-9]{7,15}"
          autoComplete="tel"
          aria-label="Teléfono"
          value={telefono}
          onChange={(evento) => manejarTelefono(evento.target.value)}
          placeholder="Número sin región"
          minLength={7}
          maxLength={15}
          className={CLASE_ENTRADA}
        />
      </div>
      <div>
        <div className="relative">
          <input
            id="auth-contrasena"
            type={mostrarContrasena ? "text" : "password"}
            required
            autoComplete="new-password"
            aria-label="Contraseña"
            aria-describedby="auth-contrasena-ayuda"
            value={contrasena}
            onChange={(evento) => alCambiarContrasena(evento.target.value)}
            placeholder="Ingresa tu contraseña"
            minLength={8}
            className={`${CLASE_ENTRADA} pr-11`}
          />
          <button
            type="button"
            onClick={() => setMostrarContrasena((visible) => !visible)}
            aria-label={
              mostrarContrasena ? "Ocultar contraseña" : "Mostrar contraseña"
            }
            aria-pressed={mostrarContrasena}
            className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-accent/60"
          >
            {mostrarContrasena ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Indicador de fortaleza de contraseña */}
        <div className="mt-2 space-y-1.5" aria-live="polite">
          {/* Barra de progreso visual */}
          <div className="flex gap-1 h-1.5" role="progressbar" aria-valuenow={fortaleza.nivel} aria-valuemin={0} aria-valuemax={3} aria-label={`Fortaleza de contraseña: ${fortaleza.etiqueta || "ninguna"}`}>
            {[1, 2, 3].map((nivel) => (
              <div
                key={nivel}
                className="flex-1 rounded-full transition-colors duration-300"
                style={{
                  backgroundColor:
                    nivel <= fortaleza.nivel
                      ? fortaleza.color.replace("text-", "")
                      : "rgba(255,255,255,0.15)",
                }}
              />
            ))}
          </div>

          {/* Texto indicador */}
          <p id="auth-contrasena-ayuda" className="flex items-center gap-1.5 text-xs transition-colors duration-300">
            <fortaleza.icono className={`h-3.5 w-3.5 ${fortaleza.color}`} aria-hidden="true" />
            <span className={fortaleza.color}>
              {cumpleMinimo
                ? fortaleza.etiqueta
                : `Mínimo 8 caracteres (${contrasena.length}/8)`}
            </span>
            {cumpleMinimo && (
              <span className="text-white/50">· Contraseña válida</span>
            )}
          </p>
        </div>
      </div>
      <AlertaGlobal
        tipo="error"
        mensaje={mensaje}
        idBase="RegistroForm-mensaje"
      />
      <button
        type="submit"
        disabled={cargando}
        className="mt-4 w-full rounded-xl bg-[#1a7a5e] py-3 font-medium text-white shadow-lg transition-all hover:bg-[#15634c] disabled:opacity-50"
      >
        {cargando ? "Procesando..." : "Crear cuenta"}
      </button>
    </form>
  );
}
