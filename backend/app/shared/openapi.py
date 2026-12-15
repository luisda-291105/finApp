from typing import Any

from fastapi.security import APIKeyCookie
from pydantic import BaseModel, Field

cookie_scheme = APIKeyCookie(
    name="FINAPP_AUTH",
    auto_error=False,
    description=(
        "Cookie de sesion JWT HttpOnly emitida al iniciar sesion (`POST /usuario/login`) "
        "o al registrarse (`POST /usuario`)."
    ),
)

DESCRIPCION_API = """
API REST de **finApp** construida con FastAPI.

### Autenticación en Swagger UI
La sesión usa la cookie HttpOnly **`FINAPP_AUTH`** con un token JWT HS256:
1. Ejecuta **`POST /usuario/login`** (o **`POST /usuario`**) desde *Try it out*.
2. El navegador guardará la cookie `FINAPP_AUTH` para `127.0.0.1:8085` y la enviará
   automáticamente en los endpoints protegidos.
3. Para cerrar la sesión ejecuta **`POST /usuario/logout`**.

### Formato de respuestas
- Respuestas exitosas: `{"tipo": "ok", "mensaje": "...", "datos": ...}`
- Respuestas de error: `{"tipo": "error", "mensaje": "...", "datos": {"code": "..."}}`
""".strip()

TAGS_OPENAPI: list[dict[str, Any]] = [
    {
        "name": "salud",
        "description": "Verificación de disponibilidad del servicio.",
    },
    {
        "name": "autenticacion",
        "description": "Registro, inicio de sesión, consulta/renovación y cierre de sesión.",
    },
    {
        "name": "contactos",
        "description": "CRUD, búsqueda, fusión, relaciones, foto e importación de contactos.",
    },
    {
        "name": "credenciales",
        "description": (
            "Bóveda de credenciales cifradas, historial, duplicados e importación."
        ),
    },
    {
        "name": "movimientos",
        "description": "Registro manual, consulta, actualización y anulación de movimientos contables.",
    },
    {
        "name": "catalogos",
        "description": "Valores de catálogo reutilizables, como los medios de pago.",
    },
]

SWAGGER_UI_PARAMETERS: dict[str, Any] = {
    "persistAuthorization": True,
    "displayRequestDuration": True,
    "docExpansion": "list",
    "filter": True,
}


class HealthRespuesta(BaseModel):
    status: str = Field(examples=["ok"])


class MensajeRespuesta(BaseModel):
    tipo: str = Field(examples=["ok"])
    mensaje: str = Field(examples=["Operacion exitosa."])
    datos: dict[str, Any] = Field(default_factory=dict)


class ErrorRespuesta(BaseModel):
    tipo: str = Field(examples=["error"])
    mensaje: str = Field(examples=["Datos invalidos."])
    datos: dict[str, Any] = Field(default_factory=dict)


class HayRegistradosDatos(BaseModel):
    hayUsuarios: bool = Field(examples=[True])


class HayRegistradosRespuesta(BaseModel):
    tipo: str = Field(examples=["ok"])
    mensaje: str = Field(examples=["Estado de registros"])
    datos: HayRegistradosDatos


class UsuarioPublico(BaseModel):
    idUsuario: str = Field(examples=["550e8400-e29b-41d4-a716-446655440000"])
    identificacion: str = Field(examples=["1020304050"])
    nombre: str = Field(examples=["Ana Perez"])
    correo: str = Field(examples=["ana@ejemplo.com"])
    telefono: str = Field(examples=["+573001234567"])


class UsuarioRespuesta(BaseModel):
    tipo: str = Field(examples=["ok"])
    mensaje: str = Field(examples=["Inicio de sesion exitoso."])
    datos: UsuarioPublico


class ResumenConteo(BaseModel):
    total: int = Field(examples=[12])
    faltantes: int = Field(examples=[3])
    completos: int = Field(examples=[9])


class ResumenRespuesta(BaseModel):
    tipo: str = Field(examples=["ok"])
    datos: ResumenConteo
