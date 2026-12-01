# Hallazgos, recomendación y limitaciones

Fuente: dashboard con **escenario Base**, umbrales originales (descargas ≥ 200 000; ≤ 365 días), sin filtros salvo que se indique. Cifras verificadas con `database/validaciones.sql`.

## Hallazgo 1 · Ocho paquetes muy usados no se recomiendan por falta de release reciente

- **Situación:** de los 17 proyectos con dato de descargas, 8 superan las 200 000 descargas/mes pero llevan más de 365 días sin release. Solo 3 de 74 proyectos (4,1 %) pasan la regla.
- **Sustento:** KPI «Populares sin mantenimiento» = **8**; dispersión (puntos fuera de la zona verde, a la derecha de `U_DIAS`) y tabla filtrada por «Descartar».
- **Valores:** requests-oauthlib 275 636 427 descargas/mes (974 días), pyandoc 825 189 (3 946 d), requests-html 405 681 (2 837 d), args 354 009 (5 313 d), clint 350 742 (4 109 d), records 348 687 (970 d), grequests 319 574 (1 265 d), neon-api 225 770 (677 d).
- **Escenario y filtros:** Base, sin filtros.
- **Limitaciones:** la fecha del último release no equivale a abandono: una librería estable puede no necesitar versiones nuevas. No se dispone de issues, commits ni dependientes.

## Hallazgo 2 · Los paquetes mantenidos casi no aparecen en el ranking de descargas

- **Situación:** 9 proyectos tienen release en el último año; solo 3 están en el top 15 000 (pipenv, tablib, httpbin). Los otros 6 (responder, pytheory, acat-player, em-keyboard, rhymepad, toml2json) están fuera del JSON.
- **Sustento:** filtro «Antigüedad: 91–365 días / ≤ 90 días» combinado con «Sin dato»; barras apiladas por rango.
- **Valores:** los 6 tienen **menos de 63 584 descargas/mes** (cota del último paquete del JSON); responder tiene 14 días sin release. Además, 57 de 74 proyectos (77 %) superan los 3 años sin release (mediana: 3 176 días).
- **Escenario y filtros:** Base; «Sin dato de descargas» = 57 proyectos.
- **Limitaciones:** su descarga real es desconocida (solo se sabe que está bajo la cota). Con `U_DESC ≤ 63 584` el simulador los clasifica *No evaluable* en vez de descartarlos.

## Hallazgo 3 · La lista es sensible al umbral de mantenimiento, no a los duplicados

- **Situación:** pasar `U_DIAS` de 365 a 730 días incorpora a neon-api (puesto 3) y baja httpbin al 4. En el Escenario 2 (neon-api publica un release el 2026-06-01) ocurre lo mismo por cambio de datos. En el Escenario 3, un archivo duplicado de tablib no altera la lista.
- **Sustento:** simulador (original 3 → simulada 4) y comparación de escenarios (dumbbell).
- **Valores:** neon-api 677 → 176 días sin release; tablib 70 → 71 archivos crudos, 1 duplicado eliminado, mismas 3 posiciones.
- **Limitaciones:** los escenarios son variantes independientes, no períodos.

## Acción recomendada

| Qué | Quién | Evidencia |
|---|---|---|
| Priorizar **pipenv → tablib → httpbin** como candidatos de adopción para el siguiente proyecto, y revisar manualmente los 8 «populares sin mantenimiento» (empezando por requests-oauthlib y records, que entrarían con `U_DIAS ≈ 1 000`) para decidir si tienen alternativa o son estables por diseño. | Líder técnico / equipo de desarrollo | KPI Recomendados = 3, KPI Populares sin mantenimiento = 8, tabla de prioridades y simulación U_DIAS = 1 000 (V10). |

## Limitaciones generales

- Análisis **descriptivo**: no se atribuye causalidad entre mantenimiento y adopción.
- Universo reducido: 74 proyectos de un solo autor; no generaliza a todo PyPI.
- `descargas_mes` solo existe para el top 15 000 (sesgo hacia los muy populares).
- «Mantenimiento» se mide con un único proxy (días desde el último release).
- Los datos son una fotografía (corte 2026-11-24; JSON del 2026-11-01).
