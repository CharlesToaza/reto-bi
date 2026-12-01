import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { useGrafico, ejeBase, tooltipBase } from '../lib/graficos.js'
import { Tarjeta, Badge } from './Basicos.jsx'
import { CAMPO, ETIQUETA, fmtInt } from '../lib/formato.js'

const VARIANTES = [['cambia_decision', 'Base vs. Cambio que altera la decisión'], ['duplicado', 'Base vs. Cambio que conserva la decisión']]
const valor = (campo, v) => (v === null || v === undefined ? '—' : campo === 'decision' ? ETIQUETA[v] : fmtInt(v))

export function Comparacion({ estado, onSeleccion }) {
  const [variante, setVariante] = useState('cambia_decision')
  const [comp, setComp] = useState(null)
  const [resumen, setResumen] = useState(null)
  const [err, setErr] = useState(null)
  const [cargando, setCargando] = useState(true)
  useEffect(() => {
    const ac = new AbortController(); setCargando(true); setErr(null)
    Promise.all([api.comparacion(variante, estado, ac.signal), api.resumen(estado, ac.signal)])
      .then(([c, r]) => { setComp(c); setResumen(r) }).catch((e) => e.name !== 'AbortError' && setErr(e.message)).finally(() => setCargando(false))
    return () => ac.abort()
  }, [variante, estado.uDesc, estado.uDias, estado.refresco])

  const ents = comp?.entidades || []
  const maxP = Math.max(1, ...ents.flatMap((e) => [e.b_prioridad, e.v_prioridad].filter(Boolean)))
  const FUERA = maxP + 1
  const px = (p) => p ?? FUERA
  const ref = useGrafico((t) => ({
    aria: { enabled: true }, animationDuration: 300,
    grid: { left: 8, right: 28, top: 34, bottom: 44, containLabel: true },
    legend: { data: ['Base', 'Variante'], top: 0, textStyle: { color: t.texto2 } },
    tooltip: { ...tooltipBase(t), trigger: 'item', formatter: (p) => { const e = ents[p.data[1]]; const esBase = p.seriesName === 'Base'
      return `<b>${e.proyecto}</b> · ${p.seriesName}<br/>${esBase ? ETIQUETA[e.b_decision] : ETIQUETA[e.v_decision]}${(esBase ? e.b_prioridad : e.v_prioridad) ? ` · puesto ${esBase ? e.b_prioridad : e.v_prioridad}` : ''}` } },
    xAxis: { type: 'value', min: 0, max: FUERA + 0.5, interval: 1, ...ejeBase(t), splitLine: { lineStyle: { color: t.linea, opacity: 0.5 } },
      axisLabel: { color: t.texto2, fontSize: 11, formatter: (v) => (v === FUERA ? 'Fuera' : Number.isInteger(v) && v >= 1 ? `#${v}` : '') }, name: 'Puesto en la lista de recomendados', nameLocation: 'middle', nameGap: 28 },
    yAxis: { type: 'category', inverse: true, data: ents.map((e) => e.proyecto), ...ejeBase(t), splitLine: { show: false }, axisLabel: { color: t.texto, fontSize: 11 } },
    series: [
      { type: 'custom', silent: true, z: 1, data: ents.map((e, i) => [px(e.b_prioridad), px(e.v_prioridad), i]), tooltip: { show: false },
        renderItem: (_, api) => { const a = api.coord([api.value(0), api.value(2)]); const b = api.coord([api.value(1), api.value(2)])
          return { type: 'line', shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, style: { stroke: t.texto2, lineWidth: 2, opacity: 0.5 } } } },
      { name: 'Base', type: 'scatter', z: 2, symbolSize: 20, data: ents.map((e, i) => [px(e.b_prioridad), i]), itemStyle: { color: 'transparent', borderColor: t.base, borderWidth: 3 } },
      { name: 'Variante', type: 'scatter', z: 3, symbolSize: 10, data: ents.map((e, i) => [px(e.v_prioridad), i]), itemStyle: { color: t.variante } },
    ],
  }), [comp], (p) => p.componentType === 'series' && p.data && ents[p.data[1]] && onSeleccion(ents[p.data[1]].clave))

  return (
    <Tarjeta titulo="Comparación de escenarios" ancha cargando={cargando}
      pregunta="¿Qué entidades entran, salen o cambian de posición respecto al escenario base? Los escenarios son variantes independientes de los datos: no son períodos y no se suman."
      acciones={<div className="segmentado" role="group" aria-label="Variante a comparar">{VARIANTES.map(([k, t]) => <button key={k} aria-pressed={variante === k} onClick={() => setVariante(k)}>{t}</button>)}</div>}>
      {err && <div className="error">No se pudo cargar la comparación: {err}</div>}
      {resumen && (
        <div className="tabla-wrap"><table><thead><tr><th>Escenario</th><th className="num">Proyectos</th><th className="num">Recomendados</th><th className="num">Duplicados detectados</th><th className="num">Archivos crudo → limpio</th><th>Lista priorizada</th></tr></thead>
          <tbody>{resumen.map((r) => (<tr key={r.escenario_id} className={r.escenario_id === variante ? 'sel' : ''}>
            <td>{r.descripcion}</td><td className="num">{r.proyectos}</td><td className="num">{r.recomendados}</td><td className="num">{r.duplicados_detectados}</td>
            <td className="num">{fmtInt(r.archivos_crudos)} → {fmtInt(r.archivos_limpios)}</td><td>{r.lista}</td></tr>))}</tbody></table></div>)}
      {comp && (
        <>
          <div className={`veredicto ${comp.decision_conservada ? 'igual' : 'cambia'}`} role="status">
            {comp.decision_conservada
              ? <>✓ <b>La decisión se conserva:</b> misma lista y mismo orden que en Base. Los datos de entrada sí cambiaron (ver diferencias), pero la limpieza evita que afecten el resultado.</>
              : <>⚠ <b>La decisión cambia.</b> {comp.entran.length > 0 && <>Entran: <b>{comp.entran.join(', ')}</b>. </>}{comp.salen.length > 0 && <>Salen: <b>{comp.salen.join(', ')}</b>. </>}
                {comp.cambian_posicion.length > 0 && <>Cambian de posición: {comp.cambian_posicion.map((c) => <b key={c.proyecto}>{c.proyecto} (#{c.antes} → #{c.despues}) </b>)}</>}</>}
          </div>
          <div className="dos-col">
            <div><div ref={ref} className="grafico" style={{ height: 100 + ents.length * 44 }} role="img" aria-label="Posición de cada proyecto en base y en la variante" />
              <p className="nota">Círculo vacío = Base; punto lleno = Variante. Si ambos coinciden, la entidad conserva su posición.</p></div>
            <div>
              <h3 style={{ fontSize: 13 }}>Valores que explican las diferencias</h3>
              {comp.diferencias.length === 0 ? <p className="nota">No hay diferencias en ninguna de las columnas comparadas.</p> : (
                <div className="tabla-wrap"><table><thead><tr><th>Proyecto</th><th>Campo</th><th className="num">Base</th><th className="num">Variante</th></tr></thead>
                  <tbody>{comp.diferencias.map((d, i) => (<tr key={i}><td><b>{d.proyecto}</b></td><td>{CAMPO[d.campo]}</td><td className="num">{valor(d.campo, d.base)}</td><td className="num dif-antes">{valor(d.campo, d.variante)}</td></tr>))}</tbody></table></div>)}
              <p className="nota">Umbrales aplicados a ambos escenarios: descargas ≥ {fmtInt(comp.umbrales.u_desc)} y ≤ {fmtInt(comp.umbrales.u_dias)} días sin release.</p>
            </div>
          </div>
        </>)}
    </Tarjeta>
  )
}
