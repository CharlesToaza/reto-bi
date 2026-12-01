"""API del dashboard Reto BI. Solo lectura sobre PostgreSQL; las credenciales no salen del servidor."""
import datetime as dt
import logging
import os
from contextlib import asynccontextmanager

import psycopg
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import consultas as q
from . import db

log = logging.getLogger("reto-bi")


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    db.cerrar()


app = FastAPI(title="Reto BI · API analítica", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "http://localhost:5173,http://localhost:8080").split(","),
    allow_methods=["GET", "POST"], allow_headers=["*"],
)


@app.exception_handler(q.ParametroInvalido)
async def _param_invalido(_: Request, exc: q.ParametroInvalido):
    return JSONResponse(status_code=422, content={"detalle": str(exc)})


@app.exception_handler(psycopg.OperationalError)
async def _db_caida(_: Request, exc: Exception):
    log.exception("PostgreSQL no disponible")
    return JSONResponse(status_code=503, content={"detalle": "No se pudo conectar con la base de datos."})


def _lista(valor: str | None) -> list[str]:
    return [x for x in (valor or "").split(",") if x]


def _filtros(estado, dato, rango, anio, buscar) -> q.Filtros:
    estados = _lista(estado)
    if any(e not in q.ESTADOS for e in estados):
        raise q.ParametroInvalido("Estado de decisión inválido")
    try:
        anios = [int(a) for a in _lista(anio)]
    except ValueError:
        raise q.ParametroInvalido("Año inválido")
    return q.Filtros(estados=estados, dato=dato, rangos=_lista(rango), anios=anios, q=(buscar or "").strip()[:60])


@app.get("/api/health")
def health():
    db.consultar("SELECT 1")
    return {"estado": "ok"}


@app.get("/api/meta")
def meta():
    return q.meta()


@app.post("/api/actualizar")
def actualizar():
    """Vuelve a consultar PostgreSQL y reporta la fecha de la última carga del ETL.
    La aplicación nunca modifica los datos almacenados."""
    m = q.meta()
    return {"consultado_en": dt.datetime.now(dt.timezone.utc), "ultima_actualizacion": m["ultima_actualizacion"]}


@app.get("/api/panel")
def panel(escenario: str = "base", u_desc: int | None = Query(None, ge=0), u_dias: int | None = Query(None, ge=0),
          estado: str | None = None, dato: str = Query("todos", pattern="^(todos|con|sin)$"),
          rango: str | None = None, anio: str | None = None, buscar: str | None = None):
    return q.panel(escenario, u_desc, u_dias, _filtros(estado, dato, rango, anio, buscar))


@app.get("/api/comparacion")
def comparacion(base: str = "base", variante: str = "cambia_decision",
                u_desc: int | None = Query(None, ge=0), u_dias: int | None = Query(None, ge=0)):
    return q.comparacion(base, variante, u_desc, u_dias)


@app.get("/api/escenarios/resumen")
def resumen(u_desc: int | None = Query(None, ge=0), u_dias: int | None = Query(None, ge=0)):
    return q.resumen_escenarios(u_desc, u_dias)


@app.get("/api/proyecto/{clave}")
def proyecto(clave: str, escenario: str = "base", u_desc: int | None = Query(None, ge=0),
             u_dias: int | None = Query(None, ge=0)):
    try:
        return q.proyecto(clave, escenario, u_desc, u_dias)
    except q.ParametroInvalido as e:
        raise HTTPException(status_code=404, detail=str(e))
