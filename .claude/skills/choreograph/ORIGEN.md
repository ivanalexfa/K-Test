# Origen

Copia fija de una skill de terceros (ADR general/0008). No se edita a mano: para actualizarla se cambia el commit, se vuelve a descargar y se revisa completa.

- **Repositorio:** https://github.com/emilkowalski/skills
- **Carpeta:** `skills/choreograph`
- **Commit:** `8191efe18fc813cc77854c0b7dc10960d18130fa`
- **Copiada:** 2026-12-11, revisada por Claude Code para Soham
- **Licencia:** ver `LICENSE`
- **Se dejó fuera:** Nada se quitó; se copiaron `SKILL.md` y `RECIPES.md`. No trae scripts ni nada que ejecute código. Menciona otras skills del repo de Emil (`pick-ui-library`, `review-animations`, `remove-animations`, `animate-expo`) que aquí no se copiaron. Para K-Test no se aplican estos puntos, porque chocan con la marca de Key:
  - Resortes sin rebote por defecto o «evitar el rebote en la mayoría de la UI» (Key tiene rebote, `RESORTE_LAYOUT`).
  - Barras translúcidas con desenfoque (Key es plana).
  - Fuente del sistema (la fuente de Key es Albert Sans).
  - «Cero animación en lo que se usa cientos de veces al día»: en el examen, marcar una respuesta sí lleva peso por pedido de Soham (pulsar y mover el indicador siguen siendo rápidos).

**Precedencia:** la marca de Key (`docs/marca/DESIGN.md`) manda sobre esta skill. Si propone algo que la marca no usa, gana la marca.
