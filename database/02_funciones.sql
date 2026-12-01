-- Rango de antigüedad del último release (dimensión derivada, jerarquía: proyecto -> rango)
CREATE OR REPLACE FUNCTION rango_antiguedad(dias INTEGER) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE WHEN dias <= 90   THEN '1. ≤ 90 días'
                WHEN dias <= 365  THEN '2. 91–365 días'
                WHEN dias <= 1095 THEN '3. 1–3 años'
                ELSE                   '4. > 3 años' END
$$;

-- Regla de decisión del ETL, con umbrales como parámetros de análisis.
--   recomendar   : descargas_mes >= u_desc  Y  dias_sin_release <= u_dias
--   no_evaluable : sin dato de descargas y u_desc <= cota_b (el proyecto podría cumplir)
--   descartar    : en cualquier otro caso (con su motivo)
-- prioridad: posición entre los recomendados por descargas DESC, dias_sin_release ASC.
-- No escribe nada: es una consulta pura sobre decision_proyectos.
CREATE OR REPLACE FUNCTION fn_clasificar(p_escenario TEXT, p_u_desc BIGINT, p_u_dias INTEGER)
RETURNS TABLE (
    escenario_id TEXT, clave TEXT, proyecto TEXT, descripcion TEXT, url_ficha TEXT,
    ultimo_release DATE, anio_release INTEGER, dias_sin_release INTEGER, rango_antiguedad TEXT,
    n_archivos_crudo INTEGER, n_archivos INTEGER, n_duplicados INTEGER, n_versiones INTEGER,
    descargas_mes BIGINT, en_json BOOLEAN,
    cumple_descargas BOOLEAN, cumple_mantenimiento BOOLEAN,
    decision TEXT, motivo TEXT, prioridad INTEGER
)
LANGUAGE sql STABLE AS $$
    WITH k AS (
        SELECT d.*, e.cota_b,
               COALESCE(d.descargas_mes >= p_u_desc, false) AS cd,
               (d.dias_sin_release <= p_u_dias)             AS cm
        FROM decision_proyectos d
        JOIN escenarios e USING (escenario_id)
        WHERE d.escenario_id = p_escenario
    ), c AS (
        SELECT k.*,
               CASE WHEN cd AND cm                                  THEN 'recomendar'
                    WHEN descargas_mes IS NULL AND p_u_desc <= cota_b THEN 'no_evaluable'
                    ELSE 'descartar' END AS dec,
               CASE WHEN cd AND cm                                  THEN 'cumple_ambos'
                    WHEN descargas_mes IS NULL AND p_u_desc <= cota_b THEN 'sin_dato_de_descargas'
                    WHEN NOT cd AND NOT cm                          THEN 'pocas_descargas_y_sin_mantenimiento'
                    WHEN NOT cd                                     THEN 'pocas_descargas'
                    ELSE                                                 'sin_mantenimiento' END AS mot
        FROM k
    )
    SELECT c.escenario_id, c.clave, c.proyecto, c.descripcion, c.url_ficha,
           c.ultimo_release, EXTRACT(YEAR FROM c.ultimo_release)::INTEGER, c.dias_sin_release,
           rango_antiguedad(c.dias_sin_release),
           c.n_archivos_crudo, c.n_archivos, c.n_duplicados, c.n_versiones,
           c.descargas_mes, c.en_json, c.cd, c.cm, c.dec, c.mot,
           CASE WHEN c.dec = 'recomendar'
                THEN (ROW_NUMBER() OVER (PARTITION BY c.dec
                                         ORDER BY c.descargas_mes DESC, c.dias_sin_release ASC))::INTEGER
           END
    FROM c
$$;

-- Vista con la decisión ALMACENADA por el ETL + dimensiones derivadas
CREATE OR REPLACE VIEW v_proyectos AS
SELECT d.*, EXTRACT(YEAR FROM d.ultimo_release)::INTEGER AS anio_release,
       rango_antiguedad(d.dias_sin_release) AS rango_antiguedad
FROM decision_proyectos d;
