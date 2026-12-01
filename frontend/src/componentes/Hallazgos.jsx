import { Tarjeta } from './Basicos.jsx'

// Hallazgos documentados en docs/hallazgos.md (escenario Base, umbrales originales).
// Los valores se verificaron con las consultas de database/validaciones.sql.
export function Hallazgos() {
  return (
    <Tarjeta titulo="Hallazgos y acción recomendada" ancha pregunta="Documentados con el escenario Base y los umbrales originales (descargas ≥ 200 000; ≤ 365 días). Detalle y limitaciones en docs/hallazgos.md.">
      <div className="hallazgos">
        <div><h3>Hallazgo 1 · Muy usados, pero sin release reciente</h3>
          <p>De los 17 proyectos con dato de descargas, <b>8</b> superan las 200 000 descargas/mes pero llevan <b>más de 365 días sin release</b>. El mayor es <b>requests-oauthlib</b> (275,6 M descargas/mes, 974 días). Solo <b>3 de 74</b> proyectos (4,1 %) pasan la regla.</p></div>
        <div><h3>Hallazgo 2 · Lo mantenido no figura en el ranking</h3>
          <p><b>6 proyectos</b> con release en el último año (p. ej. responder, 14 días) no aparecen en el top 15 000 del JSON: tienen <b>menos de 63 584 descargas/mes</b>. Se descartan por adopción baja, pero su dato exacto es desconocido.</p></div>
        <div><h3>Acción recomendada</h3>
          <p>El <b>equipo de desarrollo</b> puede priorizar <b>pipenv → tablib → httpbin</b> como candidatos de adopción, y <b>revisar manualmente</b> los 8 proyectos populares sin release antes de descartarlos. La evidencia es descriptiva: no prueba que la falta de releases implique abandono ni causalidad.</p></div>
      </div>
    </Tarjeta>
  )
}
