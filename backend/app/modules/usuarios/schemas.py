from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class EsquemaProhibido(BaseModel):
    model_config = ConfigDict(extra="forbid")


class LoginSchema(EsquemaProhibido):
    identificador: str = Field(min_length=1, max_length=254)
    contrasena: str = Field(min_length=1, max_length=128)


class RegistroSchema(EsquemaProhibido):
    identificacion: str = Field(min_length=6, max_length=50)
    nombre: str = Field(min_length=3, max_length=50)
    correo: EmailStr
    telefono: str
    contrasena: str = Field(min_length=8, max_length=128)

    @field_validator("identificacion")
    @classmethod
    def validar_identificacion(cls, valor: str) -> str:
        limpio = valor.replace(".", "").replace("-", "").replace(" ", "")
        if not limpio.isdigit() or not 6 <= len(limpio) <= 12:
            raise ValueError("identificacion invalida")
        return limpio

    @field_validator("nombre")
    @classmethod
    def normalizar_nombre(cls, valor: str) -> str:
        return " ".join(valor.strip().split())

    @field_validator("correo")
    @classmethod
    def normalizar_correo(cls, valor: EmailStr) -> str:
        limpio = str(valor).strip().lower()
        return limpio

    @field_validator("telefono")
    @classmethod
    def normalizar_telefono(cls, valor: str) -> str:
        limpio = valor.strip()
        if not limpio.startswith("+"):
            raise ValueError("telefono debe empezar con +")
        digitos = limpio[1:].replace(" ", "")
        if not 7 <= len(digitos) <= 15 or not digitos.isdigit():
            raise ValueError("telefono invalido")
        return "+" + digitos
