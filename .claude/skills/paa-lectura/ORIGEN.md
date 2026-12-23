# Origen

Skill propia de Key Institute, hecha por Soham con Claude (no es de terceros).

- **Original:** carpeta «Proyecto PAA (Claude)/Lectura/skill» del equipo de Key (Curso PAA - General / Pruebas de Aprendo libre).
- **Copiada:** 2026-12-16, la versión vigente tras la reorganización por materia del 16/12/2026 (índice en el README de «Proyecto PAA (Claude)»). Se copian SKILL.md, tools/, referencia/; nada de `_desfasado/`, PDF ni `__pycache__`.
- **Versión:** la vigente al 16/12/2026; las anteriores no se copian (el historial de git las guarda).
- **Rutas:** las que aparecen dentro de SKILL.md y de los scripts se cuentan desde la raíz de «Proyecto PAA (Claude)» (por ejemplo `Lectura/investigacion/...`). Algunos scripts que leen `investigacion/`, `simulacros/` o `Comun/` no funcionan dentro de este repo, porque esas carpetas no se copian.
- **Para actualizarla:** se edita en la carpeta original (el SKILL anterior va a `_desfasado/`) y aquí se reemplaza el contenido por el de `Lectura/skill/`, dejando solo este ORIGEN.md y borrando lo que ya no esté en la vigente.
- **No está en el repo (ADR examen/0009):** `referencia/` (la Parte 1 oficial del College Board) y `tools/ejemplos/` (pruebas de uso interno con su clave). Sin `referencia/`, `tools/capa_v2.py` no corre. Quien necesite la skill completa la copia de la carpeta original; `.gitignore` evita que esos archivos se suban.
