import csv
import io
import re
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.modules.contactos.repository import obtener
from app.shared.telefonos import lista_telefonos, serializar_telefonos


def _claves_telefono(valor: str | list[str] | None) -> set[str]:
    return {
        "".join(caracter for caracter in telefono if caracter.isdigit())
        for telefono in lista_telefonos(valor)
    }


def _claves_correo(valor: str | list[str] | None) -> set[str]:
    partes = [str(item) for item in valor] if isinstance(valor, list) else re.split(r"[,;\n]+", str(valor or ""))
    return {parte.strip().lower() for parte in partes if parte and parte.strip()}


def coincidencias(usuario_id: str, db: Connection, datos: dict[str, Any]) -> list[dict[str, Any]]:
    nombre = (datos.get("nombre") or "").strip().lower()
    telefonos = lista_telefonos(datos.get("telefono"))
    correos = sorted(_claves_correo(datos.get("correo")))
    params: dict[str, Any] = {"usuario_id": usuario_id}
    condiciones_telefono = " OR ".join(
        f"JSON_CONTAINS(telefono, JSON_QUOTE(:telefono_{i}), '$')" for i in range(len(telefonos))
    ) or "1 = 0"
    params.update({f"telefono_{i}": numero for i, numero in enumerate(telefonos)})
    condiciones_correo = " OR ".join(
        f"FIND_IN_SET(:correo_{i}, REPLACE(REPLACE(LOWER(COALESCE(correo, '')), ' ', ''), ';', ',')) > 0"
        for i in range(len(correos))
    ) or "1 = 0"
    params.update({f"correo_{i}": correo for i, correo in enumerate(correos)})
    if nombre:
        params["nombre"] = nombre
    if not (telefonos or correos or nombre):
        return []
    filas = (
        db.execute(
            text(
                "SELECT * FROM contacto WHERE id_usuario = :usuario_id "
                f"AND (:usar_telefono = 0 OR ({condiciones_telefono})) "
                f"AND (:usar_correo = 0 OR ({condiciones_correo})) "
                "AND (:usar_nombre = 0 OR LOWER(nombre) = :nombre) "
                "ORDER BY nombre, id_contacto"
            ),
            {
                **params,
                "usar_telefono": int(bool(telefonos)),
                "usar_correo": int(bool(correos)),
                "usar_nombre": int(bool(nombre)),
                "nombre": nombre or "",
            },
        )
        .mappings()
        .all()
    )
    return [dict(row) for row in filas]


def clasificar(usuario_id: str, db: Connection, datos: dict[str, Any]) -> dict[str, Any]:
    filas = coincidencias(usuario_id, db, datos)
    if len(filas) >= 2:
        return {"accion": "ambiguo", "ids": [row["id_contacto"] for row in filas]}
    if not filas:
        return {"accion": "crear"}
    fila = filas[0]
    mismo_nombre = (fila.get("nombre") or "").strip().lower() == (
        datos.get("nombre") or ""
    ).strip().lower()
    mismo_telefono = bool(_claves_telefono(datos.get("telefono")) & _claves_telefono(fila.get("telefono")))
    mismo_correo = bool(_claves_correo(datos.get("correo")) & _claves_correo(fila.get("correo")))
    if mismo_telefono and mismo_nombre:
        return {"accion": "fusionar", "confianza": "alta", "id": fila["id_contacto"]}
    if mismo_telefono or mismo_correo:
        return {"accion": "fusionar", "confianza": "revisar", "id": fila["id_contacto"]}
    return {"accion": "sugerir", "confianza": "baja", "id": fila["id_contacto"]}


def fusionar(
    usuario_id: str, db: Connection, id_destino: str, datos: dict[str, Any]
) -> dict[str, Any]:
    existente = obtener(usuario_id, db, id_destino)
    if existente is None:
        raise LookupError
    existentes_telefono = lista_telefonos(existente.get("telefono"))
    entrantes_telefono = lista_telefonos(datos.get("telefono"))
    telefonos_combinados = list(dict.fromkeys([*existentes_telefono, *entrantes_telefono]))
    cambios: dict[str, Any] = {}
    conflictos: list[str] = []
    if telefonos_combinados != existentes_telefono:
        cambios["telefono"] = ", ".join(telefonos_combinados)
    for campo in ("nombre", "correo", "nota", "cargo", "empresa"):
        nuevo = datos.get(campo)
        actual = existente.get(campo)
        if nuevo and not actual:
            cambios[campo] = nuevo
        elif nuevo and actual and str(nuevo).strip() != str(actual).strip():
            conflictos.append(campo)
    if cambios:
        db.execute(
            text(
                "UPDATE contacto SET "
                "nombre = COALESCE(:nombre, nombre), "
                "telefono = COALESCE(:telefono, telefono), "
                "correo = COALESCE(:correo, correo), "
                "nota = COALESCE(:nota, nota), "
                "cargo = COALESCE(:cargo, cargo), "
                "empresa = COALESCE(:empresa, empresa), "
                "fecha_actualizacion = CURRENT_TIMESTAMP "
                "WHERE id_contacto = :id_contacto AND id_usuario = :usuario_id"
            ),
            {
                "nombre": cambios.get("nombre"),
                "telefono": serializar_telefonos(cambios.get("telefono")),
                "correo": cambios.get("correo"),
                "nota": cambios.get("nota"),
                "cargo": cambios.get("cargo"),
                "empresa": cambios.get("empresa"),
                "id_contacto": id_destino,
                "usuario_id": usuario_id,
            },
        )
    actualizado = obtener(usuario_id, db, id_destino)
    return {"fusionado": True, "id": id_destino, "conflictos": conflictos, "datos": actualizado}


def importar_previsualizar(contenido: bytes, nombre_archivo: str) -> list[dict[str, Any]]:
    if len(contenido) > 2 * 1024 * 1024:
        raise ValueError("Archivo supera 2 MB.")
    extension = nombre_archivo.lower().rsplit(".", 1)[-1] if "." in nombre_archivo else ""
    if extension not in ("csv", "xlsx"):
        raise ValueError("Solo se permiten archivos CSV o XLSX.")
    if extension == "xlsx":
        try:
            import openpyxl

            libro = openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
            if len(libro.sheetnames) > 10:
                raise ValueError("Demasiadas hojas.")
            hoja = libro.active
            if hoja is None:
                return []
            filas = list(hoja.iter_rows(values_only=True, max_row=1001))
        except Exception as error:
            raise ValueError("XLSX invalido.") from error
        if len(filas) > 1001:
            raise ValueError("Maximo 1000 filas.")
        headers_lista: list[str] = [
            str(v).strip().lower() if v is not None else "" for v in filas[0]
        ]
    else:
        try:
            texto = contenido.decode("utf-8-sig")
        except UnicodeDecodeError:
            texto = contenido.decode("latin-1")
        lector = csv.DictReader(
            io.StringIO(texto),
            delimiter=";" if contenido.count(b";") > contenido.count(b",") else ",",
        )
        headers_lista = list(lector.fieldnames or [])
        filas = [tuple(row.get(h) for h in headers_lista) for row in lector]
    headers = headers_lista
    resultado: list[dict[str, Any]] = []
    for fila in filas[1:] if extension == "xlsx" else filas:
        if not any(str(v).strip() for v in fila if v is not None):
            continue
        datos = {h: (fila[i] if i < len(fila) else None) for i, h in enumerate(headers)}
        resultado.append({"datos": datos, "accion": "crear", "faltante": "nombre o telefono"})
        if len(resultado) >= 1000:
            break
        permitidas = {"nombre", "telefono", "correo", "notas", "cargo", "empresa"}
        ignoradas = [h for h in headers if h and h not in permitidas]
    return [{"columnas_ignoradas": ignoradas, "filas": resultado}]
