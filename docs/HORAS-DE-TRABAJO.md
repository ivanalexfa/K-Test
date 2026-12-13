# Horas de trabajo

Horas dedicadas a K-Test, una fila por PR. Cada tarea cuenta **desde el primer prompt de la sesión hasta que se abre su PR**; si en una misma sesión salen varios PR, el siguiente empieza en el primer prompt después del anterior.

**Cómo se guardan:** cada PR trae su propio archivo, `docs/horas/<n.º de PR>.md`, que crea la skill [`trabajo`](../.claude/skills/trabajo/SKILL.md) al abrir el PR. Así dos PR abiertos a la vez nunca chocan. La tabla de abajo se arma a partir de esos archivos con:

```
node .claude/skills/trabajo/horas.mjs resumen
```

No se rehace en cada PR, solo cuando Soham pide el resumen o al cerrar una etapa. Por eso puede ir atrasada respecto a `docs/horas/`. No edites las filas a mano: si una tarea siguió en otra sesión u otro día, anótalo en «Notas».

<!-- horas:inicio -->
| Fecha | PR | Tarea | Inicio | PR abierto | Horas |
| :--- | :--- | :--- | :--- | :--- | ---: |
| 10/12/2026 | [#49](horas/49.md) | chore(trabajo): skill de horas por PR y plan de los issues de diciembre | 10/12, 00:48 | 10/12, 01:54 | 1 h 06 min |
| 10/12/2026 | [#50](horas/50.md) | docs(marca): manuales visuales de Key y de K-Test | 10/12, 01:59 | 10/12, 02:28 | 0 h 29 min |
| 11/12/2026 | [#51](horas/51.md) | feat(rutas): página 404 propia con el bloque azul de Key | 11/12, 00:20 | 11/12, 00:27 | 0 h 08 min |
| 11/12/2026 | [#53](horas/53.md) | feat(landing): preguntas frecuentes y una landing que reacciona al cursor | 11/12, 00:28 | 11/12, 02:06 | 1 h 38 min |
| 11/12/2026 | [#54](horas/54.md) | feat(seo): vista previa al compartir, títulos por pantalla y robots.txt | 11/12, 02:09 | 11/12, 02:19 | 0 h 10 min |
| 11/12/2026 | [#55](horas/55.md) | chore(skills): skills de diseño de terceros y Playwright MCP | 11/12, 02:20 | 11/12, 02:29 | 0 h 09 min |
| 11/12/2026 | [#56](horas/56.md) | feat(diseño): pulido con los 16 hallazgos de la auditoría | 11/12, 02:35 | 11/12, 02:53 | 0 h 18 min |
| 11/12/2026 | [#57](horas/57.md) | feat(diseño): movimiento de Emil y lo bueno de cada skill de diseño | 11/12, 02:55 | 11/12, 13:23 | 10 h 28 min |
| 11/12/2026 | [#58](horas/58.md) | feat(transiciones): movimiento del ecosistema Apple en todo K-Test | 11/12, 13:25 | 11/12, 18:56 | 5 h 31 min |
| 11/12/2026 | [#59](horas/59.md) | feat(tema): modo oscuro con apariencia Claro, Oscuro y Automático | 11/12, 18:57 | 11/12, 20:07 | 1 h 09 min |
| 11/12/2026 | [#61](horas/61.md) | fix(diseño): última pasada de Impeccable y Taste | 11/12, 20:22 | 11/12, 22:44 | 2 h 22 min |
| 12/12/2026 | [#63](horas/63.md) | feat(perfil): Perfil del estudiante, apariencia solo ahí y tarjetas centradas | 11/12, 22:44 | 12/12, 00:43 | 1 h 59 min |
| **Total** | | | | | **25 h 27 min** |
<!-- horas:fin -->

## Notas

- Las horas están en hora de El Salvador (UTC−6), con formato `día/mes hora:minutos`.
