import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { Badge } from './Basicos.jsx'
import { fmtInt, fmtFecha, MOTIVO } from '../lib/formato.js'
import { NOMBRE_ESC } from './Filtros.jsx'

export function Detalle({ clave, estado, onCerrar }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState(null)
  useEffect(() => {
    const ac = new AbortController(); setD(null); setErr(null)
    api.proyecto(clave, estado, ac.signal).then(setD).catch((e) => e.name !== 'AbortError' && setErr(e.message))
    return () => ac.abort()
  }, [clave, estado.escenario, estado.uDesc, estado.uDias])
  useEffect(() => { const f = (e) => e.key === 'Escape' && onCerrar(); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [onCerrar])

  const p = d?.proyecto, u = d?.umbrales
  return (
    <>
      <div className="fondo-detalle" onClick={onCerrar} />
      <aside className="detalle" role="dialog" aria-modal="true" aria-label={`Detalle de ${clave}`}>
        <button className="btn cerrar" onClick={onCerrar} autoFocus>Cerrar ✕</button>
        {err && <div className="error">{err}</div>}
        {!d && !err && <div className="skeleton" style={{ height: 220 }} />}
        {p && (<>
          <h2>{p.proyecto}</h2>
          <p style={{ color: 'var(--texto-2)', margin: '4px 0 10px' }}>{p.descripcion}</p>
          <Badge decision={p.decision} /> {p.prioridad && <b> · Prioridad {p.prioridad}</b>}
          <p className="nota" style={{ marginTop: 6 }}>{MOTIVO[p.motivo]}</p>
          <div className={`cumple ${p.cumple_descargas ? 'si' : 'no'}`}><b>{p.cumple_descargas ? '✓' : '✕'} Adopción</b>
            <span>{p.descargas_mes === null ? `Sin dato de descargas (menos que el último del top 15 000). Umbral: ≥ ${fmtInt(u.u_desc)}.`
              : `${fmtInt(p.descargas_mes)} descargas/mes ${p.cumple_descargas ? '≥' : '<'} ${fmtInt(u.u_desc)} (${p.cumple_descargas ? '+' : '−'}${fmtInt(Math.abs(p.descargas_mes - u.u_desc))})`}</span></div>
          <div className={`cumple ${p.cumple_mantenimiento ? 'si' : 'no'}`}><b>{p.cumple_mantenimiento ? '✓' : '✕'} Mantenimiento</b>
            <span>{fmtInt(p.dias_sin_release)} días sin release {p.cumple_mantenimiento ? '≤' : '>'} {fmtInt(u.u_dias)} ({p.cumple_mantenimiento ? 'faltan' : 'exceden'} {fmtInt(Math.abs(u.u_dias - p.dias_sin_release))} días)</span></div>
          <dl className="datos">
            <dt>Último release</dt><dd>{fmtFecha(p.ultimo_release)}</dd>
            <dt>Versiones publicadas</dt><dd>{fmtInt(p.n_versiones)}</dd>
            <dt>Archivos (crudo → limpio)</dt><dd>{fmtInt(p.n_archivos_crudo)} → {fmtInt(p.n_archivos)}{p.n_duplicados > 0 ? ` (${p.n_duplicados} duplicado)` : ''}</dd>
            <dt>Ficha en PyPI</dt><dd><a href={p.url_ficha} target="_blank" rel="noreferrer">{p.url_ficha}</a></dd>
          </dl>
          <h3 style={{ fontSize: 13, marginTop: 14 }}>Resultado en cada escenario (mismos umbrales)</h3>
          <div className="tabla-wrap"><table><thead><tr><th>Escenario</th><th>Decisión</th><th className="num">Prioridad</th><th className="num">Días sin release</th></tr></thead>
            <tbody>{d.por_escenario.map((e) => (<tr key={e.escenario_id} className={e.escenario_id === estado.escenario ? 'sel' : ''}>
              <td>{NOMBRE_ESC[e.escenario_id]}</td><td><Badge decision={e.decision} /></td><td className="num">{e.prioridad ?? '—'}</td><td className="num">{fmtInt(e.dias_sin_release)}</td></tr>))}</tbody></table></div>
        </>)}
      </aside>
    </>
  )
}
