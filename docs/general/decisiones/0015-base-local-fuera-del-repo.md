# 0015 · La base de datos local no va al repositorio

- **Estado:** Aceptada
- **Fecha:** 2026-12-12
- **Módulo:** general
- **Autores:** Soham (decisiones), Claude Code (implementación)

## Contexto

`data/paa_platform.sqlite` estaba en git y cambiaba con solo usar la app en la computadora. El repo es público: nada de quienes usan la app debe quedar en él.

## Decisión

El archivo deja de versionarse y git ignora `data/*.sqlite`. La app lo crea con los datos de ejemplo la primera vez; las pruebas parten de una base vacía. Producción usa Turso y no cambia.

## Alternativas consideradas

- **Versionar una base solo con datos de ejemplo:** volvería a ensuciarse al usar la app.

## Consecuencias

- Al actualizar una copia del repo, git puede borrar la base local o pedir resolver sus cambios. Si tiene algo que conservar, se copia antes.
- Las versiones anteriores del archivo siguen en el historial; limpiarlo es una decisión aparte del equipo.
