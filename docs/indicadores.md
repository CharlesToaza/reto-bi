# Diccionario de KPI

Granularidad base: **proyecto × escenario** (`decision_proyectos`). Todos los KPI se calculan sobre el escenario activo, con los umbrales vigentes (originales o simulados) y los filtros activos. «Referencia» indica contra qué se compara.

| # | KPI | Significado | Fórmula | Unidad | Filtros | Referencia | Dirección esperada | Interpretación y acción | Responsable |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Proyectos evaluados** | Tamaño de la población analizada | `COUNT(*)` | proyectos | escenario, decisión, antigüedad, dato, búsqueda | 74 (vista general) | Neutro (contexto) | Verifica sobre cuántos proyectos se calculan el resto de indicadores. | Analista |
| 2 | **Recomendados** | Proyectos que cumplen adopción **y** mantenimiento | `COUNT(*) WHERE descargas_mes ≥ U_DESC AND dias_sin_release ≤ U_DIAS` | proyectos | los de arriba | umbrales originales del escenario y escenario Base | ↑ más opciones válidas | Lista corta de candidatos a adoptar; si cae a 0 hay que revisar umbrales o alternativas. | Líder técnico |
| 3 | **Tasa de recomendación** | Proporción de la población que pasa la regla | `Recomendados / Evaluados × 100` | % | los de arriba | umbrales originales | ↑ (la regla es exigente) | Indica qué tan restrictiva es la regla; un valor muy bajo sugiere revisar umbrales o ampliar el universo de paquetes. | Líder técnico |
| 4 | **Descargas de recomendados** | Alcance de adopción de los elegidos | `SUM(descargas_mes) WHERE decisión = recomendar` | descargas/mes | los de arriba | — | ↑ | Evidencia de madurez comunitaria de la selección. | Líder técnico |
| 5 | **Populares sin mantenimiento** | Riesgo: paquetes muy usados con release antiguo | `COUNT(*) WHERE descargas_mes ≥ U_DESC AND dias_sin_release > U_DIAS` | proyectos | los de arriba | umbrales originales | ↓ menos riesgo | Revisar manualmente (¿alternativa? ¿estable por diseño?) antes de adoptarlos o retirarlos. | Equipo de desarrollo |
| 6 | **Mediana de días sin release** | Antigüedad típica del último release | `PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY dias_sin_release)` | días | los de arriba | `U_DIAS` (365) | ↓ | Si supera con mucho `U_DIAS`, el portafolio está mayormente inactivo. | Analista |

## Variables y definiciones

- `dias_sin_release = fecha_de_corte − fecha del último release` (corte fijo: 2026-11-24).
- `descargas_mes`: descargas del último mes del JSON `top-pypi-packages` (NULL si el proyecto no está en el top 15 000).
- Un proyecto **sin dato** nunca cumple adopción para `U_DESC > 63 584`; con `U_DESC ≤ 63 584` se clasifica **No evaluable**.
- Prioridad: solo para recomendados; orden por `descargas_mes` ↓ y `dias_sin_release` ↑.

Todos los valores de la vista base fueron contrastados con SQL independiente (`docs/validaciones.md`, V01–V06).
