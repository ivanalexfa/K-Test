# Cómo cargar o corregir el simulacro

El simulacro tiene dos orígenes:

- **Lectura y Redacción:** las pruebas de Key que crean las skills `paa-lectura` y `paa-redaccion` (ADR examen/0006).
- **Matemáticas:** la transcripción en Markdown de la Prueba de práctica de la PAA (ADR examen/0003).

## Lectura y Redacción (pruebas de Key)

1. Se genera o corrige la prueba con su skill. El resultado es un `.md` con los textos, los ejercicios, la clave y la retroalimentación.
2. Se reemplaza el archivo en `docs/examen/simulacro-key/`: `lectura-prueba-completa-1.md` o `redaccion-prueba-2.md`. Si se usan otros nombres, se pasan las rutas al importador.
3. Se importa:

```bash
npm run importar-simulacro-key
```

El script cambia solo Lectura y Redacción en `src/data/simulacroPaa.json`. Se detiene si falta una clave, una opción o una retroalimentación, o si la numeración salta. Dibuja en SVG la gráfica de la lectura que la tenga.

Si una prueba nueva cambia sus lecturas o sus segmentos, también hay que actualizar sus sprints en `src/data/sprintsCatalog.ts`: uno por lectura o segmento. Para una versión nueva de la prueba, se sube el prefijo (`key1` → `key2`) en el importador y en el catálogo, y así los intentos viejos quedan como «versión anterior».

## Matemáticas (Prueba de práctica)

```bash
node scripts/importar-simulacro.mjs "ruta/a/prueba_de_practica_paa.md"
```

El script escribe `src/data/simulacroPaa.json` completo, con las tres partes del folleto. Por eso, después hay que volver a correr `npm run importar-simulacro-key` para que Lectura y Redacción sigan siendo las de Key. Luego:

```bash
npm run test:web
```

Las pruebas revisan que estén las 45, 25 y 55 preguntas, que cada una tenga clave, que las de opción múltiple tengan A–D y que los sprints usen preguntas que existen.

## Formato que entiende el importador

| En la transcripción | Qué es |
| :--- | :--- |
| `## Parte 1 (Lectura)` | Una parte; también `(Redacción)` y `(Matemáticas)` |
| `**50 minutos**` y `**45 ejercicios**` | Tiempo y cantidad de la parte |
| `### Los ejercicios del 1 al 11 se basan en…` | Un grupo: lectura o segmento. «del X al Y» o «X y Y» fija qué preguntas le tocan |
| `#### Lectura A` | Un texto de una lectura doble |
| `*La lectura trata sobre…*` | La introducción del grupo (primera línea en cursiva) |
| `(5)` dentro de una lectura | Número de línea; en Redacción, número de enunciado |
| `¹ *malacológica: …*` | Nota al pie |
| `**12.** enunciado` y líneas `A) …` | Una pregunta y sus opciones |
| `**[Descripción detallada de la figura]**` | La descripción de una figura (será su texto alternativo) |
| `## Claves …` con la tabla `| **N** | **B** | **B** | **D** |` | Las claves de las tres partes; en las abiertas, `1/9 *(o .111)*` |

## Figuras

Cada figura es `public/simulacro/figuras/<id>.webp`, donde `<id>` es el de la pregunta (`matematicas-34`) o del grupo (`matematicas-g2`, `lectura-g3`). Si existe la imagen, el importador la usa y la descripción pasa a texto alternativo. Para cambiar una figura, se reemplaza el archivo con el mismo nombre y se vuelve a importar.
