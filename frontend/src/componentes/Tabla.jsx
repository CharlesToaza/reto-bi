import { useMemo, useState } from 'react'
import { Badge, Tarjeta, Vacio } from './Basicos.jsx'
import { fmtInt, fmtFecha, MOTIVO } from '../lib/formato.js'

const COLS = [
  ['prioridad', 'Prioridad', true], ['proyecto', 'Proyecto'], ['decision', 'Decisión'], ['descargas_mes', 'Descargas/mes', true],
  ['dias_sin_release', 'Días sin release', true], ['ultimo_release', 'Último release'], ['n_versiones', 'Versiones', true], ['motivo', 'Motivo'],
]
const POR_PAGINA = 15

export function TablaDetalle({ filas, seleccion, onSeleccion, cargando, onReset, uDesc, uDias }) {
  const [orden, setOrden] = useState({ col: 'prioridad', asc: true })
  const [pag, setPag] = useState(0)
  const ordenadas = useMemo(() => {
    const { col, asc } = orden
    return [...filas].sort((a, b) => {
      const x = a[col], y = b[col]
      if (x === null || x === undefined) return 1          // los nulos siempre al final
      if (y === null || y === undefined) return -1
      return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1)
    })
  }, [filas, orden])
  const paginas = Math.max(1, Math.ceil(ordenadas.length / POR_PAGINA))
  const p = Math.min(pag, paginas - 1)
  const visibles = ordenadas.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA)
  const clic = (c) => { setOrden((o) => ({ col: c, asc: o.col === c ? !o.asc : true })); setPag(0) }
  return (
    <Tarjeta titulo="Detalle de proyectos y prioridad" pregunta={`Entidades evaluadas con sus indicadores y clasificación · regla: descargas ≥ ${fmtInt(uDesc)} y ≤ ${fmtInt(uDias)} días sin release`} cargando={cargando} ancha olap="Drill-down">
      {filas.length === 0 ? <Vacio onReset={onReset} /> : (
        <>
          <div className="tabla-wrap">
            <table>
              <thead><tr>{COLS.map(([c, t, num]) => (
                <th key={c} className={num ? 'num' : ''} aria-sort={orden.col === c ? (orden.asc ? 'ascending' : 'descending') : 'none'}>
                  <button onClick={() => clic(c)}>{t}{orden.col === c ? (orden.asc ? ' ▲' : ' ▼') : ''}</button></th>))}</tr></thead>
              <tbody>{visibles.map((f) => (
                <tr key={f.clave} className={`fila ${seleccion === f.clave ? 'sel' : ''}`} tabIndex={0} onClick={() => onSeleccion(f.clave)} onKeyDown={(e) => e.key === 'Enter' && onSeleccion(f.clave)}>
                  <td className="num">{f.prioridad ?? '—'}</td>
                  <td><b>{f.proyecto}</b></td>
                  <td><Badge decision={f.decision} /></td>
                  <td className="num">{f.descargas_mes === null ? <span title="Fuera del top 15 000 del JSON">sin dato</span> : fmtInt(f.descargas_mes)}</td>
                  <td className="num">{fmtInt(f.dias_sin_release)}</td>
                  <td>{fmtFecha(f.ultimo_release)}</td>
                  <td className="num">{fmtInt(f.n_versiones)}</td>
                  <td>{MOTIVO[f.motivo] || f.motivo}</td>
                </tr>))}</tbody>
            </table>
          </div>
          <div className="pie-tabla">
            <span>{fmtInt(ordenadas.length)} proyecto(s) · página {p + 1} de {paginas} · clic en una fila para ver el detalle</span>
            <span><button className="btn" disabled={p === 0} onClick={() => setPag(p - 1)}>← Anterior</button>{' '}
              <button className="btn" disabled={p >= paginas - 1} onClick={() => setPag(p + 1)}>Siguiente →</button></span>
          </div>
        </>)}
    </Tarjeta>
  )
}
