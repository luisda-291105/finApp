"""Composición de las rutas del módulo de contabilidad."""
from fastapi import APIRouter

from app.modules.contabilidad.bolsillos.controlador import router as bolsillos_router
from app.modules.contabilidad.movimientos.controlador import router as movimientos_router

router = APIRouter()
router.include_router(movimientos_router)
router.include_router(bolsillos_router)
