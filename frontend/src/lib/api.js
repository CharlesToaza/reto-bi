// Cliente de la API. El frontend solo conoce rutas relativas /api: nunca credenciales de la base.
async function pedir(url, opciones = {}) {
  const r = await fetch(url, opciones)
  if (!r.ok) {
    let detalle = `Error ${r.status}`
    try { detalle = (await r.json()).detalle || detalle } catch { /* sin cuerpo JSON */ }
    throw new Error(detalle)
  }
  return r.json()
}

const qs = (o) => {
  const p = new URLSearchParams()
  Object.entries(o).forEach(([k, v]) => { if (v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)) p.set(k, Array.isArray(v) ? v.join(',') : v) })
  return p.toString()
}

export const api = {
  meta: (signal) => pedir('/api/meta', { signal }),
  actualizar: () => pedir('/api/actualizar', { method: 'POST' }),
  panel: (s, signal) => pedir('/api/panel?' + qs({
    escenario: s.escenario, u_desc: s.uDesc, u_dias: s.uDias,
    estado: s.filtros.estados, dato: s.filtros.dato, rango: s.filtros.rangos, anio: s.filtros.anios, buscar: s.filtros.q,
  }), { signal }),
  comparacion: (variante, s, signal) => pedir('/api/comparacion?' + qs({ base: 'base', variante, u_desc: s.uDesc, u_dias: s.uDias }), { signal }),
  resumen: (s, signal) => pedir('/api/escenarios/resumen?' + qs({ u_desc: s.uDesc, u_dias: s.uDias }), { signal }),
  proyecto: (clave, s, signal) => pedir(`/api/proyecto/${encodeURIComponent(clave)}?` + qs({ escenario: s.escenario, u_desc: s.uDesc, u_dias: s.uDias }), { signal }),
}
