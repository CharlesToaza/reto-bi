"""Validación del dashboard: compara lo que devuelve la API con consultas SQL INDEPENDIENTES.

Las consultas SQL de este archivo NO usan fn_clasificar() ni las columnas decision/prioridad
calculadas por el ETL: aplican la regla de decisión a mano sobre descargas_mes y dias_sin_release.

Uso (con el backend en marcha):
    python backend/validar.py [URL_API]
Genera database/validaciones.sql (consultas) y docs/validaciones.md (resultados observados).
"""
import hashlib
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

sys.path.insert(0, str(Path(__file__).resolve().parent))
from app import db  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
API = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000").rstrip("/")


def get(ruta, **params):
    q = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    with urllib.request.urlopen(f"{API}{ruta}?{q}") as r:
        return json.load(r)


def sql(texto, **p):
    with psycopg.connect(db.dsn(), row_factory=dict_row) as cx:
        return cx.execute(texto, p).fetchall()


# ------------------------- SQL independiente (regla escrita a mano) -------------------------
SQL_KPI = """
SELECT count(*)                                                                     AS evaluados,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi)    AS recomendados,
       round(100.0 * count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) / count(*), 1) AS tasa_recomendacion,
       COALESCE(sum(descargas_mes) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi), 0) AS descargas_recomendados,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release > :udi)     AS populares_sin_mantenimiento,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY dias_sin_release)                AS mediana_dias_sin_release
FROM decision_proyectos WHERE escenario_id = :esc"""

SQL_LISTA = """
SELECT proyecto, ROW_NUMBER() OVER (ORDER BY descargas_mes DESC, dias_sin_release ASC) AS prioridad
FROM decision_proyectos
WHERE escenario_id = :esc AND descargas_mes >= :ud AND dias_sin_release <= :udi
ORDER BY prioridad"""

SQL_NOEVAL = """
SELECT count(*) AS n FROM decision_proyectos d JOIN escenarios e USING (escenario_id)
WHERE d.escenario_id = :esc AND d.descargas_mes IS NULL AND :ud <= e.cota_b"""

SQL_FILTRO = """
SELECT count(*) AS n,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) AS recomendados
FROM decision_proyectos WHERE escenario_id = :esc AND {cond}"""

SQL_INTEGRIDAD = """
SELECT md5(string_agg(t::text, '|' ORDER BY escenario_id, clave)) AS huella, count(*) AS filas
FROM decision_proyectos t"""

SQL_EQUIV = """
SELECT count(*) AS n FROM fn_clasificar(:esc, :ud, :udi) f
JOIN decision_proyectos d USING (escenario_id, clave)
WHERE f.decision <> d.decision OR f.prioridad IS DISTINCT FROM d.prioridad"""

SQL_DIF_ESC = """
SELECT b.proyecto, b.dias_sin_release AS dias_base, v.dias_sin_release AS dias_variante,
       b.prioridad AS prio_base, v.prioridad AS prio_variante,
       b.n_archivos_crudo AS crudo_base, v.n_archivos_crudo AS crudo_variante, v.n_duplicados AS dup_variante
FROM decision_proyectos b JOIN decision_proyectos v USING (clave)
WHERE b.escenario_id = 'base' AND v.escenario_id = :var
  AND (b.dias_sin_release IS DISTINCT FROM v.dias_sin_release OR b.prioridad IS DISTINCT FROM v.prioridad
       OR b.n_archivos_crudo IS DISTINCT FROM v.n_archivos_crudo)
ORDER BY 1"""

REGISTRO_SQL = []   # (id, titulo, texto, parametros)


def pg(texto, **p):
    """Convierte :nombre a %(nombre)s para psycopg y registra el texto original para el archivo .sql."""
    import re
    return sql(re.sub(r"(?<!:):(\w+)", r"%(\1)s", texto.replace("%", "%%")), **p)


def sqlp(id_, titulo, texto, **p):
    REGISTRO_SQL.append((id_, titulo, texto, p))
    return pg(texto, **p)


# ------------------------------------ Comprobaciones ------------------------------------
resultados = []


def check(id_, condicion, esperado, observado, evidencia, ok=None):
    ok = (esperado == observado) if ok is None else ok
    resultados.append(dict(id=id_, condicion=condicion, esperado=esperado, observado=observado, evidencia=evidencia, ok=bool(ok)))


def iguales(a, b, tol=0.05):
    return abs(float(a) - float(b)) <= tol


def main():
    huella0 = sqlp("V00", "Huella (md5) de decision_proyectos ANTES de simular", SQL_INTEGRIDAD)[0]

    # ---- V01-V06: los seis KPI del escenario base vs. SQL independiente
    for esc, ud, udi in [("base", 200000, 365)]:
        api = get("/api/panel", escenario=esc)["kpis"]
        s = sqlp("V01-V06", f"KPI del escenario {esc} con descargas >= {ud} y dias <= {udi}", SQL_KPI, esc=esc, ud=ud, udi=udi)[0]
        for i, k in enumerate(["evaluados", "recomendados", "tasa_recomendacion", "descargas_recomendados", "populares_sin_mantenimiento", "mediana_dias_sin_release"], 1):
            num = lambda v: int(v) if float(v).is_integer() else float(v)
            check(f"V0{i}", f"KPI «{k}» · escenario {esc} · U_DESC={ud}, U_DIAS={udi}", num(s[k]), num(api[k]),
                  f"SQL independiente V01-V06 vs /api/panel?escenario={esc}", ok=iguales(s[k], api[k]))

    # ---- V07: lista y orden de los 3 escenarios vs. SQL y vs. resultado esperado del ETL
    esperado_etl = {"base": ["pipenv", "tablib", "httpbin"], "cambia_decision": ["pipenv", "tablib", "neon-api", "httpbin"],
                    "duplicado": ["pipenv", "tablib", "httpbin"]}
    for esc, esp in esperado_etl.items():
        lista_sql = [r["proyecto"] for r in sqlp("V07", f"Lista priorizada del escenario {esc}", SQL_LISTA, esc=esc, ud=200000, udi=365)]
        tabla = get("/api/panel", escenario=esc)["tabla"]
        lista_api = [f["proyecto"] for f in sorted([f for f in tabla if f["decision"] == "recomendar"], key=lambda f: f["prioridad"])]
        check("V07", f"Lista priorizada · escenario {esc} (esperado del ETL = {' → '.join(esp)})", esp, lista_api,
              "docs ETL (notebook §4) = SQL independiente = API", ok=(esp == lista_sql == lista_api))

    # ---- V08: diferencias de la comparación de escenarios
    c2 = get("/api/comparacion", base="base", variante="cambia_decision")
    d2 = sqlp("V08", "Diferencias base vs. cambia_decision (SQL)", SQL_DIF_ESC, var="cambia_decision")
    check("V08a", "Escenario 2: entra neon-api, httpbin pasa de #3 a #4, sin salidas",
          {"entran": ["neon-api"], "salen": [], "cambian": [("httpbin", 3, 4)]},
          {"entran": c2["entran"], "salen": c2["salen"], "cambian": [(x["proyecto"], x["antes"], x["despues"]) for x in c2["cambian_posicion"]]}, "/api/comparacion?variante=cambia_decision")
    neon = [r for r in d2 if r["proyecto"] == "neon-api"][0]
    check("V08b", "Escenario 2: dias_sin_release de neon-api 677 → 176 (24-nov-2026 menos 01-jun-2026)", (677, 176), (neon["dias_base"], neon["dias_variante"]), "SQL V08",
          ok=(neon["dias_base"], neon["dias_variante"]) == (677, 176))
    c3 = get("/api/comparacion", base="base", variante="duplicado")
    d3 = sqlp("V09", "Diferencias base vs. duplicado (SQL)", SQL_DIF_ESC, var="duplicado")
    tab = [r for r in d3 if r["proyecto"] == "tablib"][0]
    check("V09a", "Escenario 3: la decisión se conserva (sin entran/salen/cambian)", True, c3["decision_conservada"], "/api/comparacion?variante=duplicado")
    check("V09b", "Escenario 3: se detecta 1 duplicado en tablib y n_archivos_crudo sube 70 → 71",
          (70, 71, 1), (tab["crudo_base"], tab["crudo_variante"], tab["dup_variante"]), "SQL V09")
    check("V09c", "Escenario 3: solo cambian campos de limpieza (n_archivos_crudo y n_duplicados), no la decisión",
          {"n_archivos_crudo", "n_duplicados"}, {d["campo"] for d in c3["diferencias"]}, "/api/comparacion?variante=duplicado")

    # ---- V10: simulador con varios parámetros vs. SQL equivalente
    for esc, ud, udi in [("base", 200000, 730), ("base", 100000, 365), ("base", 300000, 1000), ("base", 50000, 365), ("cambia_decision", 150000, 365), ("duplicado", 5000000, 365)]:
        panel = get("/api/panel", escenario=esc, u_desc=ud, u_dias=udi)
        lista_sql = [(r["proyecto"], r["prioridad"]) for r in sqlp("V10", f"Simulación {esc} U_DESC={ud} U_DIAS={udi}", SQL_LISTA, esc=esc, ud=ud, udi=udi)]
        sim_api = sorted([(f["proyecto"], f["prioridad"]) for f in panel["tabla"] if f["decision"] == "recomendar"], key=lambda x: x[1])
        ne_sql = sqlp("V10", f"No evaluables {esc} U_DESC={ud}", SQL_NOEVAL, esc=esc, ud=ud)[0]["n"]
        check("V10", f"Simulador · {esc} · U_DESC={ud:,} · U_DIAS={udi}: lista, orden y no evaluables",
              {"lista": lista_sql, "no_evaluables": ne_sql}, {"lista": sim_api, "no_evaluables": panel["kpis"]["no_evaluables"]},
              "SQL independiente V10 vs /api/panel?u_desc&u_dias")
    sim = get("/api/panel", escenario="base", u_desc=100000, u_dias=730)["simulacion"]
    check("V10x", "Simulador: comparación con originales (U_DESC=100 000, U_DIAS=730) → original 3, simulada 4, entra neon-api",
          (3, 4, ["neon-api"]), (sim["original"]["recomendados"], sim["simulada"]["recomendados"], [r["proyecto"] for r in sim["entran"]]), "/api/panel · bloque simulacion")

    # ---- V11: filtros
    filtros = [
        ("estado=recomendar", {"estado": "recomendar"}, "decision_proyectos.descargas_mes >= 200000 AND dias_sin_release <= 365", "TRUE"),
        ("dato=sin", {"dato": "sin"}, "NOT en_json", "NOT en_json"),
        ("dato=con", {"dato": "con"}, "en_json", "en_json"),
        ("rango='4. > 3 años'", {"rango": "4. > 3 años"}, "dias_sin_release > 1095", "dias_sin_release > 1095"),
        ("rango='2. 91–365 días'", {"rango": "2. 91–365 días"}, "dias_sin_release BETWEEN 91 AND 365", "dias_sin_release BETWEEN 91 AND 365"),
        ("anio=2026", {"anio": "2026"}, "EXTRACT(YEAR FROM ultimo_release) = 2026", "EXTRACT(YEAR FROM ultimo_release) = 2026"),
        ("buscar=requests", {"buscar": "requests"}, "proyecto ILIKE '%requests%'", "proyecto ILIKE '%requests%'"),
        ("dato=con + rango '4. > 3 años' (dice)", {"dato": "con", "rango": "4. > 3 años"}, "en_json AND dias_sin_release > 1095", "en_json AND dias_sin_release > 1095"),
    ]
    for nombre, params, cond_sql, _ in filtros:
        k = get("/api/panel", escenario="base", **params)["kpis"]
        cond = cond_sql.replace("decision_proyectos.", "")
        s = sqlp("V11", f"Filtro {nombre}", SQL_FILTRO.format(cond=cond), esc="base", ud=200000, udi=365)[0]
        check("V11", f"Filtro {nombre}: proyectos evaluados y recomendados", (s["n"], s["recomendados"]), (k["evaluados"], k["recomendados"]), "SQL independiente V11 vs /api/panel")

    # ---- V12: sin resultados
    k = get("/api/panel", escenario="base", buscar="zzzz")
    check("V12", "Selección sin resultados (buscar=zzzz): 0 proyectos, tabla vacía, sin error", (0, 0, 0), (k["kpis"]["evaluados"], len(k["tabla"]), len(k["barras"])), "/api/panel · la interfaz muestra «Sin resultados» (ver ui_smoke.js)")

    # ---- V13: consistencia interna de los gráficos
    p = get("/api/panel", escenario="base")
    check("V13a", "Composición por rango: la suma de barras = proyectos evaluados", p["kpis"]["evaluados"], sum(f["n"] for f in p["composicion"]["rango"]), "/api/panel · composicion.rango")
    check("V13b", "Composición por año: la suma de barras = proyectos evaluados", p["kpis"]["evaluados"], sum(f["n"] for f in p["composicion"]["anio"]), "/api/panel · composicion.anio")
    check("V13c", "Histograma: la suma de clases = proyectos evaluados", p["kpis"]["evaluados"], sum(f["n"] for f in p["histograma"]), "/api/panel · histograma")
    con_dato = sqlp("V13", "Proyectos con dato de descargas", "SELECT count(*) AS n FROM decision_proyectos WHERE escenario_id = :esc AND descargas_mes IS NOT NULL", esc="base")[0]["n"]
    check("V13d", "Dispersión: puntos = proyectos con dato de descargas; sin_dato = el resto", (con_dato, 74 - con_dato), (len(p["dispersion"]["puntos"]), p["dispersion"]["sin_dato"]), "SQL V13 vs /api/panel · dispersion")

    # ---- V14: equivalencia de la función de simulación con la decisión almacenada por el ETL
    for esc in esperado_etl:
        n = sqlp("V14", f"fn_clasificar con umbrales originales = decisión almacenada ({esc})", SQL_EQUIV, esc=esc, ud=200000, udi=365)[0]["n"]
        check("V14", f"fn_clasificar(umbrales originales) coincide con decision/prioridad del ETL · {esc}: filas distintas", 0, n, "SQL V14")

    # ---- V15: las simulaciones no modifican PostgreSQL
    huella1 = sqlp("V15", "Huella (md5) de decision_proyectos DESPUÉS de simular", SQL_INTEGRIDAD)[0]
    check("V15", "Tras todas las simulaciones, decision_proyectos no cambió (md5 y nº de filas)", (huella0["huella"], huella0["filas"]), (huella1["huella"], huella1["filas"]), "SQL V00 vs V15")

    # ---- V16: parámetros inválidos
    codigos = []
    for ruta, prm in [("/api/panel", {"escenario": "xx"}), ("/api/panel", {"estado": "hack"}), ("/api/panel", {"u_desc": -5})]:
        try:
            get(ruta, **prm)
            codigos.append(200)
        except urllib.error.HTTPError as e:
            codigos.append(e.code)
    check("V16", "Parámetros inválidos (escenario desconocido, estado inválido, umbral negativo) son rechazados con 422", [422, 422, 422], codigos, "/api/panel con parámetros inválidos")

    escribir_salidas(huella0)


def escribir_salidas(huella):
    # --- database/validaciones.sql
    out = ["-- =====================================================================",
           "-- Consultas SQL INDEPENDIENTES usadas para validar el dashboard.",
           "-- Aplican la regla (descargas_mes >= :ud AND dias_sin_release <= :udi) a mano sobre",
           "-- decision_proyectos, sin usar fn_clasificar() ni las columnas decision/prioridad del ETL.",
           "-- Ejecución manual con psql:  psql -v esc=\"'base'\" -v var=\"'cambia_decision'\" -v ud=200000 -v udi=365 -f database/validaciones.sql",
           "-- (generado por backend/validar.py)",
           "-- ====================================================================="]
    vistos = set()
    for id_, titulo, texto, p in REGISTRO_SQL:
        clave = (id_, texto.strip().split("\n")[0][:60], titulo.split(" ")[0])
        if (id_, texto) in vistos:
            continue
        vistos.add((id_, texto))
        out.append(f"\n-- {id_} · {titulo}\n{texto.strip()};")
    (RAIZ / "database" / "validaciones.sql").write_text("\n".join(out) + "\n", encoding="utf-8")

    # --- docs/validaciones.md
    ok = sum(r["ok"] for r in resultados)
    md = ["# Validación de resultados\n",
          "Cada fila compara lo que muestra el dashboard (API `/api/...`) con una **consulta SQL independiente** (`database/validaciones.sql`) "
          "o con el resultado esperado documentado en el notebook del Reto ETL. Se genera ejecutando `python backend/validar.py` "
          "con el backend en marcha, así que **la tabla es un resultado real, no escrito a mano**.\n",
          f"**Resultado: {ok} de {len(resultados)} comprobaciones correctas.**\n",
          "| ID | Condición evaluada | Resultado esperado | Resultado observado | Evidencia | Estado |", "|---|---|---|---|---|---|"]
    fmt = lambda v: str(v).replace("|", "\\|")
    for r in resultados:
        md.append(f"| {r['id']} | {fmt(r['condicion'])} | `{fmt(r['esperado'])}` | `{fmt(r['observado'])}` | {fmt(r['evidencia'])} | {'✅' if r['ok'] else '❌'} |")
    md += ["", "## Verificaciones de interfaz (Playwright)\n",
           "`tests/ui_smoke.js` abre el dashboard en un navegador real y comprueba: cambio de escenario, simulador (con restablecimiento), "
           "filtros, estado «Sin resultados», panel de detalle, comparación de escenarios, ausencia de errores de consola y ausencia de desbordamiento horizontal en 390 px. "
           "Resultado de la última ejecución: ver `docs/validaciones_ui.txt`. Capturas en `screenshots/`.\n",
           "## Notas\n",
           "- Los umbrales del simulador se pasan como parámetros de consulta; V15 demuestra que la tabla `decision_proyectos` queda idéntica (misma huella md5) después de simular.",
           "- La mediana de días se calcula con `percentile_cont(0.5)`; la tasa se redondea a 1 decimal (tolerancia 0,05 en la comparación).",
           f"- Huella md5 de `decision_proyectos` al validar: `{huella['huella']}` ({huella['filas']} filas)."]
    (RAIZ / "docs" / "validaciones.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"{ok}/{len(resultados)} comprobaciones correctas")
    for r in resultados:
        if not r["ok"]:
            print("FALLA", r["id"], r["condicion"], "\n   esperado:", r["esperado"], "\n   observado:", r["observado"])


if __name__ == "__main__":
    main()
