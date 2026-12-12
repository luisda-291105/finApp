"""Inicia la API finApp en el host y puerto configurados (127.0.0.1:8085 por defecto)."""

import argparse
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.shared.config import iniciar_servidor  # noqa: E402


def main() -> None:
    """Parsea opciones de arranque e inicia el servidor Uvicorn."""
    parser = argparse.ArgumentParser(description="Inicia el servidor backend de finApp.")
    parser.add_argument(
        "--host",
        default=None,
        help="Host de escucha (por defecto, HOST o 127.0.0.1).",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=None,
        help="Puerto de escucha (por defecto, PORT o 8085).",
    )
    parser.add_argument(
        "--no-reload",
        action="store_true",
        help="Desactiva la recarga automatica.",
    )
    args = parser.parse_args()
    iniciar_servidor(host=args.host, port=args.port, reload=not args.no_reload)


if __name__ == "__main__":
    main()
