# Cómo cargar o corregir el simulacro

Desde el ADR examen/0007, las tres partes del simulacro son pruebas de Key, que crean las skills `paa-lectura`, `paa-redaccion` y `paa-matematicas`. Las versiones vigentes (v5, 17/12/2026) **no están en el repo**, porque llevan la clave y son de uso interno (ADR examen/0009). El original está en la carpeta «Proyecto PAA (Claude)» de Key, en `simulacros/` de cada materia. Para importar, se copian en `docs/examen/simulacro-key/` con estos nombres (`.gitignore` evita que se suban):

- `lectura-prueba-completa-1.md`
- `redaccion-prueba-2.md`
- `matematicas-prueba-1.md`, con el texto alternativo de sus figuras en `matematicas-prueba-1-figuras.json` (este sí está en el repo)

## Cambiar una prueba

1. Se genera o corrige la prueba con su skill. El resultado es un `.md` con los textos o ejercicios, la clave y la retroalimentación.
2. Se copia el archivo en `docs/examen/simulacro-key/`, sin subirlo. Si se usan otros nombres, se pasan las rutas al importador, en el orden Lectura, Redacción y Matemáticas.
3. Si cambiaron las figuras de Matemáticas, se convierten a .webp (con `sharp`, que ya está en `node_modules`) y se guardan en `public/simulacro/figuras/` (ver «Figuras»). Se revisa también su descripción en el `.json` de figuras.
4. Se importa y se prueba:

```bash
npm run importar-simulacro-key
npm run test:web
```

El script reescribe las tres partes en `src/data/simulacroPaa.json`. Se detiene si falta una clave, una opción, una retroalimentación o la descripción de una figura, si la numeración salta o si la clave de la retroalimentación no coincide con la tabla. Dibuja en SVG la gráfica de la lectura que la tenga. Las pruebas revisan que estén las 45, 25 y 55 preguntas, que cada una tenga clave y retroalimentación, que las de opción múltiple tengan A–D y que los sprints usen preguntas que existen.

Si una prueba nueva cambia sus lecturas, sus segmentos o el área de sus ejercicios, también hay que actualizar sus sprints en `src/data/sprintsCatalog.ts`: uno por lectura, uno por segmento y uno por área de Matemáticas. Para una versión nueva de la prueba, se sube el prefijo (`key2` → `key3`) en el importador y en el catálogo, y así los intentos viejos quedan como «versión anterior».

## Matemáticas en el `.md` de Key

| En el `.md` | Qué es |
| :--- | :--- |
| `## 1. Cuadernillo del estudiante` | Instrucciones, hoja de referencia y notas hasta la primera raya `---`; después, los ejercicios |
| `![…](img/fig_NN.png)` | La figura del ejercicio que sigue |
| `**Utilice la siguiente gráfica para contestar los ejercicios 16 y 17.**` | Una figura compartida: va en su propio grupo con ese anuncio (la v5 no tiene) |
| `**12.** enunciado` y líneas `A) …` | Una pregunta y sus opciones; del 46 al 55 no tienen opciones (respuesta abierta) |
| `**INSTRUCCIONES**`, `**OBSERVACIONES**` y `**NOTA:**` entre rayas antes del 46 | Las instrucciones de las preguntas abiertas (grupo g4) |
| `## 2. Clave`, tabla `\| 47 \| 2 o 5 o 8 \| Aritmética \| … \|` | La clave; en las abiertas, todas las respuestas aceptadas separadas por «o» |
| `### Ejercicio N (clave X)` en `## 3. Retroalimentación` | La retroalimentación de cada ejercicio |

## Prueba de práctica (retirada)

El 17/12/2026 se quitaron del repo el importador de la Prueba de práctica del College Board (`scripts/importar-simulacro.mjs`) y sus figuras. El simulacro es solo de Key (ADR examen/0007).

## Figuras

Cada figura es `public/simulacro/figuras/<id>.webp`, donde `<id>` es el de la pregunta (`matematicas-key2-34`) (`matematicas-key2-15`). La hoja de referencia son `formulario-key2.webp` y `referencia-key2.webp`. El texto alternativo sale de `matematicas-prueba-1-figuras.json`, con la clave del número del ejercicio (`"34"`), `formulario` y `referencia`. Para cambiar una figura, se reemplaza el archivo con el mismo nombre y se vuelve a importar.
