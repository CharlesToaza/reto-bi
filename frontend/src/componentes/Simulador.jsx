import { Tarjeta, Badge } from './Basicos.jsx'
import { SelectorEscenario } from './Filtros.jsx'
import { fmtInt } from '../lib/formato.js'

// Slider logarítmico para descargas: 10 000 … ~316 000 000
const aPos = (v) => Math.round(((Math.log10(Math.max(v, 1e4)) - 4) / 4.5) * 1000)
const dePos = (p) => { const v = 10 ** (4 + (p / 1000) * 4.5); const paso = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / paso) * paso }

export function Simulador({ meta, escenario, setEscenario, params, original, setUDesc, setUDias, onReset, sim, cargando, onSeleccion, cotaB }) {
  const cambio = params.u_desc !== original.u_desc || params.u_dias !== original.u_dias
  const dif = sim.simulada.recomendados - sim.original.recomendados
  const Lista = ({ filas, signo, clase, texto }) => filas.map((r) => (
    <li key={r.clave}><span className={clase} aria-hidden="true">{signo}</span>
      <button onClick={() => onSeleccion(r.clave)}>{r.proyecto}</button><span>{texto(r)}</span></li>))
  const nada = !sim.entran.length && !sim.salen.length && !sim.cambian_posicion.length
  return (
    <Tarjeta titulo="Simulador de decisiones" pregunta="¿Qué pasaría si exigimos más o menos adopción o mantenimiento? Los umbrales son parámetros de análisis: no modifican PostgreSQL." cargando={cargando} ancha olap="Dice">
      <div className="sim-grid">
        <div>
          <div className="control"><span className="etq" style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--texto-2)' }}>Escenario sobre el que se simula</span>
            <SelectorEscenario escenarios={meta.escenarios} valor={escenario} onCambio={setEscenario} id="esc-sim" /></div>
          <div className="control">
            <label htmlFor="s-desc"><b>Adopción mínima</b> · descargas/mes (U_DESC)</label>
            <div className="fila">
              <input id="s-desc" type="range" min="0" max="1000" value={aPos(params.u_desc)} onChange={(e) => setUDesc(dePos(+e.target.value))} aria-label="Umbral de descargas (escala logarítmica)" />
              <input className="input num" type="number" min="0" step="1000" value={params.u_desc} onChange={(e) => setUDesc(Math.max(0, Math.round(+e.target.value || 0)))} aria-label="Valor de U_DESC" />
            </div>
            <span className="orig">Original: {fmtInt(original.u_desc)} · el último paquete del JSON tiene {fmtInt(cotaB)}</span>
          </div>
          <div className="control">
            <label htmlFor="s-dias"><b>Mantenimiento máximo</b> · días sin release (U_DIAS)</label>
            <div className="fila">
              <input id="s-dias" type="range" min="0" max="6000" step="5" value={Math.min(params.u_dias, 6000)} onChange={(e) => setUDias(+e.target.value)} aria-label="Umbral de días sin release" />
              <input className="input num" type="number" min="0" step="5" value={params.u_dias} onChange={(e) => setUDias(Math.max(0, Math.round(+e.target.value || 0)))} aria-label="Valor de U_DIAS" />
            </div>
            <span className="orig">Original: {fmtInt(original.u_dias)} días</span>
          </div>
          <button className="btn" onClick={onReset} disabled={!cambio}>↺ Restablecer valores originales</button>
        </div>
        <div>
          <div className="contador">
            <div><div className="e">Selección original</div><div className="n">{sim.original.recomendados}</div><div className="orig" style={{ fontSize: 12, color: 'var(--texto-2)' }}>≥ {fmtInt(original.u_desc)} · ≤ {fmtInt(original.u_dias)} d</div></div>
            <div className="sim"><div className="e">Selección simulada</div><div className="n">{sim.simulada.recomendados}{dif !== 0 && <small style={{ fontSize: 14, marginLeft: 6, color: dif > 0 ? 'var(--c-recomendar)' : 'var(--c-umbral)' }}>{dif > 0 ? '+' : '−'}{Math.abs(dif)}</small>}</div><div className="orig" style={{ fontSize: 12, color: 'var(--texto-2)' }}>≥ {fmtInt(params.u_desc)} · ≤ {fmtInt(params.u_dias)} d</div></div>
          </div>
          {sim.simulada.no_evaluables > 0 && <p className="aviso">⚠ {sim.simulada.no_evaluables} proyectos sin dato de descargas quedan como <Badge decision="no_evaluable" />: con U_DESC ≤ {fmtInt(cotaB)} podrían cumplir y el JSON no permite saberlo.</p>}
          {!cambio && <p className="nota">Mueva los controles para simular. Hoy la simulación coincide con el resultado original.</p>}
        </div>
        <div>
          <h3 style={{ fontSize: 13, marginBottom: 6 }}>Cambios frente a los umbrales originales</h3>
          {nada ? <p className="nota">Sin cambios: se mantiene la misma lista y el mismo orden.</p> : (
            <ul className="lista-cambios" aria-live="polite">
              <Lista filas={sim.entran} signo="+" clase="mas" texto={(r) => ` entra (prioridad ${r.prioridad_simulada})`} />
              <Lista filas={sim.salen} signo="−" clase="menos" texto={() => ' deja de cumplir la regla'} />
              <Lista filas={sim.cambian_posicion} signo="↕" clase="mov" texto={(r) => ` pasa del puesto ${r.prioridad_original} al ${r.prioridad_simulada}`} />
            </ul>)}
        </div>
      </div>
    </Tarjeta>
  )
}
