def escapar_contains(valor: str) -> str:
    limpio = valor.strip()
    if not 2 <= len(limpio) <= 100:
        raise ValueError("El termino debe tener entre 2 y 100 caracteres.")
    return limpio.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def limitar_resultados(limit: int) -> int:
    if limit < 1:
        return 50
    return min(limit, 200)


def contiene_sql(columna: str, parametro: str) -> str:
    permitidas = {
        "nombre",
        "telefono",
        "telefono_norm",
        "correo",
        "nota",
        "cargo",
        "empresa",
        "titulo",
        "usuario_acceso",
        "recurso",
        "nombre_servicio",
        "dominio",
        "ip",
    }
    if columna not in permitidas:
        raise ValueError("Columna de busqueda no permitida")
    return f"{columna} LIKE :{parametro} ESCAPE '\\\\'"
