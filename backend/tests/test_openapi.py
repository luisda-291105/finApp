import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app


@pytest.mark.asyncio
async def test_openapi_incluye_tags_y_seguridad_cookie() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/openapi.json")

    assert response.status_code == 200
    esquema = response.json()
    assert esquema["info"]["title"] == "finApp API"
    assert [tag["name"] for tag in esquema["tags"]] == [
        "salud",
        "autenticacion",
        "contactos",
        "credenciales",
    ]
    seguridad = esquema["components"]["securitySchemes"]["APIKeyCookie"]
    assert seguridad["type"] == "apiKey"
    assert seguridad["in"] == "cookie"
    assert seguridad["name"] == "FINAPP_AUTH"

    assert esquema["paths"]["/usuario/activo"]["get"]["security"] == [{"APIKeyCookie": []}]
    assert esquema["paths"]["/contacto"]["get"]["security"] == [{"APIKeyCookie": []}]
    assert esquema["paths"]["/credencial"]["get"]["security"] == [{"APIKeyCookie": []}]
    assert "security" not in esquema["paths"]["/health"]["get"]
    assert "security" not in esquema["paths"]["/usuario/login"]["post"]


@pytest.mark.asyncio
async def test_swagger_y_redoc_responden_con_csp_habilitada() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        docs_resp = await client.get("/docs")
        redoc_resp = await client.get("/redoc")
        health_resp = await client.get("/health")

    assert docs_resp.status_code == 200
    assert "swagger-ui" in docs_resp.text.lower()
    csp_docs = docs_resp.headers["content-security-policy"]
    assert "https://cdn.jsdelivr.net" in csp_docs
    assert "'unsafe-inline'" in csp_docs

    assert redoc_resp.status_code == 200
    assert "redoc" in redoc_resp.text.lower()
    assert "https://cdn.jsdelivr.net" in redoc_resp.headers["content-security-policy"]

    assert health_resp.headers["content-security-policy"] == "default-src 'self'"
