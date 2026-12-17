# Juez «distancia a la fuente» (Matemáticas v5)

Para cada ítem del archivo de entrada tienes NUESTRO ítem y las FUENTES de su patrón (todas: oficial P, Guía GE/GP, Aprendo Libre AZ/VI/AM/VE) más el oficial de la misma posición.

Para cada par (nuestro, fuente) responde: ¿es **el mismo ítem con otros números o contexto**? Es decir, la misma estructura (mismos datos dados, en la misma representación) Y la misma pregunta (misma incógnita, en el mismo sentido). Si cambia la incógnita, el sentido (se da el resultado y se pide un dato) o la representación (tabla ↔ gráfica, palabras ↔ figura, datos sueltos ↔ diagrama), NO es el mismo.
- Veredicto del ítem: **"cerca"** si es el mismo ítem que AL MENOS UNA fuente; **"lejos"** si no lo es de ninguna.
- Sé estricto: cambiar «manzanas» por «naranjas», los números, el orden de los datos o el nombre de la figura NO lo aleja.

**Regla extra para el oficial de la misma posición (auditoría Opus, 17/12/2026).** Si una fuente es el oficial de la MISMA posición (P<n>, o su copia en la Amarilla, AM<n>), invertir la pregunta o cambiar la incógnita NO basta: el alumno que hizo la prueba de práctica reconoce el ítem por su marco. Contra esa fuente el veredicto es «cerca» salvo que cambien también la representación o el marco del enunciado (el contexto y la oración inicial, la plantilla de la expresión o de la figura).

Salida: JSON `{"<n>": {"veredicto": "lejos"|"cerca", "fuente_mas_cercana": "<id>", "motivo": "una frase: qué comparten y qué cambia"}}` en el archivo que te indiquen. Responde con la lista de los "cerca".
