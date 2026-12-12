from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class EsquemaProhibido(BaseModel):
    model_config = ConfigDict(extra="forbid")


class LoginSchema(EsquemaProhibido):
    identificador: str = Field(
        min_length=1,
        max_length=254,
        description="Nombre de usuario, identificacion, correo o telefono.",
        examples=["ana@ejemplo.com"],
    )
    contrasena: str = Field(
        min_length=1,
        max_length=128,
        description="Contrasena de acceso.",
        examples=["ClaveSegura123"],
    )


class RegistroSchema(EsquemaProhibido):
    identificacion: str = Field(
        min_length=6,
        max_length=50,
        description="Numero de identificacion (6 a 12 digitos tras normalizar).",
        examples=["1020304050"],
    )
    nombre: str = Field(
        min_length=3,
        max_length=50,
        description="Nombre completo del usuario.",
        examples=["Ana Perez"],
    )
    correo: EmailStr = Field(
        description="Correo electronico valido.",
        examples=["ana@ejemplo.com"],
    )
    telefono: str = Field(
        description="Telefono internacional con prefijo '+' y 7 a 15 digitos.",
        examples=["+573001234567"],
    )
    contrasena: str = Field(
        min_length=8,
        max_length=128,
        description="Contrasena de al menos 8 caracteres.",
        examples=["ClaveSegura123"],
    )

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
