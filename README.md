# PyPI Decide · Reto BI: del ETL al dashboard decisional

Aplicación web de inteligencia de negocios que convierte los datos del **Reto ETL «dos fuentes, una decisión»** en un panel interactivo para decidir **qué paquetes Python de Kenneth Reitz conviene adoptar**.

- **Autor:** Charles Toaza · **Video de demostración:** `PEGAR_ENLACE_AQUI`
- **Repositorio:** `PEGAR_ENLACE_AQUI`

![Dashboard](screenshots/01-dashboard-completo.png)

## Problema, audiencia y objetivo de negocio

| | |
|---|---|
| **Problema** | Elegir librerías que sean a la vez muy usadas y mantenidas. Las descargas están en un JSON y la fecha del último release en PyPI: ninguna fuente basta por sí sola. |
| **Audiencia** | Equipos de desarrollo y líderes técnicos. |
| **Decisión / alcance** | Seleccionar y priorizar paquetes · táctico. |
| **Frecuencia** | Al iniciar un proyecto o revisar dependencias; revisión mensual. |
| **Regla** | Recomendar si `descargas_mes ≥ 200 000` y `dias_sin_release ≤ 365`; prioridad por descargas ↓. |

Diseño completo, preguntas de negocio y justificación de gráficos: [`docs/diseno.md`](docs/diseno.md).

## Funcionalidades

- **Conexión real a PostgreSQL** desde el servidor (FastAPI); el navegador nunca ve credenciales. Consulta (`GET`) y actualización (`POST /api/actualizar`, botón «Actualizar datos»).
- **6 KPI** con comparación contra umbrales originales y contra el escenario Base ([`docs/indicadores.md`](docs/indicadores.md)).
- **4 gráficos** que responden preguntas distintas: barras ordenadas, dispersión, barras apiladas (por rango o por año) e histograma; más una **tabla de detalle** ordenable y paginada.
- **Interactividad:** selector de escenario, filtros por decisión, antigüedad, dato de descargas y nombre; clic en gráficos y filas → panel de detalle; restablecer todo. Conexión con OLAP (slice, dice, drill-down, roll-up) en `docs/diseno.md`.
- **Comparación de escenarios** (Base vs. Cambio / Conservación): quién entra, sale o cambia de posición y los valores que lo explican.
- **Simulador:** umbrales independientes de adopción y mantenimiento, sobre cualquier escenario, con comparación contra los originales y botón de restablecer. **No modifica PostgreSQL.**
- Estados de carga, error y sin resultados; diseño responsive; escenario, filtros y fechas de actualización siempre visibles.

| Simulador | Comparación de escenarios |
|---|---|
| ![](screenshots/03-simulador.png) | ![](screenshots/07-comparacion-cambio.png) |

Más capturas en [`screenshots/`](screenshots/): detalle, sin resultados, conservación y móvil.

## Arquitectura

```
React + ECharts (frontend)  ──/api──►  FastAPI (backend)  ──►  PostgreSQL
 indicadores, gráficos,                consultas parametrizadas,   escenarios, decision_proyectos,
 filtros, simulador                    solo lectura, fn_clasificar  v_proyectos, fn_clasificar()
```

Stack y justificación (conectividad, facilidad, personalización, mantenibilidad, despliegue): [`docs/diseno.md`](docs/diseno.md#6-arquitectura-y-stack). No se usa ninguna plataforma de BI (Power BI, Streamlit, etc.).

## Estructura del repositorio

```
reto-bi/
├── frontend/            React + Vite + ECharts
├── backend/             FastAPI (app/), validar.py, requirements.txt
├── database/            datos.sql (respaldo completo), 01_esquema.sql, 02_funciones.sql, validaciones.sql
├── etl/                 cargar_datos.py + copias locales de las fuentes del Reto ETL
├── tests/ui_smoke.js    prueba de interfaz con Playwright
├── docs/                diseno.md, wireframe.png, indicadores.md, validaciones.md, hallazgos.md
├── screenshots/
├── docker-compose.yml
├── .env.example
└── README.md
```

## Instalación y ejecución

### Opción A · Docker (recomendada)

```bash
cp .env.example .env          # edite POSTGRES_PASSWORD (y la misma clave dentro de DATABASE_URL si usa la opción B)
docker compose up --build
# abrir http://localhost:8080
```

La primera vez, PostgreSQL ejecuta `database/datos.sql` (tablas, función, vista y los 3 escenarios). Para reiniciar la base: `docker compose down -v`.

### Opción B · Sin Docker

Requisitos: PostgreSQL 14+, Python 3.11+, Node 20+.

```bash
# 1. Base de datos
createuser -P bi && createdb -O bi reto_bi
psql -U bi -d reto_bi -f database/datos.sql

# 2. Backend
cp .env.example .env            # ajuste DATABASE_URL
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000

# 3. Frontend (otra terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173 (reenvía /api al puerto 8000)
```

### Inicializar la base de datos

Dos caminos equivalentes:

1. **Respaldo:** `psql -U bi -d reto_bi -f database/datos.sql` (rápido, es lo que usa Docker).
2. **Reproducir el ETL** desde las copias locales (sin red):
   ```bash
   pip install pandas beautifulsoup4 lxml packaging sqlalchemy psycopg2-binary
   export DATABASE_URL="postgresql+psycopg2://bi:CLAVE@localhost:5432/reto_bi"
   python etl/cargar_datos.py     # verifica además los resultados esperados de los 3 escenarios
   ```

## Validación

```bash
python backend/validar.py                          # 39 comprobaciones SQL independiente vs. API
NODE_PATH=$(npm root -g) node tests/ui_smoke.js    # interfaz en navegador real (requiere npm i -g playwright)
```

Resultados documentados en [`docs/validaciones.md`](docs/validaciones.md) y consultas en [`database/validaciones.sql`](database/validaciones.sql).

## Documentación complementaria

| Documento | Contenido |
|---|---|
| [`docs/diseno.md`](docs/diseno.md) | Audiencia, decisión, preguntas, wireframe, gráficos, OLAP, stack, datos |
| [`docs/wireframe.png`](docs/wireframe.png) | Wireframe inicial |
| [`docs/indicadores.md`](docs/indicadores.md) | Diccionario de KPI |
| [`docs/validaciones.md`](docs/validaciones.md) | Condición, esperado, observado y evidencia |
| [`docs/hallazgos.md`](docs/hallazgos.md) | Hallazgos, acción recomendada y limitaciones |

## Resultados clave (escenario Base)

Recomendados: **pipenv → tablib → httpbin** (3 de 74). Escenario 2: entra neon-api y httpbin baja al puesto 4. Escenario 3: la fila duplicada de tablib se elimina y la lista no cambia.

## Fuentes de datos

PyPI (perfil del autor y índice *simple*, obtenidos por web scraping en el Reto ETL) y [hugovk/top-pypi-packages](https://github.com/hugovk/top-pypi-packages) (JSON). Copias locales en `etl/data/`.
