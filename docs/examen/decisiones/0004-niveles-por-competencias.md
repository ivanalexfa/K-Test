# 0004 · Puntaje de la PAA y niveles por competencias en lugar de porcentajes

- **Estado:** Aceptada
- **Fecha:** 2026-11-15
- **Módulo:** examen (también estudiante y docente)
- **Autores:** Soham, con Claude Code (skills `frontend-design` y `ui-ux-pro-max`)

## Contexto

Las pantallas mostraban «Precisión» en porcentaje y el progreso mezclaba simulacros y sprints. Soham pidió un enfoque de evaluación por competencias: que el estudiante vea su puntaje en la escala de la PAA y su nivel, que su meta sea llegar al nivel más alto, y que hacer sprints no le baje el progreso.

Cómo califica la PAA:
1. **Puntaje crudo:** se cuentan solo las respuestas correctas, de Lectura y Redacción juntas (70 como máximo) y de Matemáticas (55) por separado.
2. **Equiparación:** el College Board convierte esos aciertos a una escala de 200 a 800 por área, y ajusta las diferencias de dificultad entre versiones. El total va de 400 a 1600.

## Decisión

1. **Escala:** cada área va de 200 a 800 con una conversión lineal (`200 + aciertos/total × 600`). Como la tabla de equiparación no es pública, se muestra como **«Puntaje estimado»** y una nota lo explica.
2. **Niveles** del total de 400 a 1600. Los límites que se dieron se tocaban (800, 1100 y 1300); cada uno empieza el nivel de arriba:

   | Nivel | Puntaje |
   | :--- | :--- |
   | Emergente | 400 a 799 |
   | En desarrollo | 800 a 1099 |
   | Satisfactorio | 1100 a 1299 |
   | Competente | 1300 a 1600 |

3. **El progreso es el último simulacro.** Inicio, Mis resultados y el docente muestran el puntaje y el nivel del simulacro más reciente, con una escala de cuatro celdas en la que el nivel actual va en azul y la frase «Te faltan 80 puntos para Satisfactorio».
4. **Los sprints no cuentan para el progreso.** Muestran sus aciertos y un **nivel estimado del tema**: su puntaje de área × 2, con la etiqueta «estimado del tema».
5. **Sin semáforo.** Los niveles no usan rojo ni amarillo: es una escala de competencias que se recorre, no una nota que se aprueba o se reprueba.
6. **En el docente:**
   - La lista de estudiantes muestra el último simulacro, el nivel y el puntaje de cada área.
   - El filtro «Desempeño» filtra por nivel, o por «Sin simulacro».
   - El resumen cuenta cuántos están en Emergente.

## Alternativas consideradas

- **Promedio de todos los intentos:** un sprint difícil bajaría el progreso, que es justo lo que se quería evitar.
- **Mejor simulacro:** se ve bien, pero no refleja cómo va el estudiante ahora. Se muestra aparte, en la ficha del docente.

## Consecuencias

- `src/estado/puntaje.ts` concentra la escala, los niveles y la meta, con pruebas en `examenes.test.ts`.
- Si Key consigue la tabla oficial de conversión, basta con cambiar `escalaArea` y quitar la palabra «estimado».
