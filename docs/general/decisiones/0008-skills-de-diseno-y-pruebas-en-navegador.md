# 0008 · Skills de diseño de terceros y pruebas en el navegador

- **Estado:** Aceptada
- **Fecha:** 2026-12-11
- **Módulo:** general
- **Autores:** Soham, con Claude Code

## Contexto

El issue #44 pide pulir el diseño de K-Test con tres skills de terceros:
- las de animación de Emil Kowalski;
- Impeccable, para tipografía, espaciado y el detector de lo que delata una web hecha con IA;
- Taste.

También pide configurar **Playwright MCP**, para que el agente abra K-Test, lo pruebe y saque capturas. Una skill son instrucciones que el agente sigue, y algunas traen scripts y *hooks* que se ejecutan solos, así que hacía falta decidir cómo entran al repo.

## Decisión

- **Instalación doble.** Las skills van al repo como **copia fija** en `.claude/skills/`, para que Soham, Iván y Antigravity usen exactamente lo mismo. Además, Soham las instala como plugins en su máquina (`claude plugin install emil@emilkowalski`, `impeccable@impeccable` y `taste-skill@taste-skill`).
- **Solo texto, revisado.** Se copiaron las instrucciones y las referencias en Markdown, y se leyeron antes de guardarlas. No se copió código ejecutable de terceros. Lo que se dejó fuera de cada una:

| Skill | Commit | Qué se copió | Qué se dejó fuera |
| :--- | :--- | :--- | :--- |
| Emil Kowalski (MIT) | `8191efe` | `improve-animations`, `review-animations`, `emil-design-eng`, `fix-layout-shift`, `animation-performance` | Las de iOS, Expo, Swift y gestos |
| Impeccable (Apache-2.0) | `bc91dce` | `SKILL.md` y `reference/` | `scripts/` (motor, detector y servidor «live»), además de `hooks.md`, `live*.md`, `generate.md` y `doctor.md`, que dependen de ellos o cambian la configuración |
| Taste (MIT) | `952435f` | `SKILL.md` | `assets/` y `scripts/`, y el **hook `Stop`** de su encabezado, que corría `node gate.mjs` al final de cada turno |

  Cada carpeta lleva su `LICENSE` y un `ORIGEN.md`. Para actualizar una skill se cambia el commit, se vuelve a descargar y se revisa completa.
- **La marca manda.** Si Impeccable o Taste proponen otra dirección visual, como fondos, efectos o tipografías, gana `docs/marca/DESIGN.md`. En K-Test **no se corren** `init`, `document` ni `new-work` de Impeccable, porque reescribirían la marca. De Taste se usan solo sus criterios de revisión.
- **Pruebas en el navegador:**
  - **CI y regresiones:** la suite e2e de Playwright (`e2e/`) se queda.
  - **Revisión interactiva del agente:** `.mcp.json` declara Playwright MCP (`@playwright/mcp@0.0.87`, Chromium, 1280 × 800). Cada persona lo aprueba la primera vez, y no trae secretos. El navegador integrado de la app de Claude y la skill `webapp-testing` siguen disponibles.
  - **Resultado de la auditoría:** para auditar y revisar regresiones se usa un **script de Playwright**. Es repetible, mide CLS y errores de consola, y saca capturas a página completa en los dos tamaños. **Playwright MCP** queda para depurar un caso puntual (hover, foco por teclado o un estado raro del examen), porque cada paso cuesta un viaje de ida y vuelta y no deja nada repetible. El informe está en [`auditoria-diseno-2026-12.md`](../auditoria-diseno-2026-12.md).

## Alternativas consideradas

- **Solo plugins en la máquina de Soham:** siempre estarían en la versión más nueva, pero no quedan en el repo, Iván no las tiene y pueden cambiar sin aviso.
- **Copiar los repositorios completos:** traería binarios, JS y hooks de terceros que se ejecutan solos. Eso es demasiado riesgo para lo que aportan aquí.
- **No usar Playwright MCP:** el navegador integrado ya cubre la revisión. Soham prefirió tenerlo en el repo para que cualquiera del equipo pueda usarlo.

## Consecuencias

- Partes de Impeccable y de Taste que piden sus scripts no funcionan en la copia del repo. Impeccable lo maneja con su modo «Launcher unavailable». Si se quiere el detector de Impeccable, se corre aparte (`npx impeccable`) con el visto bueno de Soham.
- Los plugins que Soham instale en su máquina **sí** traen sus scripts y hooks, por ejemplo el hook `Stop` de Taste. Eso queda en su configuración personal, no en el repo.
- Lo siguiente es la auditoría de todas las pantallas con estas skills (`docs/general/auditoria-diseno-2026-12.md`). Los cambios que Soham elija van en `feat/pulido-diseno`.
