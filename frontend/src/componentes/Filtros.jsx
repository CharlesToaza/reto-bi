import { ETIQUETA, limpiarRango } from '../lib/formato.js'

export const NOMBRE_ESC = { base: 'Base', cambia_decision: 'Cambio', duplicado: 'Conservación' }

export function SelectorEscenario({ escenarios, valor, onCambio, id = 'esc' }) {
  return (
    <div className="segmentado" role="group" aria-label="Escenario analizado" id={id}>
      {escenarios.map((e, i) => (
        <button key={e.escenario_id} aria-pressed={valor === e.escenario_id} onClick={() => onCambio(e.escenario_id)} title={e.descripcion}>
          {i + 1} · {NOMBRE_ESC[e.escenario_id] || e.escenario_id}
        </button>
      ))}
    </div>
  )
}

export function BarraFiltros({ meta, escenario, setEscenario, filtros, setFiltros, hayCambios, onReset, onActualizar, actualizando }) {
  const alternar = (k, v) => setFiltros((f) => ({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] }))
  return (
    <div className="filtros">
      <div className="filtros-in" role="search" aria-label="Filtros del panel">
        <div className="campo"><span className="etq">Escenario</span>
          <SelectorEscenario escenarios={meta.escenarios} valor={escenario} onCambio={setEscenario} /></div>
        <div className="campo"><span className="etq">Decisión</span>
          <div className="chips">{meta.estados.map((e) => (
            <button key={e} className="chip" aria-pressed={filtros.estados.includes(e)} onClick={() => alternar('estados', e)}>{ETIQUETA[e]}</button>))}</div></div>
        <div className="campo"><label htmlFor="f-rango">Antigüedad del release</label>
          <select id="f-rango" className="input" value={filtros.rangos[0] || ''} onChange={(e) => setFiltros((f) => ({ ...f, rangos: e.target.value ? [e.target.value] : [], anios: [] }))}>
            <option value="">Todas</option>{meta.rangos.map((r) => <option key={r} value={r}>{limpiarRango(r)}</option>)}</select></div>
        <div className="campo"><label htmlFor="f-dato">Dato de descargas</label>
          <select id="f-dato" className="input" value={filtros.dato} onChange={(e) => setFiltros((f) => ({ ...f, dato: e.target.value }))}>
            <option value="todos">Todos</option><option value="con">Con dato (top 15 000)</option><option value="sin">Sin dato</option></select></div>
        <div className="campo"><label htmlFor="f-q">Buscar proyecto</label>
          <input id="f-q" className="input" type="search" placeholder="p. ej. requests" value={filtros.q} onChange={(e) => setFiltros((f) => ({ ...f, q: e.target.value }))} /></div>
        <span className="espacio" />
        <button className="btn" onClick={onReset} disabled={!hayCambios}>↺ Restablecer todo</button>
        <button className="btn primario" onClick={onActualizar} disabled={actualizando}>{actualizando ? 'Consultando…' : '⟳ Actualizar datos'}</button>
      </div>
    </div>
  )
}

export function FiltrosActivos({ filtros, setFiltros }) {
  const chips = []
  filtros.estados.forEach((e) => chips.push([`Decisión: ${ETIQUETA[e]}`, () => setFiltros((f) => ({ ...f, estados: f.estados.filter((x) => x !== e) }))]))
  if (filtros.dato !== 'todos') chips.push([filtros.dato === 'con' ? 'Con dato de descargas' : 'Sin dato de descargas', () => setFiltros((f) => ({ ...f, dato: 'todos' }))])
  filtros.rangos.forEach((r) => chips.push([`Antigüedad: ${limpiarRango(r)}`, () => setFiltros((f) => ({ ...f, rangos: [] }))]))
  filtros.anios.forEach((a) => chips.push([`Año del release: ${a}`, () => setFiltros((f) => ({ ...f, anios: f.anios.filter((x) => x !== a) }))]))
  if (filtros.q) chips.push([`Nombre contiene “${filtros.q}”`, () => setFiltros((f) => ({ ...f, q: '' }))])
  return (
    <div className="activos" aria-live="polite">
      <b>Filtros activos:</b>
      {chips.length === 0 && <span>ninguno (vista general de los 74 proyectos)</span>}
      {chips.map(([t, quitar]) => <span key={t} className="chip">{t}<button onClick={quitar} aria-label={`Quitar ${t}`}>✕</button></span>)}
    </div>
  )
}
