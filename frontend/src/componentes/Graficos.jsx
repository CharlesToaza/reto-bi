import { useState } from 'react'
import { useGrafico, colorDecision, ejeBase, tooltipBase } from '../lib/graficos.js'
import { ETIQUETA, fmtInt, fmtCompacto, limpiarRango } from '../lib/formato.js'
import { Tarjeta, Leyenda, Vacio } from './Basicos.jsx'

const DECISIONES = ['recomendar', 'descartar', 'no_evaluable']

/* 1 · Comparar entidades: barras ordenadas por descargas (escala log) */
export function BarrasEntidades({ datos, uDesc, cargando, onSeleccion, onReset }) {
  const filas = [...datos].reverse()
  const ref = useGrafico((t) => ({
    aria: { enabled: true }, animationDuration: 300,
    grid: { left: 8, right: 60, top: 24, bottom: 34, containLabel: true },
    tooltip: { ...tooltipBase(t), trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (ps) => { const d = filas[ps[0].dataIndex]; return `<b>${d.proyecto}</b><br/>${fmtInt(d.descargas_mes)} descargas/mes<br/>${fmtInt(d.dias_sin_release)} días sin release<br/>${ETIQUETA[d.decision]}${d.prioridad ? ` · prioridad ${d.prioridad}` : ''}` } },
    xAxis: { type: 'log', min: 10000, ...ejeBase(t), axisLabel: { color: t.texto2, fontSize: 11, formatter: (v) => fmtCompacto(v) },
      name: 'Descargas del último mes (escala log)', nameLocation: 'middle', nameGap: 26 },
    yAxis: { type: 'category', data: filas.map((d) => d.proyecto), ...ejeBase(t), splitLine: { show: false }, axisLabel: { color: t.texto, fontSize: 11 } },
    series: [{
      type: 'bar', barMaxWidth: 16, data: filas.map((d) => ({ value: d.descargas_mes, itemStyle: { color: colorDecision(t)[d.decision], borderRadius: [0, 4, 4, 0] } })),
      label: { show: true, position: 'right', color: t.texto2, fontSize: 10.5, formatter: (p) => fmtCompacto(p.value) },
      markLine: { symbol: 'none', silent: true, lineStyle: { color: t.umbral, type: 'dashed', width: 1.5 },
        label: { formatter: 'U_DESC', color: t.umbral, position: 'end', fontSize: 10.5 }, data: [{ xAxis: uDesc }] },
    }],
  }), [datos, uDesc], (p) => p.componentType === 'series' && onSeleccion(filas[p.dataIndex].clave))
  return (
    <Tarjeta titulo="¿Qué proyectos concentran la adopción?" pregunta="Comparar entidades · top 15 por descargas del último mes (solo proyectos con dato en el JSON)" cargando={cargando} olap="Slice / Dice">
      {datos.length ? <div ref={ref} className="grafico alto" role="img" aria-label="Barras ordenadas de descargas por proyecto" /> : <Vacio onReset={onReset} />}
      <Leyenda items={[['var(--c-recomendar)', 'Recomendar'], ['var(--c-descartar)', 'Descartar'], ['var(--c-noeval)', 'No evaluable']]} />
      <p className="nota">Clic en una barra para ver el detalle del proyecto. La línea punteada es el umbral de adopción vigente.</p>
    </Tarjeta>
  )
}

/* 2 · Relacionar variables: descargas vs. días sin release */
export function Dispersion({ datos, sinDato, uDesc, uDias, cargando, onSeleccion, onReset }) {
  const ref = useGrafico((t) => {
    const maxX = Math.ceil(Math.max(1000, uDias, ...datos.map((d) => d.dias_sin_release)) * 1.05 / 500) * 500
    const maxY = 10 ** Math.ceil(Math.log10(Math.max(1e6, uDesc, ...datos.map((d) => d.descargas_mes))))
    return {
      aria: { enabled: true }, animationDuration: 300,
      grid: { left: 8, right: 16, top: 16, bottom: 30, containLabel: true },
      tooltip: { ...tooltipBase(t), trigger: 'item',
        formatter: (p) => { const d = p.data.d; return `<b>${d.proyecto}</b><br/>${fmtInt(d.descargas_mes)} descargas/mes<br/>${fmtInt(d.dias_sin_release)} días sin release<br/>${ETIQUETA[d.decision]}` } },
      xAxis: { type: 'value', min: 0, max: maxX, ...ejeBase(t), name: 'Días desde el último release', nameLocation: 'middle', nameGap: 26 },
      yAxis: { type: 'log', min: 10000, max: maxY, ...ejeBase(t), axisLabel: { color: t.texto2, fontSize: 11, formatter: (v) => fmtCompacto(v) } },
      series: [{
        type: 'scatter', symbolSize: 11,
        data: datos.map((d) => ({ value: [d.dias_sin_release, d.descargas_mes], d, itemStyle: { color: colorDecision(t)[d.decision], borderColor: t.superficie, borderWidth: 2 } })),
        label: { show: true, position: (p) => ({ 1: 'top', 2: 'bottom' }[p.data.d.prioridad] || 'right'), color: t.texto, fontSize: 10.5, formatter: (p) => (p.data.d.decision === 'recomendar' ? p.data.d.proyecto : '') },
        markArea: { silent: true, itemStyle: { color: t.recomendar, opacity: 0.1 }, data: [[{ xAxis: 0, yAxis: uDesc }, { xAxis: uDias, yAxis: maxY }]] },
        markLine: { symbol: 'none', silent: true, lineStyle: { color: t.umbral, type: 'dashed', width: 1.5 }, label: { color: t.umbral, fontSize: 10.5 },
          data: [{ xAxis: uDias, label: { formatter: 'U_DIAS', position: 'end' } }, { yAxis: uDesc, label: { formatter: 'U_DESC', position: 'insideEndTop' } }] },
      }],
    }
  }, [datos, uDesc, uDias], (p) => p.componentType === 'series' && onSeleccion(p.data.d.clave))
  return (
    <Tarjeta titulo="¿La adopción y el mantenimiento van juntos?" pregunta="Relacionar variables · cada punto es un proyecto; la zona verde cumple la regla" cargando={cargando} olap="Dice">
      {datos.length ? <div ref={ref} className="grafico alto" role="img" aria-label="Dispersión de descargas contra días sin release" /> : <Vacio onReset={onReset} />}
      <Leyenda items={[['var(--c-recomendar)', 'Recomendar'], ['var(--c-descartar)', 'Descartar'], ['var(--c-noeval)', 'No evaluable']]} />
      <p className="nota">{sinDato > 0 ? `${sinDato} proyecto(s) sin dato de descargas no se grafican (están fuera del top 15 000 del JSON).` : 'Todos los proyectos filtrados tienen dato de descargas.'}</p>
    </Tarjeta>
  )
}

/* 3 · Composición: barras apiladas por decisión; roll-up (rango) ↔ drill-down (año) */
export function Composicion({ datos, cargando, onFiltrar, onReset }) {
  const [nivel, setNivel] = useState('rango')
  const filas = datos[nivel]
  const grupos = [...new Set(filas.map((f) => f.grupo))].sort()
  const serie = (dec) => grupos.map((g) => filas.find((f) => f.grupo === g && f.decision === dec)?.n || 0)
  const ref = useGrafico((t) => ({
    aria: { enabled: true }, animationDuration: 300,
    grid: { left: 8, right: 8, top: 14, bottom: 4, containLabel: true },
    tooltip: { ...tooltipBase(t), trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { show: false },
    xAxis: { type: 'category', data: grupos.map((g) => (nivel === 'rango' ? limpiarRango(g) : g)), ...ejeBase(t), axisLabel: { color: t.texto2, fontSize: 11, interval: 0, rotate: nivel === 'anio' ? 45 : 0 } },
    yAxis: { type: 'value', ...ejeBase(t), name: 'Proyectos', nameTextStyle: { color: t.texto2, fontSize: 11, align: 'left' } },
    series: DECISIONES.map((dec, i) => ({
      name: ETIQUETA[dec], type: 'bar', stack: 'total', barMaxWidth: 46, data: serie(dec),
      itemStyle: { color: colorDecision(t)[dec], borderColor: t.superficie, borderWidth: 1.5, borderRadius: i === 2 ? [4, 4, 0, 0] : 0 },
      emphasis: { focus: 'series' },
    })),
  }), [datos, nivel], (p) => p.componentType === 'series' && onFiltrar(nivel, grupos[p.dataIndex]))
  const hay = filas.length > 0
  return (
    <Tarjeta titulo="¿Cuántos proyectos hay en cada estado de mantenimiento?" pregunta="Analizar composición · decisión por antigüedad del último release" cargando={cargando} olap={nivel === 'rango' ? 'Roll-up' : 'Drill-down'}
      acciones={<div className="segmentado" role="group" aria-label="Nivel de agrupación">
        <button aria-pressed={nivel === 'rango'} onClick={() => setNivel('rango')}>Por rango</button>
        <button aria-pressed={nivel === 'anio'} onClick={() => setNivel('anio')}>Por año</button></div>}>
      {hay ? <div ref={ref} className="grafico" role="img" aria-label="Barras apiladas de decisión por antigüedad" /> : <Vacio onReset={onReset} />}
      <Leyenda items={[['var(--c-recomendar)', 'Recomendar'], ['var(--c-descartar)', 'Descartar'], ['var(--c-noeval)', 'No evaluable']]} />
      <p className="nota">Clic en una barra para filtrar la tabla a ese {nivel === 'rango' ? 'rango' : 'año'} (drill-down hasta los proyectos).</p>
    </Tarjeta>
  )
}

/* 4 · Distribución de días sin release (histograma) */
export function Histograma({ datos, uDias, cargando, onReset }) {
  const maxClase = Math.max(0, ...datos.map((d) => d.clase))
  const ref = useGrafico((t) => ({
    aria: { enabled: true }, animationDuration: 300,
    grid: { left: 8, right: 16, top: 16, bottom: 30, containLabel: true },
    tooltip: { ...tooltipBase(t), trigger: 'item', formatter: (p) => `<b>${p.data[0]}–${p.data[1]} días</b><br/>${p.data[2]} proyecto(s)` },
    xAxis: { type: 'value', min: 0, max: (maxClase + 1) * 365, interval: 365 * 2, ...ejeBase(t), splitLine: { show: false },
      axisLabel: { color: t.texto2, fontSize: 11, formatter: (v) => `${Math.round(v / 365)} a` }, name: 'Años desde el último release (clases de 365 días)', nameLocation: 'middle', nameGap: 26 },
    yAxis: { type: 'value', ...ejeBase(t), name: 'Proyectos', nameTextStyle: { color: t.texto2, fontSize: 11, align: 'left' } },
    series: [{
      type: 'custom', encode: { x: [0, 1], y: 2 }, data: datos.map((d) => [d.clase * 365, (d.clase + 1) * 365, d.n]),
      renderItem: (params, api) => {
        const a = api.coord([api.value(0), api.value(2)]); const b = api.coord([api.value(1), 0])
        const dentro = (api.value(0) + api.value(1)) / 2 <= uDias
        return { type: 'rect', shape: { x: a[0] + 1, y: a[1], width: Math.max(1, b[0] - a[0] - 2), height: b[1] - a[1], r: [3, 3, 0, 0] }, style: { fill: dentro ? t.recomendar : t.descartar } }
      },
      markLine: { symbol: 'none', silent: true, lineStyle: { color: t.umbral, type: 'dashed', width: 1.5 }, label: { formatter: 'U_DIAS', color: t.umbral, fontSize: 10.5 }, data: [{ xAxis: uDias }] },
    }],
  }), [datos, uDias])
  return (
    <Tarjeta titulo="¿Qué tan abandonado está el portafolio?" pregunta="Analizar distribuciones · proyectos según tiempo sin publicar un release" cargando={cargando} olap="Roll-up">
      {datos.length ? <div ref={ref} className="grafico" role="img" aria-label="Histograma de días sin release" /> : <Vacio onReset={onReset} />}
      <Leyenda items={[['var(--c-recomendar)', 'Dentro del límite de mantenimiento'], ['var(--c-descartar)', 'Fuera del límite']]} />
    </Tarjeta>
  )
}
