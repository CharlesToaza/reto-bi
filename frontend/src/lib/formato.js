const n0 = new Intl.NumberFormat('es-EC')
const compacto = new Intl.NumberFormat('es-EC', { notation: 'compact', maximumFractionDigits: 1 })
const n1 = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 })

export const fmtInt = (v) => (v === null || v === undefined ? '—' : n0.format(v))
export const fmtCompacto = (v) => (v === null || v === undefined ? '—' : compacto.format(v))
export const fmtDec = (v) => (v === null || v === undefined ? '—' : n1.format(v))
export const fmtPct = (v) => (v === null || v === undefined ? '—' : `${n1.format(v)} %`)
export const fmtDias = (v) => (v === null || v === undefined ? '—' : `${n0.format(Math.round(v))} d`)
export const fmtFecha = (v) => (v ? new Date(v.length === 10 ? v + 'T12:00:00' : v).toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')
export const fmtFechaHora = (v) => (v ? new Date(v).toLocaleString('es-EC', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—')

export const ETIQUETA = { recomendar: 'Recomendar', descartar: 'Descartar', no_evaluable: 'No evaluable' }
export const ICONO = { recomendar: '✓', descartar: '✕', no_evaluable: '?' }
export const MOTIVO = {
  cumple_ambos: 'Cumple adopción y mantenimiento',
  pocas_descargas: 'Pocas descargas',
  sin_mantenimiento: 'Sin mantenimiento reciente',
  pocas_descargas_y_sin_mantenimiento: 'Pocas descargas y sin mantenimiento',
  sin_dato_de_descargas: 'Sin dato de descargas',
}
export const CAMPO = {
  decision: 'Decisión', prioridad: 'Prioridad', dias_sin_release: 'Días sin release', descargas_mes: 'Descargas/mes',
  n_archivos_crudo: 'Archivos (crudo)', n_archivos: 'Archivos (limpio)', n_duplicados: 'Duplicados', n_versiones: 'Versiones',
}
export const limpiarRango = (r) => (r ? r.replace(/^\d\.\s*/, '') : r)
