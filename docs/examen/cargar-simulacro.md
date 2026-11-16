# Cómo cargar o corregir el simulacro

El simulacro sale de la transcripción en Markdown de la Prueba de práctica de la PAA (ADR examen/0003).

## Volver a importar

```bash
node scripts/importar-simulacro.mjs "ruta/a/prueba_de_practica_paa.md"
```

El script escribe `src/data/simulacroPaa.json` y dice cuántas preguntas encontró por parte. Después:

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
