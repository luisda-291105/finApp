from pydantic import BaseModel, ConfigDict, Field


class EsquemaEstricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CredencialCrear(EsquemaEstricto):
    titulo: str | None = Field(default=None, max_length=255)
    nombre: str | None = Field(default=None, max_length=255)
    descripcion: str | None = Field(default=None, max_length=500)
    usuario: str | None = Field(default=None, max_length=255)
    contrasena: str | None = Field(default=None, max_length=128)
    recurso: str | None = Field(default=None, max_length=255)
    dominio: str | None = Field(default=None, max_length=255)
    ip: str | None = Field(default=None, max_length=45)
    imagen: str | None = Field(default=None, max_length=2_000_000)



class CredencialActualizar(CredencialCrear):
    pass


class EtiquetaBovedaCrear(EsquemaEstricto):
    nombre: str = Field(min_length=2, max_length=40)
    categoria: str = Field(min_length=1, max_length=30)


class EtiquetaBovedaActualizar(EsquemaEstricto):
    nombre: str | None = Field(default=None, min_length=2, max_length=40)
    categoria: str | None = Field(default=None, min_length=1, max_length=30)
