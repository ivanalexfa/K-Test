# 0005 · Menos clics al responder: avance automático y teclado

- **Estado:** Aceptada
- **Fecha:** 2026-11-15
- **Módulo:** examen
- **Autores:** Soham, con Claude Code (skill `ui-ux-pro-max`)

## Contexto

Responder costaba dos clics por pregunta (elegir y «Siguiente»): 257 clics para el simulacro completo. Soham pidió reducir los clics al máximo, por ejemplo pasando a la siguiente pregunta al responder, sin perder la posibilidad de volver.

Se midió con pruebas de usuario automatizadas (`scripts/pruebas-usuario.mjs`): cada tarea empieza en el inicio del estudiante y termina en el solucionario, y cuenta los clics o toques. Escribir una respuesta abierta cuenta como un clic.

## Decisión

1. **Avance automático:** al responder por primera vez una pregunta de opción múltiple, pasa sola a la siguiente a los 0.35 s, para que se alcance a ver la opción elegida. En la última pregunta de una parte abre la confirmación para cerrarla o entregar.
2. **Al cambiar una respuesta se queda:** si se vuelve a una pregunta (con «Anterior», las flechas o el mapa) y se cambia la respuesta, no avanza. Así revisar no es una carrera.
3. **Se puede apagar:** el interruptor «Avanzar al responder» está en el mapa de preguntas y se recuerda en el navegador. La skill pide que todo avance automático tenga cómo detenerse.
4. **Teclado:** A–D (o 1–4) responde, ← y → cambian de pregunta, y Enter en la respuesta abierta pasa a la siguiente. El mapa lo recuerda en una línea.
5. **Accesibilidad:** al llegar a una pregunta, el foco pasa a ella y el contador del pie («Pregunta 5 de 14») se anuncia a los lectores de pantalla. En el mapa, cada casilla dice primero su número y al final «marcada».

## Resultado

| Tarea | Antes | Ahora |
| :--- | :---: | :---: |
| Sprint M-01, 14 preguntas (2 abiertas) | 31 | 19 |
| Sprint L-02 con lectura doble, 13 preguntas | 29 | 16 |
| Simulacro completo, 125 preguntas | 257 | 142 |
| Sprint R-01 marcando 2 y volviendo a ellas | sin completar | 28 |

Es igual en escritorio y en celular. Con el teclado, el simulacro completo baja todavía más: una tecla por pregunta.

## Alternativas consideradas

- **Avanzar siempre, también al cambiar una respuesta:** más clics ahorrados, pero al revisar desde el mapa se saldría de la pregunta que se quería revisar.
- **Sin interruptor:** más simple, pero la skill pide que se pueda detener cualquier avance automático, y algunas personas prefieren repasar antes de pasar.

## Consecuencias

- `e2e/simulacro.spec.ts` revisa que avance al responder, que se quede al cambiar, el teclado y el interruptor.
- `npm run pruebas-usuario` (con la app abierta) vuelve a medir los clics.
