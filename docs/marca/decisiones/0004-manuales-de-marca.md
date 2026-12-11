# 0004 · Dos manuales de marca visuales: el de Key y el de K-Test

- **Estado:** Aceptada
- **Fecha:** 2026-12-10
- **Módulo:** marca
- **Autores:** Soham, con Claude Code

## Contexto

El issue #24 pedía aplicar los colores y fuentes oficiales de Key. Ya están aplicados (ADR [0001](0001-k-test-usa-la-identidad-de-key.md) y [0002](0002-tokens-y-colores-de-carrera.md)), pero se midieron del sitio de Key: Key no ha mandado un manual. `DESIGN.md` mezcla lo que es de Key con lo que decidimos nosotros («Decisión K-Test»), y para mostrárselo a Key o a alguien nuevo hace falta algo que se vea, no una tabla.

## Decisión

Dos manuales en forma de página web visual, dentro de este repo, en `docs/marca/manuales/`:

- **[Manual de Key](../manuales/key/index.html):** solo lo que usa Key, medido de keyinstitute.com, su portal de admisiones y su Instagram: color, tipografía, layout, componentes, logo, íconos de carrera, fotografía, publicaciones y voz. La portada aclara que no es un manual oficial.
- **[Manual de K-Test](../manuales/k-test/index.html):** solo nuestras decisiones: colores agregados y de estado, escala tipográfica, contraste, plataforma interna con líneas de Key, examen y solucionario, movimiento y voz de la interfaz.

`DESIGN.md` sigue siendo la **fuente técnica** para el código y los agentes. Los manuales la muestran, pero no la reemplazan: si cambia un valor, cambia primero `DESIGN.md` o `src/index.css` y en el mismo PR se actualiza el manual.

Las dos páginas comparten `comun.css` (tokens copiados de `src/index.css`) y `comun.js` (entradas en orden de lectura, muestras que se llenan desde su borde, contrastes que cuentan hacia arriba, copiar al portapapeles e índice activo). Todo respeta «reducir movimiento». Usan los logos y fotos de `public/brand/` sin copiarlos. El producto se escribe **K-Test**.

No se publican fuera del repo: el repo es privado y no tiene GitHub Pages. Se abren con `npm run dev` en `http://localhost:5173/docs/marca/manuales/key/` y `.../k-test/`.

## Alternativas consideradas

- **Markdown en `docs/marca`:** es rápido y vive con el código, pero se ve plano y cuesta enseñarlo fuera del equipo.
- **PDF:** sirve para mandarlo por correo, pero cada cambio obliga a regenerarlo.
- **Publicar en GitHub Pages de Soham:** da un enlace fácil para Key, pero deja público el logo y las fotos de Key sin su visto bueno. Soham prefirió dejarlos en el repo de K-Test.
- **Reemplazar `DESIGN.md` por los manuales:** cambiaría lo que leen las skills, `AGENTS.md` y el código.

## Consecuencias

- Key y quien llegue nuevo ven la marca en vivo: colores, botones con su rebote real, tipografía a tamaño real y fotos.
- Queda claro qué es de Key y qué decidimos nosotros.
- Cuesta mantener dos lugares (`DESIGN.md` y el manual). La regla: se actualizan en el mismo PR.
- Si Key manda su manual oficial, el manual de Key se ajusta a ese y se quita el aviso de «medido».
- Para mostrarlos fuera del repo habrá que decidir dónde publicarlos (un ADR nuevo).
