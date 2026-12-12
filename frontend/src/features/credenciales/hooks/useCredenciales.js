/**
 * @uso        Estado y acciones del listado personal de credenciales
 * @funciones  useCredenciales()
 * @datos      Consulta listado/búsqueda y sincroniza altas, cambios y eliminaciones
 * @eventos    Carga inicial y refresco tras operaciones
 * @estados    credenciales, cargando, error
 * @usadoPor   CredencialesPage
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  eliminarCredencial,
  guardarCredencial,
  listarCredenciales,
} from "../services/credencialesService";

function extraerLista(respuesta) {
  const datos = Array.isArray(respuesta)
    ? respuesta
    : respuesta?.data || respuesta?.content || respuesta?.datos || [];
  if (!Array.isArray(datos)) return [];
  return datos.map((credencial) => ({
    ...credencial,
    usuario: credencial?.usuario ?? credencial?.usuario_acceso ?? "",
    imagen: credencial?.imagen ?? credencial?.imagen_url ?? "",
    idCredencial: String(
      credencial?.idCredencial || credencial?.id_credencial || "",
    ).trim(),
  }));
}

export function useCredenciales() {
  const [credenciales, setCredenciales] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const solicitudRef = useRef(0);

  const cargar = useCallback(async (termino = "") => {
    const solicitud = ++solicitudRef.current;
    setCargando(true);
    setError("");
    try {
      const respuesta = await listarCredenciales(termino);
      if (solicitud === solicitudRef.current) {
        setCredenciales(extraerLista(respuesta));
      }
    } catch (fallo) {
      if (solicitud === solicitudRef.current) {
        setError(fallo?.message || "No se pudieron cargar tus credenciales.");
      }
    } finally {
      if (solicitud === solicitudRef.current) setCargando(false);
    }
  }, []);

  const consultarTodas = useCallback(async () => {
    const respuesta = await listarCredenciales();
    return extraerLista(respuesta);
  }, []);

  useEffect(() => {
    cargar();
    return () => {
      solicitudRef.current += 1;
    };
  }, [cargar]);

  const guardar = useCallback(async (datos, idCredencial, opciones = {}) => {
    await guardarCredencial(datos, idCredencial, opciones);
    await cargar();
  }, [cargar]);

  const borrar = useCallback(async (idCredencial) => {
    await eliminarCredencial(idCredencial);
    setCredenciales((actuales) =>
      actuales.filter((credencial) => credencial.idCredencial !== idCredencial),
    );
  }, []);

  return { credenciales, cargando, error, cargar, guardar, borrar, consultarTodas };
}
