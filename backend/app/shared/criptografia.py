import base64
import hashlib
import secrets

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.shared.config import get_settings


def clave_aes() -> bytes:
    settings = get_settings()
    if settings.boveda_encryption_key:
        raw = base64.b64decode(settings.boveda_encryption_key, validate=True)
    elif settings.finapp_jwt_secret:
        raw = base64.b64decode(settings.finapp_jwt_secret, validate=True)
    else:
        raise RuntimeError("No hay clave de cifrado configurada.")
    if len(raw) not in (16, 24, 32):
        raw = hashlib.sha256(raw).digest()
    return raw


def cifrar(texto: str) -> str:
    nonce = secrets.token_bytes(12)
    cifrado = AESGCM(clave_aes()).encrypt(nonce, texto.encode("utf-8"), None)
    payload = nonce + cifrado
    return "gcm$" + base64.b64encode(payload).decode("ascii")


def descifrar(valor: str) -> str:
    if not valor.startswith("gcm$"):
        raise ValueError("Formato de secreto no soportado.")
    payload = base64.b64decode(valor[4:], validate=True)
    nonce, cifrado = payload[:12], payload[12:]
    texto = AESGCM(clave_aes()).decrypt(nonce, cifrado, None)
    return texto.decode("utf-8")
