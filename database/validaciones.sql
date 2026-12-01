-- =====================================================================
-- Consultas SQL INDEPENDIENTES usadas para validar el dashboard.
-- Aplican la regla (descargas_mes >= :ud AND dias_sin_release <= :udi) a mano sobre
-- decision_proyectos, sin usar fn_clasificar() ni las columnas decision/prioridad del ETL.
-- Ejecución manual con psql:  psql -v esc="'base'" -v var="'cambia_decision'" -v ud=200000 -v udi=365 -f database/validaciones.sql
-- (generado por backend/validar.py)
-- =====================================================================

-- V00 · Huella (md5) de decision_proyectos ANTES de simular
SELECT md5(string_agg(t::text, '|' ORDER BY escenario_id, clave)) AS huella, count(*) AS filas
FROM decision_proyectos t;

-- V01-V06 · KPI del escenario base con descargas >= 200000 y dias <= 365
SELECT count(*)                                                                     AS evaluados,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi)    AS recomendados,
       round(100.0 * count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) / count(*), 1) AS tasa_recomendacion,
       COALESCE(sum(descargas_mes) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi), 0) AS descargas_recomendados,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release > :udi)     AS populares_sin_mantenimiento,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY dias_sin_release)                AS mediana_dias_sin_release
FROM decision_proyectos WHERE escenario_id = :esc;

-- V07 · Lista priorizada del escenario base
SELECT proyecto, ROW_NUMBER() OVER (ORDER BY descargas_mes DESC, dias_sin_release ASC) AS prioridad
FROM decision_proyectos
WHERE escenario_id = :esc AND descargas_mes >= :ud AND dias_sin_release <= :udi
ORDER BY prioridad;

-- V08 · Diferencias base vs. cambia_decision (SQL)
SELECT b.proyecto, b.dias_sin_release AS dias_base, v.dias_sin_release AS dias_variante,
       b.prioridad AS prio_base, v.prioridad AS prio_variante,
       b.n_archivos_crudo AS crudo_base, v.n_archivos_crudo AS crudo_variante, v.n_duplicados AS dup_variante
FROM decision_proyectos b JOIN decision_proyectos v USING (clave)
WHERE b.escenario_id = 'base' AND v.escenario_id = :var
  AND (b.dias_sin_release IS DISTINCT FROM v.dias_sin_release OR b.prioridad IS DISTINCT FROM v.prioridad
       OR b.n_archivos_crudo IS DISTINCT FROM v.n_archivos_crudo)
ORDER BY 1;

-- V09 · Diferencias base vs. duplicado (SQL)
SELECT b.proyecto, b.dias_sin_release AS dias_base, v.dias_sin_release AS dias_variante,
       b.prioridad AS prio_base, v.prioridad AS prio_variante,
       b.n_archivos_crudo AS crudo_base, v.n_archivos_crudo AS crudo_variante, v.n_duplicados AS dup_variante
FROM decision_proyectos b JOIN decision_proyectos v USING (clave)
WHERE b.escenario_id = 'base' AND v.escenario_id = :var
  AND (b.dias_sin_release IS DISTINCT FROM v.dias_sin_release OR b.prioridad IS DISTINCT FROM v.prioridad
       OR b.n_archivos_crudo IS DISTINCT FROM v.n_archivos_crudo)
ORDER BY 1;

-- V10 · Simulación base U_DESC=200000 U_DIAS=730
SELECT proyecto, ROW_NUMBER() OVER (ORDER BY descargas_mes DESC, dias_sin_release ASC) AS prioridad
FROM decision_proyectos
WHERE escenario_id = :esc AND descargas_mes >= :ud AND dias_sin_release <= :udi
ORDER BY prioridad;

-- V10 · No evaluables base U_DESC=200000
SELECT count(*) AS n FROM decision_proyectos d JOIN escenarios e USING (escenario_id)
WHERE d.escenario_id = :esc AND d.descargas_mes IS NULL AND :ud <= e.cota_b;

-- V11 · Filtro estado=recomendar
SELECT count(*) AS n,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) AS recomendados
FROM decision_proyectos WHERE escenario_id = :esc AND descargas_mes >= 200000 AND dias_sin_release <= 365;

-- V11 · Filtro dato=sin
SELECT count(*) AS n,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) AS recomendados
FROM decision_proyectos WHERE escenario_id = :esc AND NOT en_json;

-- V11 · Filtro dato=con
SELECT count(*) AS n,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) AS recomendados
FROM decision_proyectos WHERE escenario_id = :esc AND en_json;

-- V11 · Filtro rango='4. > 3 años'
SELECT count(*) AS n,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) AS recomendados
FROM decision_proyectos WHERE escenario_id = :esc AND dias_sin_release > 1095;

-- V11 · Filtro rango='2. 91–365 días'
SELECT count(*) AS n,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) AS recomendados
FROM decision_proyectos WHERE escenario_id = :esc AND dias_sin_release BETWEEN 91 AND 365;

-- V11 · Filtro anio=2026
SELECT count(*) AS n,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) AS recomendados
FROM decision_proyectos WHERE escenario_id = :esc AND EXTRACT(YEAR FROM ultimo_release) = 2026;

-- V11 · Filtro buscar=requests
SELECT count(*) AS n,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) AS recomendados
FROM decision_proyectos WHERE escenario_id = :esc AND proyecto ILIKE '%requests%';

-- V11 · Filtro dato=con + rango '4. > 3 años' (dice)
SELECT count(*) AS n,
       count(*) FILTER (WHERE descargas_mes >= :ud AND dias_sin_release <= :udi) AS recomendados
FROM decision_proyectos WHERE escenario_id = :esc AND en_json AND dias_sin_release > 1095;

-- V13 · Proyectos con dato de descargas
SELECT count(*) AS n FROM decision_proyectos WHERE escenario_id = :esc AND descargas_mes IS NOT NULL;

-- V14 · fn_clasificar con umbrales originales = decisión almacenada (base)
SELECT count(*) AS n FROM fn_clasificar(:esc, :ud, :udi) f
JOIN decision_proyectos d USING (escenario_id, clave)
WHERE f.decision <> d.decision OR f.prioridad IS DISTINCT FROM d.prioridad;

-- V15 · Huella (md5) de decision_proyectos DESPUÉS de simular
SELECT md5(string_agg(t::text, '|' ORDER BY escenario_id, clave)) AS huella, count(*) AS filas
FROM decision_proyectos t;
