/**
 * @uso        Modal de autenticación con tabs Iniciar Sesión / Registrarse y backdrop blur; cumple
 *             las CUATRO formas de cierre (spec 010): «X» superior, Esc, toque/clic fuera y
 *             deslizar hacia abajo (solo móvil)
 * @funciones  AuthModal({ abierto, modoInicial, alCerrar, mensajeExterno })
 * @datos      Lee endpoints mediante getEndpoint() de src/config/api.config.js
 * @eventos    onSubmit en formulario, click en tabs, click en la «X», Esc (useCierreConEsc),
 *             clic fuera (overlay con guarda de destino) y gesto (useDeslizarParaCerrar) → alCerrar;
 *             al abrir se captura el elemento activo y al cerrar se devuelve el foco con la pieza
 *             común (useRetornoDeFoco: captura + devolución)
 * @estados    modo ('login' | 'registro'), formulario (objeto), cargando (boolean), mensaje (string)
 *             y tipoMensaje ('error' | 'advertencia'); la ausencia de cuenta es una validación de
 *             existencia, no un error de acceso. La captura y devolución del foco viven en useRetornoDeFoco.
 * @usadoPor   PaginaInicio y LoginPage
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import FocusTrap from "focus-trap-react";
import { useCierreConEsc } from "../../../../hooks/useCierreConEsc";
import { useDeslizarParaCerrar } from "../../../../hooks/useDeslizarParaCerrar";
import { useRetornoDeFoco } from "../../../../hooks/useRetornoDeFoco";
import { crearUsuario, iniciarSesion } from "../../services/usuarioServicio";
import { consumirMensajeSesion } from "../../../../services/httpServicio";
import { useUsuarioActivo } from "../../../../context/UsuarioActivoContext";
import LoginForm from "../forms/LoginForm";
import RegistroForm from "../forms/RegistroForm";
import { AlertaGlobal } from "../../../../features/error";

/**
 * Opciones REALES de `focus-trap` (spec 010 §2.2). `allowOutsideClick: true` hace efectivo el
 * clic exterior (la trampa no cancela ni consume el evento) SIN desactivarse; `escapeDeactivates:
 * false` deja Esc al único manejador común (`useCierreConEsc`); el foco inicial va al contenedor
 * del diálogo y el retorno de foco es manual (`returnFocusOnDeactivate: false`).
 * Solo se pasan opciones existentes de la API: no se desactiva la trampa con el clic exterior.
 */
function crearOpcionesTrampa(refPanel) {
  return {
    allowOutsideClick: true,
    escapeDeactivates: false,
    initialFocus: () => refPanel.current,
    returnFocusOnDeactivate: false,
  };
}

/**
 * AuthModal
 * Despliega formulario modal para inicio de sesión o creación de cuenta nueva.
 * - Cuatro formas de cierre: «X» superior, Esc (mecanismo único por capa), toque/clic fuera
 *   (overlay con guarda de destino) y deslizar hacia abajo solo en móvil.
 * - Una sola trampa de foco (la del panel) y **un solo** control visible de cierre; el foco
 *   inicial va al contenedor del diálogo (`tabIndex={-1}`, fuera del ciclo de Tab).
 * - Cerrar NO borra los campos del formulario (RF-11/AC-22): el componente permanece montado y
 *   solo reinicia el tab activo y el mensaje.
 * @param {Object} props
 * @param {boolean} props.abierto - Control de visibilidad
 * @param {'login' | 'registro'} props.modoInicial - Tab activo al abrir
 * @param {() => void} props.alCerrar - Callback de cierre
 * @param {string} [props.mensajeExterno] - Mensaje externo opcional (p.ej. error de sesión)
 */
export default function AuthModal({
  abierto,
  modoInicial = "login",
  alCerrar,
  mensajeExterno = "",
}) {
  const panelRef = useRef(null);
  const punteroFondoRef = useRef({ inicioEnFondo: false, finEnFondo: false });
  // Obtener navigate de React Router si está disponible; de lo contrario usar función no‑op para evitar errores en entornos de pruebas sin router.
  let navigate;
  try {
    navigate = useNavigate();
  } catch {
    navigate = () => {};
  }
  const { guardarUsuario } = useUsuarioActivo();
  const [modo, setModo] = useState(modoInicial);
  const [idUsuario, setIdUsuario] = useState("");
  const [identificacion, setIdentificacion] = useState("");
  const [region, setRegion] = useState("+57");
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("error");

  // El aviso de "usuario no registrado" es temporal y solo tiene sentido en el login:
  // se oculta automáticamente y desaparece al cambiar de pestaña.
  useEffect(() => {
    if (!mensaje || tipoMensaje !== "advertencia") return undefined;
    const temporizador = setTimeout(() => setMensaje(""), 4000);
    return () => clearTimeout(temporizador);
  }, [mensaje, tipoMensaje]);

  // Esc: mecanismo único compartido; la capa de este panel es 50 (plan §2.3-M1)
  useCierreConEsc({ activo: abierto, zIndex: 50, alCerrar });

  // Gesto de deslizar hacia abajo (solo móvil, con punteros nativos)
  useDeslizarParaCerrar({ activo: abierto, refPanel: panelRef, alCerrar });

  // Captura al abrir y devolución del foco al cerrar con la pieza compartida (RF-10, spec 011).
  useRetornoDeFoco({ activo: abierto });

  useEffect(() => {
    setModo(modoInicial);
    // Si la sesión expiró por inactividad, mostramos el aviso al reabrir el acceso.
    setMensaje(abierto ? consumirMensajeSesion() : "");
    setTipoMensaje("error");
  }, [modoInicial, abierto]);

  if (!abierto) return null;

  const manejarClicExterior = (evento) => {
    // Evita cerrar si una selección empezó dentro de un campo y terminó sobre el fondo.
    const { inicioEnFondo, finEnFondo } = punteroFondoRef.current;
    punteroFondoRef.current = { inicioEnFondo: false, finEnFondo: false };
    if (inicioEnFondo && finEnFondo && evento.target === evento.currentTarget) {
      alCerrar();
    }
  };

  const registrarInicioPuntero = (evento) => {
    punteroFondoRef.current = {
      inicioEnFondo: evento.target === evento.currentTarget,
      finEnFondo: false,
    };
  };

  const registrarFinPuntero = (evento) => {
    punteroFondoRef.current.finEnFondo = evento.target === evento.currentTarget;
  };

  const manejarEnvio = async (e) => {
    e.preventDefault();
    setCargando(true);
    setMensaje("");
    setTipoMensaje("error");

    try {
      if (modo === "login") {
        const identificadorLimpio = idUsuario.trim();

        if (!identificadorLimpio) {
          setMensaje("Ingresa tu nombre, identificación, correo o teléfono.");
          setCargando(false);
          return;
        }

        if (contrasena.length < 1) {
          setMensaje("Ingresa tu contraseña.");
          setCargando(false);
          return;
        }

        try {
          const respuestaLogin = await iniciarSesion({
            identificador: identificadorLimpio,
            contrasena,
          });
          const usuario = respuestaLogin?.datos || respuestaLogin;
          if (usuario?.idUsuario) {
            guardarUsuario(usuario);
            setMensaje("¡Inicio de sesión exitoso!");
            setCargando(false);
            alCerrar();
            navigate("/dashboard");
            return;
          }
        } catch (error) {
          const texto = error?.message || "No fue posible iniciar sesión.";
          // La ausencia de cuenta es una validación de existencia, no un error de acceso.
          const esValidacionExistencia =
            texto.includes("Aún no hay cuentas registradas") ||
            texto.includes("No se encontró una cuenta");
          setTipoMensaje(esValidacionExistencia ? "advertencia" : "error");
          setMensaje(
            esValidacionExistencia
              ? "Usuario no registrado. Crea una cuenta para comenzar."
              : texto,
          );
          setCargando(false);
          return;
        }

        setTipoMensaje("advertencia");
        setMensaje("Usuario no registrado. Crea una cuenta para comenzar.");
        setCargando(false);
        return;
      }

      const nombreLimpio = nombre.trim();
      const correoLimpio = correo.trim().toLocaleLowerCase("es");
      const telefonoLimpio = telefono.trim();

      if (!nombreLimpio) {
        setMensaje("Ingresa tu nombre.");
        setCargando(false);
        return;
      }
      const identificacionLimpia = identificacion
        .trim()
        .replace(/[.\-\s]/g, "");
      if (
        identificacionLimpia &&
        (!/^\d{6,12}$/.test(identificacionLimpia))
      ) {
        setMensaje("La identificación debe tener entre 6 y 12 dígitos.");
        setCargando(false);
        return;
      }
      if (!identificacionLimpia) {
        setMensaje("Ingresa tu identificación.");
        setCargando(false);
        return;
      }
      if (!correoLimpio) {
        setMensaje("Ingresa tu correo electrónico.");
        setCargando(false);
        return;
      }
      if (!telefonoLimpio) {
        setMensaje("Ingresa tu teléfono.");
        setCargando(false);
        return;
      }
      if (correoLimpio && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) {
        setMensaje("Ingresa un correo electrónico válido.");
        setCargando(false);
        return;
      }
      if (
        !/^[0-9]{7,15}$/.test(telefonoLimpio)
      ) {
        setMensaje("El teléfono debe tener entre 7 y 15 dígitos.");
        setCargando(false);
        return;
      }
      if (contrasena.length < 8) {
        setMensaje("La contraseña debe tener al menos 8 caracteres.");
        setCargando(false);
        return;
      }

      await crearUsuario({
        identificacion: identificacionLimpia,
        nombre: nombreLimpio,
        correo: correoLimpio,
        telefono: `${region}${telefonoLimpio}`,
        contrasena,
      });

      const respuestaLogin = await iniciarSesion({
        identificador: nombreLimpio,
        contrasena,
      });
      const usuarioAutenticado = respuestaLogin?.datos || respuestaLogin;

      if (usuarioAutenticado?.idUsuario) {
        guardarUsuario(usuarioAutenticado);
      }

      setMensaje("¡Usuario creado correctamente!");
      setCargando(false);
      alCerrar();
      navigate("/dashboard");
    } catch (error) {
      setMensaje(
        error?.message || "Error al crear la cuenta. Intenta de nuevo.",
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <div
      className="modal-overlay-dashboard z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onPointerDown={registrarInicioPuntero}
      onPointerUp={registrarFinPuntero}
      onPointerCancel={() => {
        punteroFondoRef.current = { inicioEnFondo: false, finEnFondo: false };
      }}
      onClick={manejarClicExterior}
    >
      <FocusTrap focusTrapOptions={crearOpcionesTrampa(panelRef)}>
        {/* Tarjeta Modal Fluid Glass */}
        <div
          ref={panelRef}
          className="relative w-full max-w-md md:max-w-3xl max-h-[85dvh] overflow-hidden outline-none bg-[#0f1117]/95 border border-white/15 rounded-3xl shadow-2xl text-white backdrop-blur-xl"
          role="dialog"
          aria-modal="true"
          aria-label="Ventana de acceso"
          tabIndex={-1}
        >
          {/* Botón Cerrar */}
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar ventana de acceso"
            className="absolute top-4 right-4 z-10 text-white/70 hover:text-white p-1.5 rounded-lg transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-mint-accent"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>

          <div className="grid max-h-[85vh] md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <aside className="hidden md:flex flex-col items-center justify-center gap-4 border-r border-white/10 bg-gradient-to-br from-[#1a7a5e]/30 via-[#0f1117]/40 to-[#0f1117]/80 p-8 text-center">
              <img
                src="/logo-oscuro.webp"
                alt="FinApp"
                className="h-20 w-20 rounded-2xl object-contain shadow-lg"
              />
              <p className="font-display text-3xl font-medium">
                <span className="text-[#1a7a5e]">Fin</span>App
              </p>
              <p className="max-w-xs text-sm text-white/70">
                Organiza tus finanzas personales con claridad y control.
              </p>
            </aside>

            <div className="max-h-[85vh] overflow-y-auto p-7 md:p-8">
              <div className="mb-5 flex items-center gap-3 md:hidden">
                <img
                  src="/logo-oscuro.webp"
                  alt="FinApp"
                  className="h-10 w-10 shrink-0 rounded-xl object-contain"
                />
                <p className="font-display text-xl font-medium">
                  <span className="text-[#1a7a5e]">Fin</span>App
                </p>
              </div>
              {/* Tabs de cambio */}
              <div className="flex border-b border-white/10 mb-6 pb-2 gap-6 pr-10">
                <button
                  type="button"
                  onClick={() => {
                    setModo("login");
                    setMensaje("");
                    setTipoMensaje("error");
                  }}
                  className={`text-base font-semibold pb-2 border-b-2 transition-all cursor-pointer ${
                    modo === "login"
                      ? "border-[#1a7a5e] text-white"
                      : "border-transparent text-white/70 hover:text-white/80"
                  }`}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModo("registro");
                    setMensaje("");
                    setTipoMensaje("error");
                  }}
                  className={`text-base font-semibold pb-2 border-b-2 transition-all cursor-pointer ${
                    modo === "registro"
                      ? "border-[#1a7a5e] text-white"
                      : "border-transparent text-white/70 hover:text-white/80"
                  }`}
                >
                  Registrarse
                </button>
              </div>

              {modo === "login" ? (
                <LoginForm
                  idUsuario={idUsuario}
                  contrasena={contrasena}
                  alCambiarIdUsuario={setIdUsuario}
                  alCambiarContrasena={setContrasena}
                  alEnviar={manejarEnvio}
                  cargando={cargando}
                  mensaje={mensaje}
                  tipoMensaje={tipoMensaje}
                />
              ) : (
                <RegistroForm
                  identificacion={identificacion}
                  region={region}
                  nombre={nombre}
                  correo={correo}
                  telefono={telefono}
                  contrasena={contrasena}
                  alCambiarIdentificacion={setIdentificacion}
                  alCambiarRegion={setRegion}
                  alCambiarNombre={setNombre}
                  alCambiarCorreo={setCorreo}
                  alCambiarTelefono={setTelefono}
                  alCambiarContrasena={setContrasena}
                  alEnviar={manejarEnvio}
                  cargando={cargando}
                  mensaje={mensaje}
                />
              )}

              <AlertaGlobal
                tipo="error"
                mensaje={mensajeExterno}
                idBase="auth-modal-mensaje-externo"
              />
            </div>
          </div>
        </div>
      </FocusTrap>
    </div>
  );
}
