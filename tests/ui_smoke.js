/* Prueba de humo de la interfaz con Playwright (navegador real).
 * Requisitos: backend en :8000 y frontend en :5173 (npm run dev).
 * Uso: NODE_PATH=$(npm root -g) node tests/ui_smoke.js [carpeta_capturas] */
const { chromium } = require('playwright')
const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:5173/'
const CAP = process.argv[2] || 'screenshots'
const log = []
const ok = (cond, msg) => { log.push(`${cond ? 'OK   ' : 'FALLA'} ${msg}`); if (!cond) process.exitCode = 1 }

;(async () => {
  fs.mkdirSync(CAP, { recursive: true })
  const b = await chromium.launch()
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  const kpis = async () => Object.fromEntries(await p.$$eval('.kpi', (els) => els.map((e) => [e.querySelector('.nombre').textContent, e.querySelector('.valor').textContent])))
  const esperar = () => p.waitForTimeout(900)

  await p.goto(BASE); await p.waitForSelector('.kpis'); await p.waitForTimeout(1200)
  let k = await kpis()
  ok(k['Proyectos evaluados'] === '74' && k['Recomendados'] === '3', 'Carga inicial (Base): 74 evaluados y 3 recomendados')
  ok((await p.$$('canvas')).length >= 5, 'Se dibujan al menos 5 lienzos de gráficos (4 gráficos + comparación)')
  await p.screenshot({ path: `${CAP}/01-dashboard-completo.png`, fullPage: true })

  await p.click('#esc button:nth-child(2)'); await esperar(); k = await kpis()
  ok(k['Recomendados'] === '4' && k['Populares sin mantenimiento'] === '7', 'Escenario 2 (Cambio): 4 recomendados y 7 populares sin mantenimiento')
  await p.screenshot({ path: `${CAP}/02-escenario-cambio.png`, fullPage: true })
  await p.click('#esc button:nth-child(1)'); await esperar()

  await p.fill('#s-dias', '730'); await esperar()
  let n = await p.$$eval('.contador .n', (e) => e.map((x) => x.textContent))
  ok(n[0] === '3' && n[1].startsWith('4'), `Simulador U_DIAS=730: original 3, simulada 4 (${n.join(' / ')})`)
  ok((await p.$$eval('.pastilla.sim', (e) => e.length)) === 1, 'Se muestra «Simulación activa» en la cabecera')
  await p.locator('#simulador').screenshot({ path: `${CAP}/03-simulador.png` })
  await p.click('text=Restablecer valores originales'); await esperar()
  n = await p.$$eval('.contador .n', (e) => e.map((x) => x.textContent))
  ok(n[0] === '3' && n[1] === '3', 'Restablecer devuelve la simulación a los valores originales')

  await p.fill('#f-q', 'zzzz'); await esperar()
  ok((await kpis())['Proyectos evaluados'] === '0' && (await p.$$('.vacio')).length >= 1, 'Selección sin resultados: KPIs en 0 y mensaje «Sin resultados»')
  await p.screenshot({ path: `${CAP}/04-sin-resultados.png` })
  await p.click('.vacio button >> nth=0'); await esperar()
  ok((await kpis())['Proyectos evaluados'] === '74', 'Restablecer filtros vuelve a la vista general (74)')

  await p.selectOption('#f-dato', 'sin'); await esperar()
  ok((await kpis())['Proyectos evaluados'] === '57', 'Filtro «Sin dato de descargas»: 57 proyectos')
  await p.selectOption('#f-dato', 'todos'); await esperar()

  await p.click('tbody tr.fila >> nth=0'); await p.waitForSelector('.detalle h2'); await p.waitForTimeout(500)
  ok((await p.$eval('.detalle h2', (e) => e.textContent)) === 'pipenv', 'Drill-down: clic en la primera fila abre el detalle de pipenv')
  await p.screenshot({ path: `${CAP}/05-detalle.png` })
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  ok((await p.$$('.detalle')).length === 0, 'Escape cierra el detalle')

  await p.click('text=Base vs. Cambio que conserva la decisión'); await esperar()
  ok((await p.$eval('.veredicto', (e) => e.textContent)).includes('se conserva'), 'Comparación Base vs. Conservación: «La decisión se conserva»')
  await p.locator('#escenarios').screenshot({ path: `${CAP}/06-comparacion-conservacion.png` })
  await p.click('text=Base vs. Cambio que altera la decisión'); await esperar()
  ok((await p.$eval('.veredicto', (e) => e.textContent)).includes('neon-api'), 'Comparación Base vs. Cambio: entra neon-api')
  await p.locator('#escenarios').screenshot({ path: `${CAP}/07-comparacion-cambio.png` })

  const m = await b.newPage({ viewport: { width: 390, height: 800 } })
  await m.goto(BASE); await m.waitForSelector('.kpis'); await m.waitForTimeout(1200)
  ok((await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'Móvil (390 px): sin desbordamiento horizontal')
  await m.screenshot({ path: `${CAP}/08-movil.png`, fullPage: true })

  ok(errs.length === 0, `Sin errores de consola ni excepciones (${errs.length})`)
  await b.close()
  console.log(log.join('\n'))
  fs.writeFileSync('docs/validaciones_ui.txt', `Prueba de interfaz (Playwright) · ${new Date().toISOString()}\n` + log.join('\n') + '\n')
})()
