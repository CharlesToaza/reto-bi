# Validación de resultados

Cada fila compara lo que muestra el dashboard (API `/api/...`) con una **consulta SQL independiente** (`database/validaciones.sql`) o con el resultado esperado documentado en el notebook del Reto ETL. Se genera ejecutando `python backend/validar.py` con el backend en marcha, así que **la tabla es un resultado real, no escrito a mano**.

**Resultado: 39 de 39 comprobaciones correctas.**

| ID | Condición evaluada | Resultado esperado | Resultado observado | Evidencia | Estado |
|---|---|---|---|---|---|
| V01 | KPI «evaluados» · escenario base · U_DESC=200000, U_DIAS=365 | `74` | `74` | SQL independiente V01-V06 vs /api/panel?escenario=base | ✅ |
| V02 | KPI «recomendados» · escenario base · U_DESC=200000, U_DIAS=365 | `3` | `3` | SQL independiente V01-V06 vs /api/panel?escenario=base | ✅ |
| V03 | KPI «tasa_recomendacion» · escenario base · U_DESC=200000, U_DIAS=365 | `4.1` | `4.1` | SQL independiente V01-V06 vs /api/panel?escenario=base | ✅ |
| V04 | KPI «descargas_recomendados» · escenario base · U_DESC=200000, U_DIAS=365 | `13079583` | `13079583` | SQL independiente V01-V06 vs /api/panel?escenario=base | ✅ |
| V05 | KPI «populares_sin_mantenimiento» · escenario base · U_DESC=200000, U_DIAS=365 | `8` | `8` | SQL independiente V01-V06 vs /api/panel?escenario=base | ✅ |
| V06 | KPI «mediana_dias_sin_release» · escenario base · U_DESC=200000, U_DIAS=365 | `3175.5` | `3175.5` | SQL independiente V01-V06 vs /api/panel?escenario=base | ✅ |
| V07 | Lista priorizada · escenario base (esperado del ETL = pipenv → tablib → httpbin) | `['pipenv', 'tablib', 'httpbin']` | `['pipenv', 'tablib', 'httpbin']` | docs ETL (notebook §4) = SQL independiente = API | ✅ |
| V07 | Lista priorizada · escenario cambia_decision (esperado del ETL = pipenv → tablib → neon-api → httpbin) | `['pipenv', 'tablib', 'neon-api', 'httpbin']` | `['pipenv', 'tablib', 'neon-api', 'httpbin']` | docs ETL (notebook §4) = SQL independiente = API | ✅ |
| V07 | Lista priorizada · escenario duplicado (esperado del ETL = pipenv → tablib → httpbin) | `['pipenv', 'tablib', 'httpbin']` | `['pipenv', 'tablib', 'httpbin']` | docs ETL (notebook §4) = SQL independiente = API | ✅ |
| V08a | Escenario 2: entra neon-api, httpbin pasa de #3 a #4, sin salidas | `{'entran': ['neon-api'], 'salen': [], 'cambian': [('httpbin', 3, 4)]}` | `{'entran': ['neon-api'], 'salen': [], 'cambian': [('httpbin', 3, 4)]}` | /api/comparacion?variante=cambia_decision | ✅ |
| V08b | Escenario 2: dias_sin_release de neon-api 677 → 176 (24-nov-2026 menos 01-jun-2026) | `(677, 176)` | `(677, 176)` | SQL V08 | ✅ |
| V09a | Escenario 3: la decisión se conserva (sin entran/salen/cambian) | `True` | `True` | /api/comparacion?variante=duplicado | ✅ |
| V09b | Escenario 3: se detecta 1 duplicado en tablib y n_archivos_crudo sube 70 → 71 | `(70, 71, 1)` | `(70, 71, 1)` | SQL V09 | ✅ |
| V09c | Escenario 3: solo cambian campos de limpieza (n_archivos_crudo y n_duplicados), no la decisión | `{'n_duplicados', 'n_archivos_crudo'}` | `{'n_duplicados', 'n_archivos_crudo'}` | /api/comparacion?variante=duplicado | ✅ |
| V10 | Simulador · base · U_DESC=200,000 · U_DIAS=730: lista, orden y no evaluables | `{'lista': [('pipenv', 1), ('tablib', 2), ('neon-api', 3), ('httpbin', 4)], 'no_evaluables': 0}` | `{'lista': [('pipenv', 1), ('tablib', 2), ('neon-api', 3), ('httpbin', 4)], 'no_evaluables': 0}` | SQL independiente V10 vs /api/panel?u_desc&u_dias | ✅ |
| V10 | Simulador · base · U_DESC=100,000 · U_DIAS=365: lista, orden y no evaluables | `{'lista': [('pipenv', 1), ('tablib', 2), ('httpbin', 3)], 'no_evaluables': 0}` | `{'lista': [('pipenv', 1), ('tablib', 2), ('httpbin', 3)], 'no_evaluables': 0}` | SQL independiente V10 vs /api/panel?u_desc&u_dias | ✅ |
| V10 | Simulador · base · U_DESC=300,000 · U_DIAS=1000: lista, orden y no evaluables | `{'lista': [('requests-oauthlib', 1), ('pipenv', 2), ('tablib', 3), ('records', 4)], 'no_evaluables': 0}` | `{'lista': [('requests-oauthlib', 1), ('pipenv', 2), ('tablib', 3), ('records', 4)], 'no_evaluables': 0}` | SQL independiente V10 vs /api/panel?u_desc&u_dias | ✅ |
| V10 | Simulador · base · U_DESC=50,000 · U_DIAS=365: lista, orden y no evaluables | `{'lista': [('pipenv', 1), ('tablib', 2), ('httpbin', 3)], 'no_evaluables': 57}` | `{'lista': [('pipenv', 1), ('tablib', 2), ('httpbin', 3)], 'no_evaluables': 57}` | SQL independiente V10 vs /api/panel?u_desc&u_dias | ✅ |
| V10 | Simulador · cambia_decision · U_DESC=150,000 · U_DIAS=365: lista, orden y no evaluables | `{'lista': [('pipenv', 1), ('tablib', 2), ('neon-api', 3), ('httpbin', 4)], 'no_evaluables': 0}` | `{'lista': [('pipenv', 1), ('tablib', 2), ('neon-api', 3), ('httpbin', 4)], 'no_evaluables': 0}` | SQL independiente V10 vs /api/panel?u_desc&u_dias | ✅ |
| V10 | Simulador · duplicado · U_DESC=5,000,000 · U_DIAS=365: lista, orden y no evaluables | `{'lista': [('pipenv', 1), ('tablib', 2)], 'no_evaluables': 0}` | `{'lista': [('pipenv', 1), ('tablib', 2)], 'no_evaluables': 0}` | SQL independiente V10 vs /api/panel?u_desc&u_dias | ✅ |
| V10x | Simulador: comparación con originales (U_DESC=100 000, U_DIAS=730) → original 3, simulada 4, entra neon-api | `(3, 4, ['neon-api'])` | `(3, 4, ['neon-api'])` | /api/panel · bloque simulacion | ✅ |
| V11 | Filtro estado=recomendar: proyectos evaluados y recomendados | `(3, 3)` | `(3, 3)` | SQL independiente V11 vs /api/panel | ✅ |
| V11 | Filtro dato=sin: proyectos evaluados y recomendados | `(57, 0)` | `(57, 0)` | SQL independiente V11 vs /api/panel | ✅ |
| V11 | Filtro dato=con: proyectos evaluados y recomendados | `(17, 3)` | `(17, 3)` | SQL independiente V11 vs /api/panel | ✅ |
| V11 | Filtro rango='4. > 3 años': proyectos evaluados y recomendados | `(57, 0)` | `(57, 0)` | SQL independiente V11 vs /api/panel | ✅ |
| V11 | Filtro rango='2. 91–365 días': proyectos evaluados y recomendados | `(5, 2)` | `(5, 2)` | SQL independiente V11 vs /api/panel | ✅ |
| V11 | Filtro anio=2026: proyectos evaluados y recomendados | `(9, 3)` | `(9, 3)` | SQL independiente V11 vs /api/panel | ✅ |
| V11 | Filtro buscar=requests: proyectos evaluados y recomendados | `(7, 0)` | `(7, 0)` | SQL independiente V11 vs /api/panel | ✅ |
| V11 | Filtro dato=con + rango '4. > 3 años' (dice): proyectos evaluados y recomendados | `(11, 0)` | `(11, 0)` | SQL independiente V11 vs /api/panel | ✅ |
| V12 | Selección sin resultados (buscar=zzzz): 0 proyectos, tabla vacía, sin error | `(0, 0, 0)` | `(0, 0, 0)` | /api/panel · la interfaz muestra «Sin resultados» (ver ui_smoke.js) | ✅ |
| V13a | Composición por rango: la suma de barras = proyectos evaluados | `74` | `74` | /api/panel · composicion.rango | ✅ |
| V13b | Composición por año: la suma de barras = proyectos evaluados | `74` | `74` | /api/panel · composicion.anio | ✅ |
| V13c | Histograma: la suma de clases = proyectos evaluados | `74` | `74` | /api/panel · histograma | ✅ |
| V13d | Dispersión: puntos = proyectos con dato de descargas; sin_dato = el resto | `(17, 57)` | `(17, 57)` | SQL V13 vs /api/panel · dispersion | ✅ |
| V14 | fn_clasificar(umbrales originales) coincide con decision/prioridad del ETL · base: filas distintas | `0` | `0` | SQL V14 | ✅ |
| V14 | fn_clasificar(umbrales originales) coincide con decision/prioridad del ETL · cambia_decision: filas distintas | `0` | `0` | SQL V14 | ✅ |
| V14 | fn_clasificar(umbrales originales) coincide con decision/prioridad del ETL · duplicado: filas distintas | `0` | `0` | SQL V14 | ✅ |
| V15 | Tras todas las simulaciones, decision_proyectos no cambió (md5 y nº de filas) | `('22d0f55564652084525c3277ac4ebea9', 222)` | `('22d0f55564652084525c3277ac4ebea9', 222)` | SQL V00 vs V15 | ✅ |
| V16 | Parámetros inválidos (escenario desconocido, estado inválido, umbral negativo) son rechazados con 422 | `[422, 422, 422]` | `[422, 422, 422]` | /api/panel con parámetros inválidos | ✅ |

## Verificaciones de interfaz (Playwright)

`tests/ui_smoke.js` abre el dashboard en un navegador real y comprueba: cambio de escenario, simulador (con restablecimiento), filtros, estado «Sin resultados», panel de detalle, comparación de escenarios, ausencia de errores de consola y ausencia de desbordamiento horizontal en 390 px. Resultado de la última ejecución: ver `docs/validaciones_ui.txt`. Capturas en `screenshots/`.

## Notas

- Los umbrales del simulador se pasan como parámetros de consulta; V15 demuestra que la tabla `decision_proyectos` queda idéntica (misma huella md5) después de simular.
- La mediana de días se calcula con `percentile_cont(0.5)`; la tasa se redondea a 1 decimal (tolerancia 0,05 en la comparación).
- Huella md5 de `decision_proyectos` al validar: `22d0f55564652084525c3277ac4ebea9` (222 filas).
