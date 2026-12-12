"""Normalización y clasificación básica de números telefónicos."""

import json
import re


_PAISES = {
    "1": "Estados Unidos/Canadá",
    "7": "Rusia/Kazajistán",
    "20": "Egipto",
    "27": "Sudáfrica",
    "30": "Grecia",
    "31": "Países Bajos",
    "32": "Bélgica",
    "33": "Francia",
    "34": "España",
    "36": "Hungría",
    "39": "Italia",
    "40": "Rumanía",
    "41": "Suiza",
    "43": "Austria",
    "44": "Reino Unido",
    "45": "Dinamarca",
    "46": "Suecia",
    "47": "Noruega",
    "48": "Polonia",
    "49": "Alemania",
    "51": "Perú",
    "52": "México",
    "53": "Cuba",
    "54": "Argentina",
    "55": "Brasil",
    "56": "Chile",
    "57": "Colombia",
    "58": "Venezuela",
    "60": "Malasia",
    "61": "Australia",
    "62": "Indonesia",
    "63": "Filipinas",
    "64": "Nueva Zelanda",
    "65": "Singapur",
    "66": "Tailandia",
    "81": "Japón",
    "82": "Corea del Sur",
    "84": "Vietnam",
    "86": "China",
    "90": "Turquía",
    "91": "India",
    "92": "Pakistán",
    "93": "Afganistán",
    "94": "Sri Lanka",
    "95": "Myanmar",
    "98": "Irán",
    "211": "Sudán del Sur",
    "212": "Marruecos",
    "213": "Argelia",
    "216": "Túnez",
    "218": "Libia",
    "220": "Gambia",
    "221": "Senegal",
    "222": "Mauritania",
    "223": "Mali",
    "224": "Guinea",
    "225": "Costa de Marfil",
    "226": "Burkina Faso",
    "227": "Níger",
    "228": "Togo",
    "229": "Benín",
    "230": "Mauricio",
    "231": "Liberia",
    "232": "Sierra Leona",
    "233": "Ghana",
    "234": "Nigeria",
    "235": "Chad",
    "236": "República Centroafricana",
    "237": "Camerún",
    "238": "Cabo Verde",
    "239": "Santo Tomé y Príncipe",
    "240": "Guinea Ecuatorial",
    "241": "Gabón",
    "242": "República del Congo",
    "243": "República Democrática del Congo",
    "244": "Angola",
    "245": "Guinea-Bisáu",
    "248": "Seychelles",
    "249": "Sudán",
    "250": "Ruanda",
    "251": "Etiopía",
    "252": "Somalia",
    "253": "Yibuti",
    "254": "Kenia",
    "255": "Tanzania",
    "256": "Uganda",
    "257": "Burundi",
    "258": "Mozambique",
    "260": "Zambia",
    "261": "Madagascar",
    "263": "Zimbabue",
    "264": "Namibia",
    "265": "Malaui",
    "266": "Lesoto",
    "267": "Botsuana",
    "268": "Esuatini",
    "269": "Comoras",
    "290": "Santa Elena",
    "291": "Eritrea",
    "297": "Aruba",
    "298": "Islas Feroe",
    "299": "Groenlandia",
    "350": "Gibraltar",
    "351": "Portugal",
    "352": "Luxemburgo",
    "353": "Irlanda",
    "354": "Islandia",
    "355": "Albania",
    "356": "Malta",
    "357": "Chipre",
    "358": "Finlandia",
    "359": "Bulgaria",
    "370": "Lituania",
    "371": "Letonia",
    "372": "Estonia",
    "373": "Moldavia",
    "374": "Armenia",
    "375": "Bielorrusia",
    "376": "Andorra",
    "377": "Mónaco",
    "378": "San Marino",
    "380": "Ucrania",
    "381": "Serbia",
    "382": "Montenegro",
    "385": "Croacia",
    "386": "Eslovenia",
    "387": "Bosnia y Herzegovina",
    "389": "Macedonia del Norte",
    "420": "Chequia",
    "421": "Eslovaquia",
    "423": "Liechtenstein",
    "500": "Islas Malvinas",
    "501": "Belice",
    "502": "Guatemala",
    "503": "El Salvador",
    "504": "Honduras",
    "505": "Nicaragua",
    "506": "Costa Rica",
    "507": "Panamá",
    "508": "San Pedro y Miquelón",
    "509": "Haití",
    "590": "Guadalupe",
    "591": "Bolivia",
    "592": "Guyana",
    "593": "Ecuador",
    "594": "Guayana Francesa",
    "595": "Paraguay",
    "596": "Martinica",
    "597": "Surinam",
    "598": "Uruguay",
    "599": "Curazao",
    "670": "Timor Oriental",
    "673": "Brunéi",
    "674": "Nauru",
    "675": "Papúa Nueva Guinea",
    "676": "Tonga",
    "677": "Islas Salomón",
    "678": "Vanuatu",
    "679": "Fiyi",
    "680": "Palaos",
    "685": "Samoa",
    "686": "Kiribati",
    "687": "Nueva Caledonia",
    "688": "Tuvalu",
    "689": "Polinesia Francesa",
    "690": "Tokelau",
    "691": "Micronesia",
    "692": "Islas Marshall",
    "850": "Corea del Norte",
    "852": "Hong Kong",
    "853": "Macao",
    "855": "Camboya",
    "856": "Laos",
    "880": "Bangladés",
    "886": "Taiwán",
    "960": "Maldivas",
    "961": "Líbano",
    "962": "Jordania",
    "963": "Siria",
    "964": "Irak",
    "965": "Kuwait",
    "966": "Arabia Saudita",
    "967": "Yemen",
    "968": "Omán",
    "970": "Palestina",
    "971": "Emiratos Árabes Unidos",
    "972": "Israel",
    "973": "Baréin",
    "974": "Catar",
    "975": "Bután",
    "976": "Mongolia",
    "977": "Nepal",
    "992": "Tayikistán",
    "993": "Turkmenistán",
    "994": "Azerbaiyán",
    "995": "Georgia",
    "996": "Kirguistán",
    "998": "Uzbekistán",
}


_LADAS_MEXICANAS_DOS_DIGITOS = {"33", "55", "81"}


def _partir(valor: str | None) -> list[str]:
    partes: list[str] = []
    for parte in re.split(r"[,;\n]+|(?=\+)", valor or ""):
        parte = parte.strip()
        if not parte:
            continue
        digitos = re.sub(r"\D", "", parte)
        # Corrige valores históricos concatenados, respetando prefijos +57.
        if digitos.startswith("57") and len(digitos) > 12 and len(digitos) % 12 == 0:
            partes.extend(digitos[i : i + 12] for i in range(0, len(digitos), 12))
        elif len(digitos) > 10 and len(digitos) % 10 == 0:
            partes.extend(digitos[i : i + 10] for i in range(0, len(digitos), 10))
        else:
            partes.append(parte)
    return partes


def analizar_telefono(valor: str) -> dict[str, str]:
    crudo = valor.strip()
    digitos = re.sub(r"\D", "", crudo)
    if crudo.startswith("00"):
        digitos = digitos[2:]
        crudo = "+" + digitos
    elif crudo.startswith("+"):
        pass
    elif digitos.startswith("57") and len(digitos) == 12:
        crudo = "+" + digitos
    elif digitos.startswith("58") and len(digitos) == 12:
        crudo = "+" + digitos
    elif digitos.startswith("52") and len(digitos) in {12, 13}:
        crudo = "+" + digitos
    elif digitos.startswith("1") and len(digitos) == 11:
        crudo = "+" + digitos
    elif len(digitos) == 11 and digitos.startswith("0") and digitos[1] in "24":
        digitos = "58" + digitos[1:]
        crudo = "+" + digitos
    elif len(digitos) == 10:
        digitos = "57" + digitos
        crudo = "+" + digitos
    else:
        raise ValueError(f"El teléfono '{valor}' debe incluir un indicativo internacional o 10 dígitos colombianos.")

    if not 8 <= len(digitos) <= 15:
        raise ValueError(f"El teléfono '{valor}' no tiene una longitud internacional válida.")

    indicativo = next((codigo for codigo in sorted(_PAISES, key=len, reverse=True) if digitos.startswith(codigo)), None)
    if indicativo is None:
        raise ValueError(f"No se reconoce el indicativo internacional del teléfono '{valor}'.")

    nacional = digitos[len(indicativo) :]
    pais = _PAISES[indicativo]
    tipo = "No identificado"
    if indicativo == "57":
        if len(nacional) != 10:
            raise ValueError(f"Los teléfonos colombianos deben tener 10 dígitos nacionales: '{valor}'.")
        if nacional.startswith("3"):
            tipo = "Celular"
        elif re.match(r"^60[1245678]\d{7}$", nacional):
            tipo = "Fijo"
        else:
            raise ValueError(f"El teléfono colombiano '{valor}' no corresponde a un fijo o celular válido.")
        formateado = f"+57 {nacional[:3]} {nacional[3:6]} {nacional[6:]}"
    elif indicativo == "58":
        if len(nacional) == 11 and nacional.startswith("0"):
            nacional = nacional[1:]
        if len(nacional) != 10:
            raise ValueError(f"Los telefonos venezolanos deben tener 10 digitos nacionales: '{valor}'.")
        if nacional.startswith("4"):
            tipo = "Celular"
        elif nacional.startswith("2"):
            tipo = "Fijo"
        digitos = indicativo + nacional
        formateado = f"+58 {nacional[:3]} {nacional[3:6]} {nacional[6:]}"
    elif indicativo == "52":
        # Mexico elimino el digito 1 que se usaba antes del numero movil.
        if len(nacional) == 11 and nacional.startswith("1"):
            nacional = nacional[1:]
        if len(nacional) != 10:
            raise ValueError(f"Los telefonos mexicanos deben tener 10 digitos nacionales: '{valor}'.")
        digitos = indicativo + nacional
        largo_lada = 2 if nacional[:2] in _LADAS_MEXICANAS_DOS_DIGITOS else 3
        formateado = f"+52 {nacional[:largo_lada]} {nacional[largo_lada:largo_lada + 4]} {nacional[largo_lada + 4:]}"
    elif indicativo == "1":
        if len(nacional) != 10:
            raise ValueError(f"Los telefonos de Estados Unidos y Canada deben tener 10 digitos nacionales: '{valor}'.")
        formateado = f"+1 {nacional[:3]} {nacional[3:6]} {nacional[6:]}"
    else:
        formateado = f"+{digitos}"

    return {"numero": formateado, "normalizado": digitos, "pais": pais, "tipo": tipo}


def normalizar_telefonos(valor: str | None) -> tuple[str | None, str | None]:
    """Retorna texto formateado y clave de búsqueda, conservando números únicos."""
    analizados = [analizar_telefono(parte) for parte in _partir(valor)] if valor else []
    unicos: dict[str, dict[str, str]] = {}
    for telefono in analizados:
        unicos.setdefault(telefono["normalizado"], telefono)
    if not unicos:
        return None, None
    return ", ".join(t["numero"] for t in unicos.values()), ",".join(unicos)


def lista_telefonos(valor: str | list[str] | None) -> list[str]:
    if isinstance(valor, list):
        valor = ", ".join(str(numero) for numero in valor)
    elif isinstance(valor, str):
        try:
            decodificado = json.loads(valor)
            if isinstance(decodificado, list):
                valor = ", ".join(str(numero) for numero in decodificado)
        except json.JSONDecodeError:
            pass
    normalizados, _ = normalizar_telefonos(valor)
    return normalizados.split(", ") if normalizados else []


def serializar_telefonos(valor: str | list[str] | None) -> str | None:
    telefonos = lista_telefonos(valor)
    return json.dumps(telefonos, ensure_ascii=False) if telefonos else None


def lista_correos(valor: str | list[str] | None) -> list[str]:
    if isinstance(valor, list):
        partes = [str(correo) for correo in valor]
    elif isinstance(valor, str):
        try:
            decodificado = json.loads(valor)
            partes = decodificado if isinstance(decodificado, list) else re.split(r"[,;\n]+", valor)
        except json.JSONDecodeError:
            partes = re.split(r"[,;\n]+", valor)
    else:
        partes = []
    resultado: dict[str, str] = {}
    for parte in partes:
        correo = str(parte).strip().lower()
        if correo and re.fullmatch(r"[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}", correo):
            resultado.setdefault(correo, correo)
    return list(resultado.values())


def normalizar_correos(valor: str | list[str] | None) -> str | None:
    return ", ".join(lista_correos(valor)) or None


def serializar_correos(valor: str | list[str] | None) -> str | None:
    correos = lista_correos(valor)
    return json.dumps(correos, ensure_ascii=False) if correos else None


def informacion_telefonos(valor: str | None) -> list[dict[str, str]]:
    unicos: dict[str, dict[str, str]] = {}
    for parte in _partir(valor):
        telefono = analizar_telefono(parte)
        unicos.setdefault(telefono["normalizado"], telefono)
    return list(unicos.values())
