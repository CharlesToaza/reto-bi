import { ETIQUETA, ICONO } from '../lib/formato.js'

export const Badge = ({ decision }) => (
  <span className={`badge ${decision}`}><span aria-hidden="true">{ICONO[decision]}</span>{ETIQUETA[decision] || decision}</span>
)

export function Kpi({ nombre, valor, unidad, clase = '', children, ayuda }) {
  return (
    <div className={`kpi ${clase}`} title={ayuda}>
      <div className="nombre">{nombre}</div>
      <div className="valor">{valor}{unidad && <span className="unidad">{unidad}</span>}</div>
      {children && <div className="delta">{children}</div>}
    </div>
  )
}

export function Delta({ valor, etiqueta, invertir = false, formato = (v) => v }) {
  if (valor === null || valor === undefined) return null
  if (valor === 0) return <span>{etiqueta}: sin cambio</span>
  const bueno = invertir ? valor < 0 : valor > 0
  return <span>{etiqueta}: <span className={bueno ? 'pos' : 'neg'}>{valor > 0 ? '+' : '−'}{formato(Math.abs(valor))}</span></span>
}

export function Tarjeta({ titulo, pregunta, olap, cargando, ancha, children, acciones }) {
  return (
    <section className={`tarjeta ${ancha ? 'ancha' : ''}`} aria-label={titulo}>
      <div className="cab">
        <div>
          <h2>{titulo}{olap && <span className="etiqueta-olap" title="Operación OLAP asociada">{olap}</span>}</h2>
          {pregunta && <p className="pregunta">{pregunta}</p>}
        </div>
        {acciones}
      </div>
      {cargando && <div className="velo" role="status">Actualizando…</div>}
      {children}
    </section>
  )
}

export const Vacio = ({ onReset }) => (
  <div className="vacio" role="status">
    <div><b>Sin resultados</b><br />Ningún proyecto cumple la combinación de filtros activa.</div>
    {onReset && <button className="btn primario" onClick={onReset}>Restablecer filtros</button>}
  </div>
)

export const Leyenda = ({ items }) => (
  <div className="leyenda">{items.map(([c, t]) => <span key={t}><i style={{ background: c }} />{t}</span>)}</div>
)
