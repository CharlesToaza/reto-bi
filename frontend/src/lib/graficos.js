import * as echarts from 'echarts/core'
import { BarChart, ScatterChart, CustomChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, MarkAreaComponent, AriaComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'

echarts.use([BarChart, ScatterChart, CustomChart, GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, MarkAreaComponent, AriaComponent, CanvasRenderer])

// Colores con significado consistente en TODO el panel (paleta validada, ver docs/diseno.md)
export function tokens() {
  const s = getComputedStyle(document.documentElement)
  const v = (n) => s.getPropertyValue(n).trim()
  return {
    texto: v('--texto'), texto2: v('--texto-2'), linea: v('--linea'), superficie: v('--superficie'),
    recomendar: v('--c-recomendar'), descartar: v('--c-descartar'), no_evaluable: v('--c-noeval'),
    base: v('--c-base'), variante: v('--c-variante'), acento: v('--acento'), umbral: v('--c-umbral'),
  }
}

export const colorDecision = (t) => ({ recomendar: t.recomendar, descartar: t.descartar, no_evaluable: t.no_evaluable })

export const ejeBase = (t) => ({
  axisLine: { lineStyle: { color: t.linea } }, axisTick: { show: false },
  axisLabel: { color: t.texto2, fontSize: 11 }, splitLine: { lineStyle: { color: t.linea, opacity: 0.6 } },
  nameTextStyle: { color: t.texto2, fontSize: 11 },
})

export const tooltipBase = (t) => ({
  backgroundColor: t.superficie, borderColor: t.linea, textStyle: { color: t.texto, fontSize: 12 }, extraCssText: 'box-shadow:0 4px 14px rgba(0,0,0,.18);',
})

/** Hook: crea (o recrea) la instancia de ECharts cuando el contenedor existe y aplica `opcion`.
 *  El contenedor puede montarse y desmontarse (estado vacío, carga), por eso se verifica en cada cambio. */
export function useGrafico(construir, deps, alClic) {
  const ref = useRef(null)
  const inst = useRef(null)
  const ro = useRef(null)
  const clic = useRef(alClic)
  clic.current = alClic

  const liberar = () => {
    if (ro.current) { ro.current.disconnect(); ro.current = null }
    if (inst.current) { inst.current.dispose(); inst.current = null }
  }

  useEffect(() => {
    const el = ref.current
    if (!el) { liberar(); return undefined }
    if (inst.current && inst.current.getDom() !== el) liberar()
    if (!inst.current) {
      inst.current = echarts.init(el, null, { renderer: 'canvas' })
      inst.current.on('click', (p) => clic.current && clic.current(p))
      ro.current = new ResizeObserver(() => inst.current && inst.current.resize())
      ro.current.observe(el)
    }
    const dibujar = () => inst.current && inst.current.setOption(construir(tokens()), true)
    dibujar()
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', dibujar)
    return () => mq.removeEventListener('change', dibujar)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => liberar, [])
  return ref
}
