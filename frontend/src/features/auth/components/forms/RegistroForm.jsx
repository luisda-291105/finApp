import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { CLASE_ENTRADA } from "./authFormStyles";
import { AlertaGlobal } from "../../../../features/error";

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
        onChange={(evento) => alCambiarIdentificacion(evento.target.value)}
        placeholder="Identificación"
        minLength={6}
        maxLength={50}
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
          onChange={(evento) =>
            alCambiarTelefono(evento.target.value.replace(/\D/g, ""))
          }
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
        <p id="auth-contrasena-ayuda" className="mt-2 text-xs text-white/70">
          Mínimo 8 caracteres
        </p>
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
