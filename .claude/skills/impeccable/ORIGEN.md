# Origen

Copia fija de una skill de terceros (ADR general/0008). No se edita a mano: para actualizarla se cambia el commit, se vuelve a descargar y se revisa completa.

- **Repositorio:** https://github.com/pbakaus/impeccable
- **Carpeta:** `.claude/skills/impeccable`
- **Commit:** `bc91dceb9443dfa14e8c2f4b1e50cfeb30a8d382`
- **Copiada:** 2026-12-11, revisada por Claude Code para Soham
- **Licencia:** ver `LICENSE`
- **Se dejó fuera:** `scripts/` (su motor, el detector y el servidor «live»: binario y JS) y las referencias que dependen de él o cambian la configuración: `reference/hooks.md`, `live.md`, `live-setup.md`, `generate.md` y `doctor.md`.

Sin `scripts/`, la skill usa su modo «Launcher unavailable»: lee `PRODUCT.md` y `DESIGN.md` directo. En K-Test **no se corren `init`, `document` ni `new-work`**, porque reescribirían la marca; `docs/marca/DESIGN.md` es la fuente. Para el detector de «hecho con IA» se usa su CLI (`npx impeccable`) aparte y solo con el visto bueno de Soham.

**Precedencia:** la marca de Key (`docs/marca/DESIGN.md`) manda sobre esta skill. Si propone algo que la marca no usa, gana la marca.
