# 0008 · Entrada digital simplificada y guía visual animada para respuesta abierta

- **Estado:** Aceptada
- **Fecha:** 2026-12-18
- **Módulo:** examen
- **Autores:** Iván Figueroa, con Antigravity

## Contexto

En los ejercicios 46 al 55 de Matemáticas (respuesta abierta numérica), la interfaz anterior combinaba un `<input>` con cuatro casillas fijas duplicadas al lado (`[ · | · | · | · ]`) e imprimía dentro de `<details>` las instrucciones textuales completas de la hoja de respuestas en papel (mencionando «oscurecer círculos» y «folleto»). Esto confundía a los aspirantes en web y celular, ocultaba la barra `/` en teclados decimales móviles y marcaba error visual inmediato mientras el estudiante apenas empezaba a escribir una fracción (`2/`) o decimal (`.`).

## Decisión

1. **Entrada digital única (`src/components/examen/RespuestaAbierta.tsx`):**
   - Se eliminan las casillas ópticas duplicadas junto al campo de texto; queda un único campo (`inputMode="decimal"`, máximo 4 caracteres) con contador inline (`0/4`) y normalización de `,` a `.`.
   - Se agregan botones táctiles conectados (`.`, `/` y `Borrar`) con foco devuelto al campo para facilitar fracciones en dispositivos móviles.
   - La validación sigue el principio de validar tras interactuar: los estados intermedios (`2/`, `.`) muestran ayuda neutra mientras el foco sigue en el campo y solo marcan `aria-invalid="true"` al salir (`blur`) o ante errores estructurales (`/5`, `2/0`, doble `/` o doble `.`), mientras los valores válidos muestran su tipo (entero, decimal o fracción). Las fracciones no muestran su valor decimal, porque la Parte 3 es sin calculadora.
2. **Guía visual animada en lugar del texto de papel:**
   - `<details>` muestra «Cómo escribir tu respuesta» con 4 pasos interactivos (`1. Entero`, `2. Decimal`, `3. Fracción`, `4. Reglas`).
   - Los pasos 1 al 3 reproducen una secuencia animada carácter a carácter (`34`, `.778`, `7/9`) con insignia de formato y chips visuales de ejemplos aceptados/no aceptados, botón explícito de `Pausar` / `Reproducir` (WCAG 2.2.2) y respeto automático de `prefers-reduced-motion: reduce`.
   - El paso 4 resume qué se acepta y qué no en una tabla comparativa sin referencias a papel o círculos ópticos.

3. **Ejemplos que no son respuestas:** ningún ejemplo del campo, los avisos o la guía puede coincidir con la clave de un ejercicio del 46 al 55. Lo revisa `RespuestaAbierta.test.tsx`; si cambia la prueba y coincide alguno, se cambia el ejemplo.

## Alternativas consideradas

- **Mantener las 4 casillas fijas como 4 inputs separados:** empeora el pegado de valores, rompe el foco con lector de pantalla y obliga a saltar manualmente entre dígitos (descartado según prácticas modernas de formularios numéricos).
- **Usar un GIF o video externo en las instrucciones:** suma peso de descarga, no se adapta al tema claro/oscuro (`data-tema="oscuro"`) ni respeta `prefers-reduced-motion` sin trabajo extra.

## Consecuencias

- La vista de pregunta abierta es nativa al medio digital, funciona a 320 px y en modo oscuro, y facilita introducir fracciones y decimales sin errores prematuros.
- La cobertura automatizada vive en `src/components/examen/RespuestaAbierta.test.tsx` y `e2e/respuesta-abierta.spec.ts`.
