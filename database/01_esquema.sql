-- =====================================================================
-- Esquema del Reto BI (extiende el esquema del Reto ETL)
-- Ajustes para explotación analítica respecto al ETL original:
--   escenarios:          + cota_b (descargas del último paquete del JSON), + cargado_en
--   decision_proyectos:  + descripcion, + url_ficha (se descartaban tras el ETL)
--   fn_clasificar():     reaplica la regla de decisión con umbrales parametrizables
--                        SIN modificar las tablas (base del simulador)
--   v_proyectos:         decisión almacenada + dimensiones derivadas (año, rango de antigüedad)
-- =====================================================================
CREATE TABLE IF NOT EXISTS escenarios (
    escenario_id     TEXT PRIMARY KEY,
    descripcion      TEXT,
    as_of            DATE NOT NULL,
    u_desc           BIGINT NOT NULL,
    u_dias           INTEGER NOT NULL,
    json_actualizado TEXT,
    cota_b           BIGINT NOT NULL,
    cargado_en       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS decision_proyectos (
    escenario_id         TEXT NOT NULL REFERENCES escenarios(escenario_id),
    clave                TEXT NOT NULL,
    proyecto             TEXT NOT NULL,
    descripcion          TEXT,
    url_ficha            TEXT,
    ultimo_release       DATE,
    dias_sin_release     INTEGER,
    n_archivos_crudo     INTEGER,
    n_archivos           INTEGER,
    n_duplicados         INTEGER,
    n_versiones          INTEGER,
    descargas_mes        BIGINT,
    en_json              BOOLEAN,
    cumple_descargas     BOOLEAN,
    cumple_mantenimiento BOOLEAN,
    decision             TEXT,
    motivo               TEXT,
    prioridad            INTEGER,
    PRIMARY KEY (escenario_id, clave)
);
