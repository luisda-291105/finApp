from fastapi import FastAPI

from app.shared.cabeceras import SecurityHeadersMiddleware

app = FastAPI(title="finApp API", version="0.1.0")
app.add_middleware(SecurityHeadersMiddleware)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
