"""
Recarga en PostgreSQL los tres escenarios del Reto ETL (modo local, sin red).

Reutiliza la lógica del notebook `reto_etl_pypi.ipynb` (extracción -> transformación ->
decisión) y agrega los ajustes para explotación analítica: descripción, url de la ficha,
cota_b y fecha de carga. Idempotente: puede ejecutarse varias veces.

Uso:
    export DATABASE_URL="postgresql+psycopg2://USUARIO:CLAVE@localhost:5432/reto_bi"
    python etl/cargar_datos.py
"""
import datetime as dt
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urljoin

import pandas as pd
from bs4 import BeautifulSoup
from packaging.utils import (InvalidSdistFilename, InvalidWheelFilename, canonicalize_name,
                             canonicalize_version, parse_sdist_filename, parse_wheel_filename)
from packaging.version import InvalidVersion
from sqlalchemy import create_engine, text

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "etl" / "data"
ESCENARIOS = {
    "base": ("Escenario 1 · Base: fuentes originales", DATOS / "base"),
    "cambia_decision": ("Escenario 2 · neon-api con release reciente (2026-06-01)", DATOS / "escenario_cambia_decision"),
    "duplicado": ("Escenario 3 · fila duplicada en tablib", DATOS / "escenario_duplicado"),
}
AS_OF = dt.date(2026, 11, 24)   # fecha de corte fija del ETL
U_DESC = 200_000
U_DIAS = 365
URL_INICIO = "https://pypi.org/user/kennethreitz/"


# ------------------------------ Extracción ------------------------------
def extraer_fuente_a(d):
    sopa = BeautifulSoup((d / "inicio_kennethreitz.html").read_text(encoding="utf-8"), "lxml")
    proy = []
    for a in sopa.select("a.package-snippet"):
        href = a["href"]
        t = a.select_one("time")
        proy.append({
            "proyecto": href.strip("/").split("/")[-1],
            "url_ficha": urljoin(URL_INICIO, href),
            "ultimo_release": dt.datetime.strptime(t["datetime"], "%Y-%m-%dT%H:%M:%S%z").date() if t else None,
            "descripcion": (a.select_one(".package-snippet__description") or a).get_text(strip=True),
        })
    df_proy = pd.DataFrame(proy)
    filas = []
    for nombre in df_proy["proyecto"]:
        html = (d / "simple" / f"{nombre}.html").read_text(encoding="utf-8")
        for a in BeautifulSoup(html, "lxml").select("a"):
            filas.append({"proyecto": nombre, "archivo": a.get_text(strip=True),
                          "retirado": a.has_attr("data-yanked")})
    return df_proy, pd.DataFrame(filas)


def extraer_fuente_b(d):
    j = json.loads((d / "top-pypi-packages.min.json").read_text(encoding="utf-8"))
    df = pd.DataFrame(j["rows"]).rename(columns={"project": "proyecto_json", "download_count": "descargas_mes"})
    return df, j["last_update"]


# ---------------------------- Transformación ----------------------------
def version_de_archivo(nombre):
    try:
        return str(parse_wheel_filename(nombre)[1]), "wheel"
    except (InvalidWheelFilename, InvalidVersion):
        pass
    try:
        return str(parse_sdist_filename(nombre)[1]), "sdist"
    except (InvalidSdistFilename, InvalidVersion):
        pass
    m = re.match(r"^.+?-(\d[^-]*)-py[\d.]+\.egg$", nombre)
    return (m.group(1), "egg") if m else (None, "otro")


def preparar_archivos(df):
    df = df.copy()
    df["clave"] = df["proyecto"].map(canonicalize_name)
    info = df["archivo"].map(version_de_archivo)
    df["version"] = info.map(lambda x: x[0])
    df["version_norm"] = df["version"].map(lambda v: canonicalize_version(v) if v else None)
    return df


def deduplicar(df):
    m = df.duplicated(subset=["clave", "archivo"], keep="first")
    return df[~m].copy(), df[m].copy()


def integrar(df_proy, crudo, unico, df_b):
    rel = (unico.dropna(subset=["version_norm"]).groupby(["clave", "version_norm"])
           .agg(todos_retirados=("retirado", "all")).reset_index())
    nver = rel[~rel["todos_retirados"]].groupby("clave").size().rename("n_versiones")
    P = df_proy.assign(clave=df_proy["proyecto"].map(canonicalize_name)).set_index("clave")
    P["n_archivos_crudo"] = crudo.groupby("clave").size()
    P["n_archivos"] = unico.groupby("clave").size()
    P["n_versiones"] = nver
    cols = ["n_archivos_crudo", "n_archivos", "n_versiones"]
    P[cols] = P[cols].fillna(0).astype(int)
    P["n_duplicados"] = P["n_archivos_crudo"] - P["n_archivos"]
    P = P.reset_index()
    B = df_b.assign(clave=df_b["proyecto_json"].map(canonicalize_name))
    T = P.merge(B[["clave", "descargas_mes"]], on="clave", how="left", validate="one_to_one", indicator=True)
    T["en_json"] = T["_merge"].eq("both")
    T = T.drop(columns="_merge")
    T["descargas_mes"] = T["descargas_mes"].astype("Int64")
    T["dias_sin_release"] = T["ultimo_release"].map(lambda d: (AS_OF - d).days)
    return T


def clasificar(T, u_desc, u_dias, cota_b):
    t = T.copy()
    sin_dato = t["descargas_mes"].isna()
    t["cumple_descargas"] = (t["descargas_mes"] >= u_desc).fillna(False).astype(bool)
    t["cumple_mantenimiento"] = (t["dias_sin_release"] <= u_dias).astype(bool)

    def decidir(r, sin):
        if r.cumple_descargas and r.cumple_mantenimiento:
            return "recomendar", "cumple_ambos"
        if sin and u_desc <= cota_b:
            return "no_evaluable", "sin_dato_de_descargas"
        if not r.cumple_descargas and not r.cumple_mantenimiento:
            return "descartar", "pocas_descargas_y_sin_mantenimiento"
        if not r.cumple_descargas:
            return "descartar", "pocas_descargas"
        return "descartar", "sin_mantenimiento"

    res = [decidir(r, s) for r, s in zip(t.itertuples(), sin_dato)]
    t["decision"] = [x[0] for x in res]
    t["motivo"] = [x[1] for x in res]
    rec = t[t["decision"] == "recomendar"].sort_values(["descargas_mes", "dias_sin_release"], ascending=[False, True])
    t["prioridad"] = pd.Series(range(1, len(rec) + 1), index=rec.index, dtype="Int64")
    return t


COLUMNAS = ["clave", "proyecto", "descripcion", "url_ficha", "ultimo_release", "dias_sin_release",
            "n_archivos_crudo", "n_archivos", "n_duplicados", "n_versiones", "descargas_mes", "en_json",
            "cumple_descargas", "cumple_mantenimiento", "decision", "motivo", "prioridad"]


def ejecutar(engine, esc_id, descripcion, directorio):
    d_proy, d_arch = extraer_fuente_a(directorio)
    d_b, j_act = extraer_fuente_b(directorio)
    crudo = preparar_archivos(d_arch)
    unico, dup = deduplicar(crudo)
    T = integrar(d_proy, crudo, unico, d_b)
    cota_b = int(d_b["descargas_mes"].min())
    tabla = clasificar(T, U_DESC, U_DIAS, cota_b)
    df = tabla[COLUMNAS].copy()
    df.insert(0, "escenario_id", esc_id)
    with engine.begin() as cx:
        cx.execute(text("DELETE FROM decision_proyectos WHERE escenario_id = :e"), {"e": esc_id})
        cx.execute(text("DELETE FROM escenarios WHERE escenario_id = :e"), {"e": esc_id})
        cx.execute(text("INSERT INTO escenarios (escenario_id, descripcion, as_of, u_desc, u_dias, json_actualizado, cota_b) "
                        "VALUES (:e, :d, :a, :ud, :udi, :j, :c)"),
                   {"e": esc_id, "d": descripcion, "a": AS_OF, "ud": U_DESC, "udi": U_DIAS, "j": j_act, "c": cota_b})
    df.to_sql("decision_proyectos", engine, if_exists="append", index=False, method="multi")
    return tabla, len(dup)


def main():
    dsn = os.environ.get("DATABASE_URL")
    if not dsn:
        sys.exit("Defina DATABASE_URL, p. ej. postgresql+psycopg2://USUARIO:CLAVE@localhost:5432/reto_bi")
    engine = create_engine(dsn)
    sql_dir = RAIZ / "database"
    with engine.begin() as cx:
        for f in ("01_esquema.sql", "02_funciones.sql"):
            cx.exec_driver_sql((sql_dir / f).read_text(encoding="utf-8").replace("%", "%%"))
    resultados = {}
    for esc_id, (desc, carpeta) in ESCENARIOS.items():
        tabla, ndup = ejecutar(engine, esc_id, desc, carpeta)
        rec = tabla[tabla.decision == "recomendar"].sort_values("prioridad")
        resultados[esc_id] = list(rec["proyecto"])
        print(f"{esc_id:16s} proyectos={len(tabla)} recomendados={list(rec['proyecto'])} duplicados={ndup}")
    # Resultados esperados documentados en el notebook del Reto ETL
    assert resultados["base"] == ["pipenv", "tablib", "httpbin"]
    assert resultados["cambia_decision"] == ["pipenv", "tablib", "neon-api", "httpbin"]
    assert resultados["duplicado"] == resultados["base"]
    print("OK: los tres escenarios coinciden con los resultados esperados del Reto ETL.")


if __name__ == "__main__":
    main()
