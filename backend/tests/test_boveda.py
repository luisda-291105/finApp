from app.modules.boveda.schemas import CredencialCrear


def test_boveda_sin_datos_es_valida() -> None:
    credencial = CredencialCrear(
        nombre=None,
        dominio=None,
        ip=None,
        usuario=None,
        contrasena=None,
        descripcion=None,
    )

    assert credencial.nombre is None


def test_boveda_acepta_nombre_sin_titulo_usuario_o_contrasena() -> None:
    credencial = CredencialCrear(
        nombre="Banco",
        dominio=None,
        ip=None,
        usuario=None,
        contrasena=None,
    )

    assert credencial.nombre == "Banco"


def test_boveda_permita_contrasena_vacia() -> None:
    credencial = CredencialCrear(titulo="Banco", usuario="ana", contrasena=" ")

    assert credencial.contrasena == " "


def test_boveda_acepta_titulo_usuario_y_contrasena() -> None:
    credencial = CredencialCrear(
        titulo="Banco",
        nombre="Banco",
        usuario="ana",
        contrasena="secreto-seguro",
    )

    assert credencial.titulo == "Banco"
