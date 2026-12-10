---
name: trabajo
description: Registra las horas trabajadas en K-Test. Toma la hora del primer prompt de la sesión y la hora en que se abre el PR, calcula las horas y las anota en docs/HORAS-DE-TRABAJO.md. Úsala siempre justo después de abrir un PR (gh pr create), cuando Soham pida «registra las horas», «cuánto llevo», «/trabajo», o quiera ver el resumen de horas.
argument-hint: "[registrar <n.º de PR> | estado]"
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

1. Corre desde la raíz del repo, con el número del PR y el id de esta sesión:

   ```
   node .claude/skills/trabajo/horas.mjs registrar --pr <n.º> --sesion ${CLAUDE_SESSION_ID}
   ```

   Si `${CLAUDE_SESSION_ID}` llega vacío, omite `--sesion`: el script toma la conversación más reciente del proyecto.

2. El script agrega una fila a `docs/HORAS-DE-TRABAJO.md` (fecha, PR, tarea, inicio, PR abierto, horas) y recalcula el total. Si el PR ya estaba registrado, no lo duplica.
3. **Docs al día:** antes de hacer commit, revisa si el cambio del PR toca algo documentado (`docs/README.md`, ADR del módulo, `docs/PLAN.md`, `AGENTS.md`, `CLAUDE.md`, guías). Si aplica, actualízalo en el mismo PR.
4. Haz commit de `docs/HORAS-DE-TRABAJO.md` en la rama del PR (`docs: horas del PR #<n.º>`) y súbelo, para que las horas viajen con el PR.
5. Dile a Soham en una línea: «PR #<n.º>: de <inicio> a <fin>, <horas>».

### Estado

```
node .claude/skills/trabajo/horas.mjs estado --sesion ${CLAUDE_SESSION_ID}
```

Muestra desde qué hora corre la tarea actual y cuánto va. No escribe nada.

## Reglas

- Las ramas no se cierran ni se borran al registrar horas; eso lo decide Soham.
- No edites a mano las filas entre los marcadores `<!-- horas:inicio -->` y `<!-- horas:fin -->`; el script las mantiene. Las notas fuera de la tabla sí se pueden editar.
- Si una tarea siguió en otra sesión (otro día), el script solo ve la sesión actual. Avisa a Soham y deja que él decida si corrige la fila.
