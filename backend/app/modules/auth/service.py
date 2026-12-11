from time import monotonic

revocados: set[str] = set()
intentos: dict[str, list[float]] = {}
bloqueos: dict[str, tuple[float, int]] = {}


def esta_bloqueado(clave: str) -> tuple[bool, int]:
    ahora = monotonic()
    bloqueo = bloqueos.get(clave)
    if bloqueo is None:
        return False, 0
    vence, nivel = bloqueo
    if ahora >= vence:
        del bloqueos[clave]
        return False, 0
    return True, max(1, int(vence - ahora))


def sumar_intento(clave: str) -> int:
    ahora = monotonic()
    recientes = [momento for momento in intentos.get(clave, []) if ahora - momento < 900]
    recientes.append(ahora)
    intentos[clave] = recientes
    if len(recientes) >= 5:
        nivel = bloqueos.get(clave, (0, 0))[1] + 1
        duracion = (900, 1800, 3600, 86400)[min(nivel - 1, 3)]
        bloqueos[clave] = (ahora + duracion, nivel)
        intentos[clave] = []
        return duracion
    return 0


def limpiar_intentos(clave: str) -> None:
    intentos.pop(clave, None)
    bloqueos.pop(clave, None)
