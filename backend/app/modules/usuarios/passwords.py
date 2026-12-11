import base64
import binascii
import hashlib
import secrets

import bcrypt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError


def codificar_pbkdf2(contrasena: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", contrasena.encode("utf-8"), salt, 210_000)
    return (
        "pbkdf2$"
        + base64.b64encode(salt).decode("ascii")
        + "$"
        + base64.b64encode(digest).decode("ascii")
    )


def verificar(contrasena: str, almacenado: str) -> bool:
    if almacenado.startswith("pbkdf2$"):
        try:
            _, salt_texto, digest_texto = almacenado.split("$", 2)
            salt = base64.b64decode(salt_texto)
            digest = base64.b64decode(digest_texto)
            calculado = hashlib.pbkdf2_hmac(
                "sha256",
                contrasena.encode("utf-8"),
                salt,
                210_000,
            )
            return secrets.compare_digest(calculado, digest)
        except ValueError, binascii.Error:
            return False

    if almacenado.startswith("$2"):
        try:
            return bcrypt.checkpw(contrasena.encode("utf-8"), almacenado.encode("utf-8"))
        except ValueError:
            return False

    if almacenado.startswith("$argon2"):
        try:
            return PasswordHasher().verify(almacenado, contrasena)
        except VerifyMismatchError:
            return False

    return secrets.compare_digest(contrasena, almacenado)
