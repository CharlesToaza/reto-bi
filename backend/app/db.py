"""Conexión a PostgreSQL. Las credenciales viven solo en el servidor (variable de entorno)."""
import os
from pathlib import Path

from dotenv import load_dotenv
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

# Busca .env en la raíz del repositorio (no se versiona; ver .env.example)
load_dotenv(Path(__file__).resolve().parents[2] / ".env")

_pool: ConnectionPool | None = None


def dsn() -> str:
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("Defina DATABASE_URL (ver .env.example)")
    # Acepta también el prefijo de SQLAlchemy usado por el ETL
    return url.replace("postgresql+psycopg2://", "postgresql://")


def pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        _pool = ConnectionPool(dsn(), min_size=1, max_size=5, open=True, kwargs={"row_factory": dict_row})
    return _pool


def cerrar():
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


def consultar(sql: str, params: dict | None = None) -> list[dict]:
    """Ejecuta una consulta de SOLO LECTURA y devuelve filas como diccionarios."""
    with pool().connection() as cx:
        cx.read_only = True
        return cx.execute(sql, params or {}).fetchall()
