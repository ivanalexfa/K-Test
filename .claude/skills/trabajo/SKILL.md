---
name: trabajo
description: Registra las horas trabajadas en K-Test. Toma la hora del primer prompt de la sesión y la hora en que se abre el PR, calcula las horas y las guarda en docs/horas/<n.º de PR>.md (el resumen va en docs/HORAS-DE-TRABAJO.md). Úsala siempre justo después de abrir un PR (gh pr create), cuando Soham pida «registra las horas», «cuánto llevo», «/trabajo», o quiera ver el resumen de horas.
argument-hint: "[registrar <n.º de PR> | estado | resumen]"
---

# Trabajo: horas por PR

Las horas de una tarea van **desde el primer prompt de la sesión hasta que se abre su PR**. Si en la misma sesión ya se registró un PR, la siguiente tarea empieza en el primer prompt que vino después de ese PR.

Las horas salen de las marcas de tiempo de la propia conversación (`~/.claude/projects/<proyecto>/<sesión>.jsonl`), así que no hay que acordarse de «marcar la entrada».

## Cuándo usarla

- **Al empezar un issue o tarea:** primero el plan (ver abajo), antes de tocar código.
- **Al abrir un PR:** justo después de `gh pr create`, sin que Soham lo pida.
- **«¿Cuánto llevo?»:** modo `estado`, no escribe nada.

## Antes de cada issue: plan y aprobación

Ningún issue se empieza sin un plan que Soham apruebe.

1. Lee el issue (`gh issue view <n.º>`) y el código que toca.
2. Escribe el plan: qué se va a cambiar, en qué archivos, en qué orden, cómo se prueba y qué docs se actualizan. Incluye la rama que se va a crear (`<tipo>/<área-tarea>`).
3. **Las decisiones son de Soham.** Donde haya más de un camino, el plan no elige: da 2 o 3 opciones, cada una con una descripción corta (qué es, ventajas y desventajas). Si la decisión es visual, muestra capturas o maquetas de cada opción.
4. Presenta el plan con `ExitPlanMode` (o en el chat si no hay modo plan) y **espera su aprobación**. Si pide cambios, ajusta el plan y vuelve a presentarlo.
5. Solo con el plan aprobado se crea la rama y se empieza.
6. Agrega o actualiza el issue en la tabla de `docs/PLAN.md` (Fase 10 o la que corresponda).

## Ahorro de tókens: cada modelo en lo suyo

- **Los planes, siempre con Opus.** Si la sesión no corre en Opus, el plan lo hace un agente `Plan` con `model: "opus"` y la sesión lo presenta.
- **La ejecución se delega** con la herramienta Agent, con un encargo completo (archivos, qué cambiar, cómo se prueba y qué devolver):
  - `model: "sonnet"`: escribir o cambiar código, pruebas e2e, maquetas y capturas.
  - `model: "haiku"`: búsquedas, leer archivos o issues, resumir, cambios repetitivos y revisar que algo exista.
- Lo chico (un par de comandos o una edición de pocas líneas) se hace directo: lanzar un agente cuesta más que hacerlo.
- La sesión principal revisa lo que devuelve cada agente (diff, pruebas y capturas) antes de darlo por bueno y antes de mostrárselo a Soham.
- Los agentes que tocan los mismos archivos van uno después del otro, nunca al mismo tiempo.

## Pasos

### Al abrir un PR

1. **Docs al día:** antes del commit final, revisa si el cambio toca algo documentado (`docs/README.md`, ADR del módulo, `docs/PLAN.md`, `AGENTS.md`, `CLAUDE.md`, guías). Si aplica, actualízalo en el mismo PR.
2. Justo después de `gh pr create`, corre desde la raíz del repo, en la rama del PR:

   ```
   node .claude/skills/trabajo/horas.mjs registrar --pr <n.º> --sesion ${CLAUDE_SESSION_ID}
   ```

   Si `${CLAUDE_SESSION_ID}` llega vacío, omite `--sesion`: el script toma la conversación más reciente del proyecto. Si la rama del PR todavía no tiene la skill (salió de `main` antes de que entrara), corre el script desde otra rama que sí la tenga: `git show chore/skill-trabajo:.claude/skills/trabajo/horas.mjs > <scratchpad>/horas.mjs` y `node <scratchpad>/horas.mjs registrar ...`, siempre desde la raíz del repo.
3. El script crea **`docs/horas/<n.º>.md`** con el PR, la rama, el inicio, la hora del PR y las horas. Cada PR tiene su archivo, así los PR abiertos a la vez no chocan. Si el PR ya estaba registrado, no lo duplica.
4. Haz commit de ese archivo en la rama del PR (`docs: horas del PR #<n.º>`) y súbelo.
5. Dile a Soham en una línea: «PR #<n.º>: de <inicio> a <fin>, <horas>».

**No** rehagas `docs/HORAS-DE-TRABAJO.md` en cada PR: eso volvería a hacer chocar los PR.

### Estado

```
node .claude/skills/trabajo/horas.mjs estado --sesion ${CLAUDE_SESSION_ID}
```

Muestra desde qué hora corre la tarea actual y cuánto va. No escribe nada.

### Resumen

```
node .claude/skills/trabajo/horas.mjs resumen
```

Rehace la tabla y el total de `docs/HORAS-DE-TRABAJO.md` a partir de `docs/horas/*.md`. Solo cuando Soham pide el resumen o al cerrar una etapa, en una rama propia (`docs/horas-<fecha>`).

## Reglas

- Las ramas no se cierran ni se borran al registrar horas; eso lo decide Soham.
- No edites a mano los archivos de `docs/horas/` ni la tabla de `HORAS-DE-TRABAJO.md`; los mantiene el script. Las notas fuera de la tabla sí se pueden editar.
- Si una tarea siguió en otra sesión (otro día), el script solo ve la sesión actual. Avísale a Soham y que decida si se corrige el archivo.
