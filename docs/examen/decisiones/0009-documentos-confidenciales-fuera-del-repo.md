# 0009 · Los documentos confidenciales del examen no van en el repo

- **Estado:** Propuesta
- **Fecha:** 2026-12-23
- **Módulo:** examen
- **Autores:** Soham, con Claude Code

## Contexto

El repositorio es público. Tenía la transcripción del examen oficial del College Board (la referencia de las tres skills) y las pruebas de Key marcadas «Uso interno», con su clave y su retroalimentación. La ADR 0006 las había dejado completas; Soham pidió quitarlas el 23/12/2026.

## Decisión

Salen del repo:

- **Examen oficial:** `referencia/lec_oficial.json`, `parte2_oficial.txt`, `red_oficial.json` y `corpus_oficial.json` de las skills, y cuatro capturas de `docs/entrega/capturas/` que mostraban la Prueba de práctica.
- **Pruebas de uso interno con clave:** los tres `.md` de `docs/examen/simulacro-key/` y `tools/ejemplos/` de `paa-lectura`.

El original de todo queda en la carpeta «Proyecto PAA (Claude)» de Key. `.gitignore` evita que vuelva a subirse. Se quedan las instrucciones y los scripts de las skills, que citan frases sueltas del oficial como ejemplo.

`src/data/simulacroPaa.json` y los archivos de `api/` son parte de la plataforma, que los necesita para mostrar y calificar el examen. No cambian.

## Alternativas consideradas

- **Quitar las skills enteras:** el método no está marcado como confidencial y sirve al equipo.
- **Quitar también el banco de preguntas:** la app deja de funcionar.
- **Reescribir el historial en este cambio:** afecta a todas las ramas y clones; se decide aparte.

## Consecuencias

- Para importar una prueba hay que copiar antes sus `.md` a `docs/examen/simulacro-key/` (ver `cargar-simulacro.md`).
- Algunos scripts de las skills no corren sin `referencia/`; cada `ORIGEN.md` dice cuáles.
- Este cambio cubre los archivos actuales. Queda por decidir la visibilidad del repo y qué hacer con el historial.
- Queda pendiente que el servidor entregue las preguntas sin clave, califique y dé el solucionario solo después de entregar, con el banco guardado fuera del repo (por ejemplo, en la base de datos).
