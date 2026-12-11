from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class EsquemaEstricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CredencialCrear(EsquemaEstricto):
    titulo: str | None = Field(default=None, max_length=255)
    nombre: str | None = Field(default=None, max_length=255)
    usuario: str | None = Field(default=None, max_length=255)
    contrasena: str | None = Field(default=None, max_length=128)
    recurso: str | None = Field(default=None, max_length=255)
    dominio: str | None = Field(default=None, max_length=255)
    ip: str | None = Field(default=None, max_length=45)
    imagen: str | None = Field(default=None, max_length=2_000_000)

    @model_validator(mode="after")
    def no_vacio(self) -> CredencialCrear:
        if not any((self.titulo, self.usuario, self.contrasena)):
            raise ValueError("Se requiere titulo, usuario o contraseña.")
        return self

    @field_validator("contrasena")
    @classmethod
    def validar_contrasena(cls, valor: str | None) -> str | None:
        if valor is not None and not valor.strip():
            raise ValueError("La contrasena no puede estar vacia.")
        return valor


class CredencialActualizar(CredencialCrear):
    pass


class EtiquetaBovedaCrear(EsquemaEstricto):
    nombre: str = Field(min_length=2, max_length=40)
    categoria: str = Field(min_length=1, max_length=30)


class EtiquetaBovedaActualizar(EsquemaEstricto):
    nombre: str | None = Field(default=None, min_length=2, max_length=40)
    categoria: str | None = Field(default=None, min_length=1, max_length=30)
