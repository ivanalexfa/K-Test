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
| **Total** | | | | | **1 h 06 min** |
<!-- horas:fin -->

## Notas

- Las horas están en hora de El Salvador (UTC−6), con formato `día/mes hora:minutos`.
