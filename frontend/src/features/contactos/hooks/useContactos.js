/**
 * @uso        Estado y acciones para consultar y mantener contactos
 * @funciones  useContactos()
 * @datos      Carga contactos del usuario y aplica actualizaciones/eliminaciones
 * @eventos    Carga al cambiar usuario y acciones CRUD del detalle
 * @estados    contactos, cargando, error
 * @usadoPor   ContactosPage
 */
import { useCallback, useEffect, useState } from "react";
import { useUsuarioActivo } from "../../../context/UsuarioActivoContext";
import {
  actualizarContacto,
  eliminarContacto,
  obtenerContactosPorUsuario,
} from "../services/contactosService";

export function extraerListaContactos(respuesta) {
  const datos = Array.isArray(respuesta)
    ? respuesta
    : respuesta?.datos || respuesta?.data || respuesta?.content || [];
  if (!Array.isArray(datos)) return [];
  return datos.map((contacto) => ({
    ...contacto,
    idContacto: String(
      contacto?.idContacto || contacto?.id_contacto || "",
    ).trim(),
    notas: contacto?.notas ?? contacto?.nota ?? "",
  }));
}

/** Encapsula la carga y la sincronización de contactos en el feature. */
export function useContactos() {
  const { usuario } = useUsuarioActivo();
  const [contactos, setContactos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const cargarContactos = useCallback(async () => {
    if (!usuario?.idUsuario) {
      setContactos([]);
      setCargando(false);
      return;
    }
    try {
      setCargando(true);
      setError("");
      setContactos(
        extraerListaContactos(await obtenerContactosPorUsuario(usuario.idUsuario)),
      );
    } catch (fallo) {
      setContactos([]);
      setError(fallo?.message || "No se pudieron cargar tus contactos.");
    } finally {
      setCargando(false);
    }
  }, [usuario?.idUsuario]);
  useEffect(() => {
    cargarContactos();
  }, [cargarContactos]);
  const guardarContacto = useCallback(async (idContacto, cambios) => {
    const respuesta = await actualizarContacto(idContacto, cambios);
    const actualizado = respuesta?.datos || respuesta?.data || null;
    const normalizado = actualizado
      ? {
          ...cambios,
          ...actualizado,
          idContacto: String(
            actualizado.idContacto || actualizado.id_contacto || idContacto,
          ).trim(),
          notas: actualizado.notas ?? actualizado.nota ?? cambios.notas ?? "",
        }
      : cambios;
    setContactos((actuales) =>
      actuales.map((contacto) =>
        contacto.idContacto === idContacto
          ? { ...contacto, ...normalizado }
          : contacto,
      ),
    );
    return normalizado;
  }, []);
  const borrarContacto = useCallback(async (idContacto) => {
    await eliminarContacto(idContacto);
    setContactos((actuales) =>
      actuales.filter((contacto) => contacto.idContacto !== idContacto),
    );
  }, []);
  return {
    usuario,
    contactos,
    cargando,
    error,
    cargarContactos,
    guardarContacto,
    borrarContacto,
  };
}
