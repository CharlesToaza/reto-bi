# Guion sugerido para el video de demostración (4–5 min)

1. **(0:00) Problema y audiencia.** Qué decisión apoya el panel y para quién (`docs/diseno.md`).
2. **(0:30) Prueba de 5 segundos.** Señalar los tres bloques de resumen y los 6 KPI.
3. **(1:00) Exploración.** Filtrar por decisión y antigüedad; clic en una barra del gráfico de composición (drill-down) y en una fila de la tabla (detalle). Mostrar «Sin resultados» con la búsqueda `zzzz` y restablecer.
4. **(2:00) Escenarios.** Base → Cambio (entra neon-api, httpbin baja al #4) → Conservación (decisión idéntica pese al duplicado).
5. **(3:00) Simulador.** Mover `U_DIAS` a 730 (entra neon-api), bajar `U_DESC` por debajo de 63 584 (aparecen «No evaluables») y restablecer.
6. **(3:45) Validación.** Mostrar `docs/validaciones.md` (39/39) y una consulta de `database/validaciones.sql` ejecutada en psql contra el KPI.
7. **(4:15) Hallazgos y acción recomendada** (`docs/hallazgos.md`).
