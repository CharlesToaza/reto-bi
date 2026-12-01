"""Capa de procesamiento analítico: consultas, agregaciones, indicadores y simulación.

Toda la clasificación se hace en PostgreSQL con fn_clasificar(escenario, u_desc, u_dias),
una función de solo lectura. Los umbrales del simulador son PARÁMETROS de la consulta:
nunca se escriben en las tablas.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from . import db

ESTADOS = ("recomendar", "descartar", "no_evaluable")


class ParametroInvalido(ValueError):
    pass


@dataclass
class Filtros:
    estados: list[str] = field(default_factory=list)   # vacío = todos
    dato: str = "todos"                                 # todos | con | sin
    rangos: list[str] = field(default_factory=list)
    anios: list[int] = field(default_factory=list)
    q: str = ""

    def sql(self) -> tuple[str, dict]:
        cond, p = [], {}
        if self.estados:
            cond.append("decision = ANY(%(f_estados)s)")
            p["f_estados"] = self.estados
        if self.dato == "con":
            cond.append("en_json")
        elif self.dato == "sin":
            cond.append("NOT en_json")
        if self.rangos:
            cond.append("rango_antiguedad = ANY(%(f_rangos)s)")
            p["f_rangos"] = self.rangos
        if self.anios:
            cond.append("anio_release = ANY(%(f_anios)s)")
            p["f_anios"] = self.anios
        if self.q:
            cond.append("proyecto ILIKE %(f_q)s")
            p["f_q"] = f"%{self.q}%"
        return (" AND ".join(cond) if cond else "TRUE"), p


def escenarios() -> list[dict]:
    return db.consultar("""SELECT escenario_id, descripcion, as_of, u_desc, u_dias, json_actualizado, cota_b, cargado_en
                           FROM escenarios ORDER BY CASE escenario_id WHEN 'base' THEN 1
                           WHEN 'cambia_decision' THEN 2 ELSE 3 END""")


def _escenario(esc: str) -> dict:
    for e in escenarios():
        if e["escenario_id"] == esc:
            return e
    raise ParametroInvalido(f"Escenario desconocido: {esc}")


def _params(esc: str, u_desc: int | None, u_dias: int | None) -> tuple[dict, dict]:
    """Devuelve (escenario, parámetros efectivos). Sin umbrales => los originales del escenario."""
    e = _escenario(esc)
    ud = e["u_desc"] if u_desc is None else u_desc
    udi = e["u_dias"] if u_dias is None else u_dias
    if not (0 <= ud <= 10_000_000_000) or not (0 <= udi <= 100_000):
        raise ParametroInvalido("Umbrales fuera de rango")
    return e, {"esc": esc, "ud": ud, "udi": udi}


def meta() -> dict:
    escs = escenarios()
    return {
        "escenarios": escs,
        "ultima_actualizacion": max(e["cargado_en"] for e in escs),
        "estados": list(ESTADOS),
        "rangos": [r["rango_antiguedad"] for r in db.consultar(
            "SELECT DISTINCT rango_antiguedad FROM v_proyectos ORDER BY 1")],
        "anios": [r["anio_release"] for r in db.consultar(
            "SELECT DISTINCT anio_release FROM v_proyectos ORDER BY 1")],
    }


KPI_SQL = """
SELECT count(*)                                                        AS evaluados,
       count(*) FILTER (WHERE decision = 'recomendar')                 AS recomendados,
       count(*) FILTER (WHERE decision = 'no_evaluable')               AS no_evaluables,
       count(*) FILTER (WHERE decision = 'descartar')                  AS descartados,
       round(100.0 * count(*) FILTER (WHERE decision = 'recomendar')
             / NULLIF(count(*), 0), 1)                                 AS tasa_recomendacion,
       COALESCE(sum(descargas_mes) FILTER (WHERE decision = 'recomendar'), 0) AS descargas_recomendados,
       count(*) FILTER (WHERE cumple_descargas AND NOT cumple_mantenimiento)  AS populares_sin_mantenimiento,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY dias_sin_release)   AS mediana_dias_sin_release
FROM fn_clasificar(%(esc)s, %(ud)s, %(udi)s)
WHERE {where}
"""


def _kpis(p: dict, where: str, fp: dict) -> dict:
    return db.consultar(KPI_SQL.format(where=where), {**p, **fp})[0]


def panel(esc: str, u_desc: int | None, u_dias: int | None, f: Filtros) -> dict:
    e, p = _params(esc, u_desc, u_dias)
    where, fp = f.sql()
    base = {**p, **fp}
    F = "fn_clasificar(%(esc)s, %(ud)s, %(udi)s)"

    # --- Indicadores: escenario activo, mismos filtros y (a) umbrales originales, (b) escenario base
    k = _kpis(p, where, fp)
    k_orig = _kpis({**p, "ud": e["u_desc"], "udi": e["u_dias"]}, where, fp)
    k_base = _kpis({**p, "esc": "base"}, where, fp)

    # --- Gráfico 1 · comparar entidades (barras ordenadas por descargas)
    barras = db.consultar(f"""SELECT proyecto, clave, descargas_mes, dias_sin_release, decision, prioridad
                              FROM {F} WHERE ({where}) AND descargas_mes IS NOT NULL
                              ORDER BY descargas_mes DESC LIMIT 15""", base)

    # --- Gráfico 2 · relación descargas vs. días sin release (dispersión)
    dispersion = db.consultar(f"""SELECT proyecto, clave, descargas_mes, dias_sin_release, decision, prioridad
                                  FROM {F} WHERE ({where}) AND descargas_mes IS NOT NULL
                                  ORDER BY descargas_mes DESC""", base)
    sin_dato = db.consultar(f"SELECT count(*) AS n FROM {F} WHERE ({where}) AND descargas_mes IS NULL", base)[0]["n"]

    # --- Gráfico 3 · composición por decisión (barras apiladas); roll-up (rango) y drill-down (año)
    comp_rango = db.consultar(f"""SELECT rango_antiguedad AS grupo, decision, count(*) AS n
                                  FROM {F} WHERE ({where}) GROUP BY 1, 2 ORDER BY 1, 2""", base)
    comp_anio = db.consultar(f"""SELECT anio_release::text AS grupo, decision, count(*) AS n
                                 FROM {F} WHERE ({where}) GROUP BY 1, 2 ORDER BY 1, 2""", base)

    # --- Gráfico 4 · distribución de días sin release (histograma, clases de 365 días)
    histograma = db.consultar(f"""SELECT (dias_sin_release / 365) AS clase, count(*) AS n
                                  FROM {F} WHERE ({where}) GROUP BY 1 ORDER BY 1""", base)

    # --- Tabla de detalle
    tabla = db.consultar(f"""SELECT clave, proyecto, descripcion, url_ficha, ultimo_release, dias_sin_release,
                                    rango_antiguedad, n_versiones, descargas_mes, en_json,
                                    cumple_descargas, cumple_mantenimiento, decision, motivo, prioridad
                             FROM {F} WHERE ({where})
                             ORDER BY prioridad NULLS LAST, descargas_mes DESC NULLS LAST, proyecto""", base)

    # --- Simulación vs. umbrales originales (población completa del escenario, sin filtros de vista)
    sim = comparar_umbrales(esc, p["ud"], p["udi"])

    return {
        "escenario": e,
        "params": {"u_desc": p["ud"], "u_dias": p["udi"]},
        "simulando": (p["ud"] != e["u_desc"] or p["udi"] != e["u_dias"]),
        "kpis": k, "kpis_originales": k_orig, "kpis_base": k_base,
        "barras": barras,
        "dispersion": {"puntos": dispersion, "sin_dato": sin_dato},
        "composicion": {"rango": comp_rango, "anio": comp_anio},
        "histograma": histograma,
        "tabla": tabla,
        "simulacion": sim,
    }


def comparar_umbrales(esc: str, u_desc: int, u_dias: int) -> dict:
    """Resultado simulado vs. resultado con los umbrales originales del mismo escenario."""
    e, p = _params(esc, u_desc, u_dias)
    rows = db.consultar("""
        SELECT COALESCE(s.proyecto, o.proyecto) AS proyecto, COALESCE(s.clave, o.clave) AS clave,
               COALESCE(s.descargas_mes, o.descargas_mes) AS descargas_mes,
               COALESCE(s.dias_sin_release, o.dias_sin_release) AS dias_sin_release,
               o.decision AS decision_original, o.prioridad AS prioridad_original,
               s.decision AS decision_simulada, s.prioridad AS prioridad_simulada
        FROM fn_clasificar(%(esc)s, %(ud0)s, %(udi0)s) o
        JOIN fn_clasificar(%(esc)s, %(ud)s, %(udi)s) s USING (clave)
        WHERE o.decision IS DISTINCT FROM s.decision OR o.prioridad IS DISTINCT FROM s.prioridad
        ORDER BY s.prioridad NULLS LAST, o.prioridad NULLS LAST, 1""",
        {**p, "ud0": e["u_desc"], "udi0": e["u_dias"]})
    resumen = db.consultar("""
        SELECT (SELECT count(*) FROM fn_clasificar(%(esc)s, %(ud0)s, %(udi0)s) WHERE decision = 'recomendar') AS original,
               (SELECT count(*) FROM fn_clasificar(%(esc)s, %(ud)s, %(udi)s)  WHERE decision = 'recomendar') AS simulada,
               (SELECT count(*) FROM fn_clasificar(%(esc)s, %(ud)s, %(udi)s)  WHERE decision = 'no_evaluable') AS no_evaluables""",
        {**p, "ud0": e["u_desc"], "udi0": e["u_dias"]})[0]
    entran = [r for r in rows if r["decision_simulada"] == "recomendar" and r["decision_original"] != "recomendar"]
    salen = [r for r in rows if r["decision_original"] == "recomendar" and r["decision_simulada"] != "recomendar"]
    mueven = [r for r in rows if r["decision_original"] == "recomendar" and r["decision_simulada"] == "recomendar"]
    return {"original": {"u_desc": e["u_desc"], "u_dias": e["u_dias"], "recomendados": resumen["original"]},
            "simulada": {"u_desc": p["ud"], "u_dias": p["udi"], "recomendados": resumen["simulada"],
                         "no_evaluables": resumen["no_evaluables"]},
            "entran": entran, "salen": salen, "cambian_posicion": mueven}


COLUMNAS_DIF = ["decision", "prioridad", "dias_sin_release", "descargas_mes",
                "n_archivos_crudo", "n_archivos", "n_duplicados", "n_versiones"]


def comparacion(base: str, variante: str, u_desc: int | None, u_dias: int | None) -> dict:
    """Escenario base vs. una variante. Los escenarios son variantes independientes de los datos:
    no se suman ni se interpretan como períodos."""
    eb, pb = _params(base, u_desc, u_dias)
    ev, pv = _params(variante, u_desc, u_dias)
    rows = db.consultar("""
        SELECT b.clave, b.proyecto,
               b.decision AS b_decision, v.decision AS v_decision,
               b.prioridad AS b_prioridad, v.prioridad AS v_prioridad,
               b.dias_sin_release AS b_dias_sin_release, v.dias_sin_release AS v_dias_sin_release,
               b.descargas_mes AS b_descargas_mes, v.descargas_mes AS v_descargas_mes,
               b.n_archivos_crudo AS b_n_archivos_crudo, v.n_archivos_crudo AS v_n_archivos_crudo,
               b.n_archivos AS b_n_archivos, v.n_archivos AS v_n_archivos,
               b.n_duplicados AS b_n_duplicados, v.n_duplicados AS v_n_duplicados,
               b.n_versiones AS b_n_versiones, v.n_versiones AS v_n_versiones,
               b.ultimo_release AS b_ultimo_release, v.ultimo_release AS v_ultimo_release
        FROM fn_clasificar(%(b)s, %(ubd)s, %(ubi)s) b
        JOIN fn_clasificar(%(v)s, %(uvd)s, %(uvi)s) v USING (clave)""",
        {"b": base, "ubd": pb["ud"], "ubi": pb["udi"], "v": variante, "uvd": pv["ud"], "uvi": pv["udi"]})

    # Entidades de interés: las que son recomendadas en alguna variante o difieren en algún campo
    interes, diferencias = [], []
    for r in rows:
        dif = [c for c in COLUMNAS_DIF if r[f"b_{c}"] != r[f"v_{c}"]]
        es_rec = r["b_decision"] == "recomendar" or r["v_decision"] == "recomendar"
        if dif or es_rec:
            interes.append({"clave": r["clave"], "proyecto": r["proyecto"],
                            "b_prioridad": r["b_prioridad"], "v_prioridad": r["v_prioridad"],
                            "b_decision": r["b_decision"], "v_decision": r["v_decision"],
                            "campos_distintos": dif})
        for c in dif:
            diferencias.append({"proyecto": r["proyecto"], "campo": c, "base": r[f"b_{c}"], "variante": r[f"v_{c}"]})
    entran = [r["proyecto"] for r in rows if r["b_decision"] != "recomendar" and r["v_decision"] == "recomendar"]
    salen = [r["proyecto"] for r in rows if r["b_decision"] == "recomendar" and r["v_decision"] != "recomendar"]
    cambian = [{"proyecto": r["proyecto"], "antes": r["b_prioridad"], "despues": r["v_prioridad"]} for r in rows
               if r["b_decision"] == "recomendar" and r["v_decision"] == "recomendar"
               and r["b_prioridad"] != r["v_prioridad"]]
    interes.sort(key=lambda x: (x["v_prioridad"] if x["v_prioridad"] is not None else 999,
                                x["b_prioridad"] if x["b_prioridad"] is not None else 999, x["proyecto"]))
    return {"base": eb, "variante": ev, "umbrales": {"u_desc": pb["ud"], "u_dias": pb["udi"]},
            "entidades": interes, "diferencias": diferencias,
            "entran": entran, "salen": salen, "cambian_posicion": cambian,
            "decision_conservada": not (entran or salen or cambian)}


def resumen_escenarios(u_desc: int | None, u_dias: int | None) -> list[dict]:
    out = []
    for e in escenarios():
        _, p = _params(e["escenario_id"], u_desc, u_dias)
        r = db.consultar("""SELECT count(*) AS proyectos,
                                   count(*) FILTER (WHERE decision = 'recomendar') AS recomendados,
                                   COALESCE(sum(n_duplicados), 0) AS duplicados_detectados,
                                   COALESCE(sum(n_archivos_crudo), 0) AS archivos_crudos,
                                   COALESCE(sum(n_archivos), 0) AS archivos_limpios,
                                   string_agg(proyecto, ' → ' ORDER BY prioridad) FILTER (WHERE decision = 'recomendar') AS lista
                            FROM fn_clasificar(%(esc)s, %(ud)s, %(udi)s)""", p)[0]
        out.append({"escenario_id": e["escenario_id"], "descripcion": e["descripcion"], **r})
    return out


def proyecto(clave: str, esc: str, u_desc: int | None, u_dias: int | None) -> dict:
    e, p = _params(esc, u_desc, u_dias)
    filas = db.consultar("SELECT * FROM fn_clasificar(%(esc)s, %(ud)s, %(udi)s) WHERE clave = %(c)s", {**p, "c": clave})
    if not filas:
        raise ParametroInvalido(f"Proyecto desconocido: {clave}")
    por_escenario = []
    for x in escenarios():
        _, px = _params(x["escenario_id"], u_desc, u_dias)
        r = db.consultar("""SELECT decision, prioridad, dias_sin_release, descargas_mes, n_archivos_crudo, n_archivos
                            FROM fn_clasificar(%(esc)s, %(ud)s, %(udi)s) WHERE clave = %(c)s""", {**px, "c": clave})
        por_escenario.append({"escenario_id": x["escenario_id"], **r[0]})
    return {"proyecto": filas[0], "umbrales": {"u_desc": p["ud"], "u_dias": p["udi"]}, "por_escenario": por_escenario}
