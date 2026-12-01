# Diseño del dashboard · PyPI Decide

## 1. Definición previa (antes de implementar)

| Elemento | Definición |
|---|---|
| **Audiencia** | Equipos de desarrollo o líderes técnicos que deben elegir librerías Python para un proyecto. |
| **Decisión** | **Seleccionar y priorizar** qué paquetes del autor Kenneth Reitz adoptar: los que combinan *adopción* (descargas del último mes) y *mantenimiento* (días desde el último release). |
| **Alcance** | **Táctico**: apoya una elección de herramientas a mediano plazo; no es un monitor operativo ni una decisión estratégica de portafolio. |
| **Frecuencia** | Consulta puntual al iniciar un proyecto o revisar dependencias, y revisión mensual/trimestral (el JSON de descargas se actualiza mensualmente). |
| **Regla de decisión** (del Reto ETL) | Recomendar si `descargas_mes ≥ 200 000` **y** `dias_sin_release ≤ 365`. Prioridad por descargas ↓ y días ↑. |

### Preguntas de negocio

1. **¿Qué paquetes conviene adoptar hoy y en qué orden?** → KPI «Recomendados», tabla de prioridades, barras ordenadas.
2. **¿La popularidad de un paquete va acompañada de mantenimiento?** → Dispersión descargas vs. días, KPI «Populares sin mantenimiento».
3. **¿Qué tan sensible es la decisión a los datos y a los umbrales?** → Comparación de escenarios y simulador.
4. **¿Qué parte del portafolio está inactiva?** → Composición por antigüedad e histograma de días sin release.

## 2. Wireframe

`docs/wireframe.png` (organización inicial). Cada componente está numerado y responde una pregunta:

| Nº | Componente | Pregunta o función |
|---|---|---|
| 1 | Cabecera | Contexto: problema, escenario activo, simulación activa, fechas de carga, corte y del JSON |
| 2 | Filtros | Slice/dice, restablecer, actualizar |
| 3 | Resumen de tres bloques | Prueba de los 5 segundos: qué ocurre, qué requiere atención, dónde seguir |
| 4 | 6 KPI | Pregunta 1 y 2 |
| 5 | Barras ordenadas | Comparar entidades |
| 6 | Dispersión | Relacionar variables |
| 7 | Barras apiladas | Composición (roll-up / drill-down) |
| 8 | Histograma | Distribución |
| 9 | Comparación de escenarios | Pregunta 3 |
| 10 | Simulador | Pregunta 3 |
| 11 | Tabla de detalle + panel lateral | Drill-down hasta la entidad |
| 12 | Hallazgos y acción | Decisión |

## 3. Justificación de los gráficos

| Gráfico | Necesidad analítica | Por qué esta forma |
|---|---|---|
| Barras horizontales ordenadas (top 15) | Comparar entidades | Magnitud entre categorías; el orden coincide con el criterio de prioridad. Escala **logarítmica** porque el rango va de 63 mil a 275 millones; se rotula el valor en cada barra y el eje indica la escala. |
| Dispersión (días vs. descargas) | Relacionar variables | Son exactamente las dos variables de la regla; los umbrales dibujados forman un cuadrante «cumple» que se mueve al simular. |
| Barras apiladas por rango/año | Composición | Muestra qué parte de cada grupo de antigüedad es recomendable. Cada barra es una población completa; no se mezclan escenarios. |
| Histograma (clases de 365 días) | Distribución | Forma de la antigüedad del portafolio y posición del umbral de mantenimiento. |
| Dumbbell de posiciones (comparación) | Diferencias entre dos variantes | Dos puntos por entidad (Base / Variante) unidos por una línea: si coinciden, se conserva; si se separan, cambia. |
| **No se incluye línea temporal** | — | Los datos solo tienen la fecha del *último* release de cada proyecto, no una serie histórica; los escenarios son variantes, no períodos. Una tendencia sería inventada. |

## 4. Color y accesibilidad

- **Significado fijo en todo el panel:** verde = Recomendar, gris = Descartar, ámbar = No evaluable; azul = Base, naranja = Variante; rojo punteado = umbral.
- El estado nunca depende solo del color: los *badges* llevan icono (✓ ✕ ?) y texto.
- Modo claro/oscuro automático (`prefers-color-scheme`), componentes con foco visible, etiquetas `aria`, tabla navegable con teclado y cierre del detalle con Esc.
- Estados cubiertos: carga (velo «Actualizando…» y *skeleton*), error con «Reintentar», sin resultados con «Restablecer filtros».

## 5. Interacciones y operaciones OLAP

| Operación | Implementación |
|---|---|
| **Slice** | Seleccionar un escenario; fijar un solo filtro (p. ej. «Sin dato de descargas»). |
| **Dice** | Combinar varios filtros (decisión + antigüedad + dato + búsqueda); la zona del cuadrante en la dispersión. |
| **Drill-down** | Rango de antigüedad → año del último release (botón «Por año») → clic en la barra filtra la tabla → clic en una fila abre el detalle del proyecto (con su resultado en los 3 escenarios). |
| **Roll-up** | «Por rango» agrega los años; «Restablecer» vuelve a la vista general de los 74 proyectos; el histograma agrega por clases de 365 días. |

## 6. Arquitectura y stack

```
Navegador (React + ECharts)  ──/api──►  FastAPI (consultas parametrizadas, solo lectura)  ──►  PostgreSQL
        presentación                      procesamiento analítico (fn_clasificar, agregaciones)     datos del ETL
```

| Criterio | Decisión |
|---|---|
| **Conectividad** | FastAPI + `psycopg` (pool) con consultas parametrizadas y transacciones de solo lectura; las credenciales viven solo en variables de entorno del servidor. |
| **Facilidad de desarrollo** | Python es el lenguaje del ETL previo: la lógica de decisión se reutiliza sin reescribirla. React + Vite ofrece recarga inmediata. |
| **Personalización** | Interfaz y CSS propios (sin plantillas de dashboards) y ECharts para gráficos a medida (histograma y *dumbbell* con series `custom`). |
| **Mantenibilidad** | Regla de decisión en **un solo lugar** (`fn_clasificar`, SQL); componentes React pequeños y reutilizables; validación automatizada (`backend/validar.py`, `tests/ui_smoke.js`). |
| **Despliegue** | `docker compose up` levanta PostgreSQL (con carga automática de `datos.sql`), API y nginx que sirve el frontend y reenvía `/api`. También se puede ejecutar sin Docker. |

### Por qué el simulador no toca los datos
`fn_clasificar(escenario, u_desc, u_dias)` es una función SQL `STABLE` que recibe los umbrales como parámetros y devuelve la clasificación recalculada. La API abre las conexiones en modo **solo lectura**, de modo que una simulación no puede escribir en las tablas (verificado en la comprobación V15: misma huella md5 antes y después).

## 7. Datos: tablas, vistas, granularidad

| Objeto | Descripción | Granularidad |
|---|---|---|
| `escenarios` | 3 filas: umbrales originales, fecha de corte, fecha del JSON, `cota_b`, `cargado_en`. | 1 fila por escenario |
| `decision_proyectos` | Datos integrados y decisión del ETL, 74 proyectos × 3 escenarios = 222 filas. | **proyecto × escenario** |
| `v_proyectos` | Tabla anterior + `anio_release` y `rango_antiguedad`. | proyecto × escenario |
| `fn_clasificar()` | Reaplica la regla con umbrales parametrizables. | proyecto (de un escenario) |

**Ajustes para explotación analítica** respecto al ETL: se conservan `descripcion` y `url_ficha`, se guarda `cota_b` (descargas del último paquete del JSON: 63 584) para distinguir *descartar* de *no evaluable* al simular, se registra `cargado_en` y se agregan las dimensiones derivadas de antigüedad.

**Sin dato de descargas ≠ cero:** el JSON solo contiene los 15 000 paquetes más descargados; los 57 proyectos ausentes tienen *menos de 63 584* descargas/mes. Por eso el panel los marca «sin dato» y, si el usuario baja `U_DESC` por debajo de esa cota, pasan a **No evaluable** en lugar de contarse como incumplimiento.
