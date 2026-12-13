# 0014 · Todo puntaje va con su aviso; K-Test declara que no está afiliado al College Board

- **Estado:** Aceptada
- **Fecha:** 2026-12-12
- **Módulo:** general
- **Autores:** Soham (decisiones), Claude Code (implementación)

## Contexto

K-Test muestra un puntaje de 400 a 1600 para un examen del College Board y lo publica un instituto que admite con ese examen. Un aspirante podría creer que la app es oficial o que el puntaje cuenta para su admisión (#39).

## Decisión

- El pie de la landing, la pantalla de resultados y el Perfil dicen que el puntaje de K-Test no es oficial, que no significa admisión ni se usa para decidirla y que la PAA se presenta en persona; el pie y los resultados también, que no hay afiliación con el College Board. Las preguntas frecuentes lo repiten donde se habla de puntos.
- No se le dice «estimado»: es el puntaje real que se obtiene en K-Test (Soham, 12 de diciembre de 2026). Lo que se aclara es que no es oficial ni de admisión.
- El bloque del inicio se llama «Tu nivel», no «Mis resultados»: los resultados viven en el Perfil.
- El pie de la landing da el correo y el teléfono de contacto (#38).
- Las frases viven en `src/legal/avisos.ts`, para que no se contradigan entre pantallas.
- El inicio ya no dice «hechos por Key Institute» de los simulacros, porque el contenido actual no lo es.
- El origen y la licencia de cada recurso quedan en `docs/legal/licencias.md`.

## Alternativas consideradas

- **Solo en los términos:** casi nadie los lee al ver un puntaje.
- **Una ventana antes de cada resultado:** estorba y se cierra sin leer.

## Consecuencias

- Al agregar una pantalla que muestre un puntaje grande, lleva `AVISO_PUNTAJE`.
- Los avisos no resuelven el permiso del contenido del simulacro: eso es #48.
