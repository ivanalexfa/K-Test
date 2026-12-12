# Origen

Copia fija de una skill de terceros (ADR general/0008). No se edita a mano: para actualizarla se cambia el commit, se vuelve a descargar y se revisa completa.

- **Repositorio:** https://github.com/vercel-labs/agent-skills
- **Carpeta:** `skills/react-view-transitions` (aquí `.claude/skills/vercel-react-view-transitions`)
- **Commit:** `18e8440f8e9eebe072fe1617bf19af957e942a97`
- **Copiada:** 2026-12-11, revisada completa por Claude Code para Soham
- **Licencia:** MIT, declarada en el encabezado de `SKILL.md` (`license: MIT`). El repositorio no trae un archivo `LICENSE` en ese commit, así que no hay uno que copiar.
- **Se dejó fuera:** `REFERENCE.md` (el mismo contenido compilado en un solo archivo), `README.md` y `metadata.json`. La skill no trae scripts, binarios ni hooks.

## Qué se aprovecha

Las reglas de diseño, que valen con cualquier librería:

- Cada transición comunica una relación de espacio.
- Lo primero es el elemento compartido (con nombre único).
- La entrada siempre va pareja con su salida.
- Hay dirección al entrar (`nav-forward`) y al volver (`nav-back`).
- Los elementos que no cambian (encabezado, navegación) se quedan quietos.
- Los tiempos: salida 150 ms, entrada 210 ms, movimiento 400 ms.
- Movimiento reducido siempre.

Se traducen a Motion en `src/movimiento/`.

## Qué no aplica

- `<ViewTransition>` y `addTransitionType` necesitan React 19.3. K-Test usa React 18 y Motion, que además anima en iPhones sin iOS 18.2.
- Todo lo de Next.js (`transitionTypes`, App Router, Server Components): `references/nextjs.md`.
- Las recetas CSS de `::view-transition-*`: sirven de referencia de tiempos y curvas, no se copian.

## Qué se descartó (choca con lo que pidió Soham)

La skill dice que entre pestañas hermanas va solo un fundido. En K-Test, **en pestañas hermanas no solo fundido: la pantalla se desliza hacia el lado de la pestaña** (decisión de Soham).

**Precedencia:** la marca de Key (`docs/marca/DESIGN.md`) manda sobre esta skill.
