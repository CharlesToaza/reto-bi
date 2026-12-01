import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from './lib/api.js'
import { fmtInt, fmtCompacto, fmtDec, fmtPct, fmtFecha, fmtFechaHora } from './lib/formato.js'
import { Kpi, Delta } from './componentes/Basicos.jsx'
import { BarraFiltros, FiltrosActivos, NOMBRE_ESC } from './componentes/Filtros.jsx'
import { BarrasEntidades, Dispersion, Composicion, Histograma } from './componentes/Graficos.jsx'
import { Comparacion } from './componentes/Comparacion.jsx'
import { Simulador } from './componentes/Simulador.jsx'
import { TablaDetalle } from './componentes/Tabla.jsx'
import { Detalle } from './componentes/Detalle.jsx'
import { Hallazgos } from './componentes/Hallazgos.jsx'

const FILTROS0 = { estados: [], dato: 'todos', rangos: [], anios: [], q: '' }

export default function App() {
  const [meta, setMeta] = useState(null)
  const [escenario, setEscenario] = useState('base')
  const [uDesc, setUDesc] = useState(null)   // null = umbral original del escenario
  const [uDias, setUDias] = useState(null)
  const [filtros, setFiltros] = useState(FILTROS0)
  const [seleccion, setSeleccion] = useState(null)
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [refresco, setRefresco] = useState(0)
  const [actualizando, setActualizando] = useState(false)
  const simRef = useRef(null)

  // Metadatos (escenarios, listas de filtros, última actualización)
  const cargarMeta = useCallback(() => api.meta().then(setMeta).catch((e) => setError(e.message)), [])
  useEffect(() => { cargarMeta() }, [cargarMeta])

  const estado = useMemo(() => ({ escenario, uDesc, uDias, filtros, refresco }), [escenario, uDesc, uDias, filtros, refresco])

  // Consulta del panel con anulación de peticiones previas y espera corta al mover controles
  useEffect(() => {
    if (!meta) return undefined
    const ac = new AbortController()
    setCargando(true)
    const h = setTimeout(() => {
      api.panel(estado, ac.signal)
        .then((d) => { setDatos(d); setError(null) })
        .catch((e) => { if (e.name !== 'AbortError') setError(e.message) })
        .finally(() => !ac.signal.aborted && setCargando(false))
    }, 160)
    return () => { clearTimeout(h); ac.abort() }
  }, [meta, estado])

  const escActual = meta?.escenarios.find((e) => e.escenario_id === escenario)
  const hayCambios = JSON.stringify(filtros) !== JSON.stringify(FILTROS0) || uDesc !== null || uDias !== null || escenario !== 'base'
  const resetFiltros = () => setFiltros(FILTROS0)
  const resetTodo = () => { setFiltros(FILTROS0); setUDesc(null); setUDias(null); setEscenario('base') }
  const actualizar = async () => {
    setActualizando(true)
    try { await api.actualizar(); await cargarMeta(); setRefresco((n) => n + 1) } catch (e) { setError(e.message) } finally { setActualizando(false) }
  }
  const filtrarDesdeGrafico = (nivel, grupo) => setFiltros((f) => (nivel === 'rango' ? { ...f, rangos: [grupo], anios: [] } : { ...f, anios: [Number(grupo)], rangos: [] }))
  const apiEstado = { escenario, uDesc: datos?.params.u_desc ?? uDesc, uDias: datos?.params.u_dias ?? uDias }

  if (!meta) {
    return (
      <div className="app"><header className="cabecera"><h1>PyPI Decide</h1></header>
        {error ? <div className="error" role="alert"><span>No se pudo conectar con el servidor: {error}</span><button className="btn primario" onClick={() => { setError(null); cargarMeta() }}>Reintentar</button></div>
          : <div className="skeleton" style={{ height: 240 }} role="status" aria-label="Cargando" />}</div>)
  }

  const k = datos?.kpis, ko = datos?.kpis_originales, kb = datos?.kpis_base
  const populares = k?.populares_sin_mantenimiento ?? 0
  return (
    <div className="app">
      <header className="cabecera">
        <div>
          <h1>PyPI Decide · ¿Qué paquetes de Kenneth Reitz conviene adoptar hoy?</h1>
          <p className="sub">Panel táctico para equipos de desarrollo: combina adopción (descargas del último mes, JSON) y mantenimiento (días desde el último release, scraping de PyPI) para priorizar paquetes.</p>
        </div>
        <div className="meta" aria-label="Contexto del análisis">
          <span className="pastilla escenario">Escenario: {NOMBRE_ESC[escenario]}</span>
          {datos?.simulando && <span className="pastilla sim">Simulación activa</span>}
          <span className="pastilla">Datos cargados: <b>{fmtFechaHora(meta.ultima_actualizacion)}</b></span>
          <span className="pastilla">Corte: <b>{fmtFecha(escActual.as_of)}</b></span>
          <span className="pastilla">Descargas al: <b>{escActual.json_actualizado?.slice(0, 10)}</b></span>
        </div>
      </header>

      <BarraFiltros meta={meta} escenario={escenario} setEscenario={setEscenario} filtros={filtros} setFiltros={setFiltros}
        hayCambios={hayCambios} onReset={resetTodo} onActualizar={actualizar} actualizando={actualizando} />
      <FiltrosActivos filtros={filtros} setFiltros={setFiltros} />

      {error && <div className="error" role="alert"><span>⚠ {error}</span><button className="btn primario" onClick={() => { setError(null); setRefresco((n) => n + 1) }}>Reintentar</button></div>}

      {!datos && !error && <div className="skeleton" style={{ height: 320, marginTop: 14 }} role="status" aria-label="Cargando datos" />}

      {datos && (<>
        <div className="resumen" aria-label="Resumen de la situación">
          <div><div className="t">Qué está pasando</div>
            <p><b>{k.recomendados} de {k.evaluados}</b> proyectos ({fmtPct(k.tasa_recomendacion)}) cumplen la regla{datos.simulando ? ' simulada' : ''}.</p></div>
          <div className="atencion"><div className="t">Qué requiere atención</div>
            <p><b>{populares}</b> proyecto(s) muy descargados no se recomiendan por llevar más de {fmtInt(datos.params.u_dias)} días sin release.</p></div>
          <div className="siguiente"><div className="t">Dónde continuar</div>
            <p>Revise la <a href="#tabla">tabla de prioridades</a>, compare <a href="#escenarios">escenarios</a> o <a href="#simulador" onClick={() => simRef.current?.scrollIntoView({ behavior: 'smooth' })}>simule umbrales</a>.</p></div>
        </div>

        <div className="kpis" role="list" aria-label="Indicadores clave">
          <Kpi nombre="Proyectos evaluados" valor={fmtInt(k.evaluados)} ayuda="Proyectos del autor que pasan los filtros activos">
            <span>{fmtInt(k.descartados)} descartados</span></Kpi>
          <Kpi nombre="Recomendados" valor={fmtInt(k.recomendados)} clase="destacado" ayuda="Cumplen adopción y mantenimiento">
            <Delta valor={k.recomendados - ko.recomendados} etiqueta="vs. umbrales originales" />
            {escenario !== 'base' && <Delta valor={k.recomendados - kb.recomendados} etiqueta="vs. Base" />}</Kpi>
          <Kpi nombre="Tasa de recomendación" valor={fmtDec(k.tasa_recomendacion)} unidad="%" ayuda="Recomendados / proyectos evaluados">
            <Delta valor={k.tasa_recomendacion === null || ko.tasa_recomendacion === null ? null : Math.round((k.tasa_recomendacion - ko.tasa_recomendacion) * 10) / 10} etiqueta="vs. originales" formato={(v) => `${fmtDec(v)} pp`} /></Kpi>
          <Kpi nombre="Descargas de recomendados" valor={fmtCompacto(k.descargas_recomendados)} unidad="/mes" ayuda="Suma de descargas del último mes de los recomendados">
            <span>{fmtInt(k.descargas_recomendados)} en total</span></Kpi>
          <Kpi nombre="Populares sin mantenimiento" valor={fmtInt(populares)} clase="riesgo" ayuda="Cumplen adopción pero superan el límite de días sin release">
            <Delta valor={populares - ko.populares_sin_mantenimiento} etiqueta="vs. originales" invertir /></Kpi>
          <Kpi nombre="Mediana de días sin release" valor={fmtInt(Math.round(k.mediana_dias_sin_release ?? 0))} unidad="d" ayuda="Mediana de la antigüedad del último release">
            <span>≈ {fmtDec((k.mediana_dias_sin_release ?? 0) / 365)} años</span></Kpi>
        </div>

        <div className="rejilla">
          <BarrasEntidades datos={datos.barras} uDesc={datos.params.u_desc} cargando={cargando} onSeleccion={setSeleccion} onReset={resetFiltros} />
          <Dispersion datos={datos.dispersion.puntos} sinDato={datos.dispersion.sin_dato} uDesc={datos.params.u_desc} uDias={datos.params.u_dias} cargando={cargando} onSeleccion={setSeleccion} onReset={resetFiltros} />
          <Composicion datos={datos.composicion} cargando={cargando} onFiltrar={filtrarDesdeGrafico} onReset={resetFiltros} />
          <Histograma datos={datos.histograma} uDias={datos.params.u_dias} cargando={cargando} onReset={resetFiltros} />
        </div>

        <div id="escenarios"><Comparacion estado={apiEstado} onSeleccion={setSeleccion} /></div>

        <div id="simulador" ref={simRef}>
          <Simulador meta={meta} escenario={escenario} setEscenario={setEscenario} params={datos.params} original={{ u_desc: escActual.u_desc, u_dias: escActual.u_dias }}
            setUDesc={(v) => setUDesc(v === escActual.u_desc ? null : v)} setUDias={(v) => setUDias(v === escActual.u_dias ? null : v)}
            onReset={() => { setUDesc(null); setUDias(null) }} sim={datos.simulacion} cargando={cargando} onSeleccion={setSeleccion} cotaB={escActual.cota_b} />
        </div>

        <div id="tabla">
          <TablaDetalle filas={datos.tabla} seleccion={seleccion} onSeleccion={setSeleccion} cargando={cargando} onReset={resetFiltros} uDesc={datos.params.u_desc} uDias={datos.params.u_dias} />
        </div>

        <Hallazgos />
        <p className="pie">Fuentes: PyPI (índice <i>simple</i> y perfil del autor, web scraping) y hugovk/top-pypi-packages (JSON). Los escenarios son variantes independientes de los datos, no períodos. Los umbrales simulados no modifican PostgreSQL.</p>
      </>)}

      {seleccion && <Detalle clave={seleccion} estado={apiEstado} onCerrar={() => setSeleccion(null)} />}
    </div>
  )
}
