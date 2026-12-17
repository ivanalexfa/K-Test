---
name: paa-redaccion
description: Crea simulacros de Redacción (Parte 2) de la PAA del College Board con textos reales copiados literalmente, clave y retroalimentación estilo Guía, en un solo .md.
---

# paa-redaccion

Este skill produce una Parte 2 de la PAA (Redacción): 25 ejercicios en 30 minutos sobre cuatro segmentos con enunciados numerados. La meta es que un estudiante no distinga el simulacro de la prueba oficial, ni por los textos ni por la forma de los ítems ni por su dificultad.

La salida es un solo `.md` con cuatro partes: cuadernillo, clave, retroalimentación y fuentes. No se hacen PDF.

**Versión 6 (15/12/2026).** Incorpora el análisis de proceso (`../investigacion/redaccion-proceso.md`, v5): ficha de proceso por ítem (sección 12), códigos de error mínimos, pruebas de sí o no del juez y verificación calibrada con la oficial corrida en el mismo ensayo. `paa_red.py` comprueba las reglas que se pueden contar. El proceso pesa tanto como la forma: un ítem con la forma correcta pero cuyo distractor fuerte no representa el error dominante de su operación no mide lo que mide el oficial.

**Versión 10 (16/12/2026).** Añade las reglas del análisis complementario (`../investigacion/redaccion-analisis-complementario.md`): amplitud de las opciones, tiempo modelado por segmento, independencia entre ítems y equidad (sección 5.1). `capa_v2.py` las mide. La v9 está en `_desfasado/Redaccion/skill/versiones-anteriores/SKILL_v9.md`.

**Material de apoyo**

- `../investigacion/redaccion-analisis.md` es la investigación completa: taxonomía de los 43 ítems oficiales, longitudes, voz, defectos del oficial, Aprendo Libre y registro de errores. La versión viva está en https://claude.ai/artifact/MPwGJ1DrSUDZbEw6Vas64E.
- `tools/check_fuente.py` y `tools/paa_red.py` son los dos verificadores.
- `Redaccion/simulacros/NN-nombre/` (en la carpeta del proyecto) contiene las pruebas terminadas; `Redaccion/simulacros/02-prueba-redaccion-2/` sirve de ejemplo completo (la prueba 1 fue de entrenamiento y tiene defectos conocidos, anotados en su `decisiones.md`).

**Autoridad de las fuentes**

Las fuentes se consultan en este orden de autoridad:

1. Guía de estudio PAA: 5 ejemplos con explicación y 13 ejercicios con clave AABDACBCDCCCA.
2. Prueba de práctica, Parte 2: 25 ítems, con clave ABDCABCDCCBBDDACDCDADCCAD (página 47, impresa de cabeza).
3. Aprendo Libre: verde, azul y violeta. La amarilla es una copia de la oficial. Sirven solo como contraste: no tienen clave y tienen errores de diseño.

---

## 1. Plano de la Parte 2

Copiar exactamente este orden. Es el de la prueba de práctica, no el de Aprendo Libre. **Cuatro segmentos, con el reparto del oficial (9, 5, 6 y 5 ítems).** Aprendo Libre usa 5 segmentos y otro orden de operaciones; no se varía el plano con eso (decisión de Soham, 16/12/2026).

| Seg. | Texto | Palabras | Enunciados | Ítems | Operaciones en orden |
|---|---|---|---|---|---|
| I | Descriptivo concreto: lugar, paisaje, escena | 200-245 | 14-16 | 1-9 | Gen, Eli, Adi, Int (primera mitad) · Gen, Eli, Adi, Part (segunda mitad) · Int (todo) |
| II | Costumbrista o narrativo, mejor en primera persona | 170-215 | 10-13 | 10-14 | Gen, Eli, Adi, Part, Int |
| III | Divulgación: ciencia, salud, pensamiento científico | 245-310 | 16-22 | 15-20 | Gen, Eli, Eli, Adi, Part, Int |
| IV | Ensayo o reflexión abstracta | 265-320 | 14-17 | 21-25 | Eli, Eli, Part, Gen, Int |

**Totales.** Elisión 7, generalización 5, integración 5, adición 4, particularización 4.

**La dificultad sube por segmento.** El Segmento I es concreto y el IV es abstracto. Las claves de III y IV son más finas: una palabra entre varias, o una analogía.

**Letras.** No se equilibran, porque salen del orden del texto. La oficial da A5 B4 C8 D8. Controles (el script los aplica):
- ninguna letra puede pasar de 9 ni bajar de 4;
- dos ítems vecinos no tienen la misma clave;
- **10.2.3:** ninguna letra es clave en más de 2 de las 5 generalizaciones. Es más estricto que el oficial (4 de 5 en A), y se declara: en el oficial, «elegir la A cuando piden lo general» es un atajo.

**Sesgos de posición que el orden del texto produce y que se conservan:**

- En generalización, la clave tiende a la A, porque la oración temática va primero.
- En particularización, la clave tiende a la D, porque la expresión indirecta cierra el desarrollo.

Para mover la clave de una Gen: tomar un tramo cuya oración temática quede en medio (P10), o usar como distractor el sujeto o el marco que precede al predicado temático en la misma oración (*El boriqueño, ayudado de las mujeres,* antes de *trabajaba el venenoso tubérculo...*), o un tramo que empiece con la mitad que la clave no abarca (G-casi antes de la clave).

**Banco de práctica por operación.** Se permite un segmento suelto de 5 ítems, como los de la Guía (I a IV, uno por operación más uno de integración).

---

## 2. Textos: reales, humanos y literales

### 2.1 Regla absoluta

Los textos los escribió una persona y se publicaron en una edición identificable. Se copian palabra por palabra. La IA no escribe, no completa, no corrige ni moderniza la ortografía: se conservan *á*, *ó*, *sér* y *fué*.

Solo se permite:

- recortar por párrafos completos;
- quitar llamadas de nota `[n]` y rótulos de lista (`c)`, `d)`);
- normalizar espacios y pasar el `--` de Gutenberg a raya;
- cortar en enunciados y numerarlos.

La cursiva del autor se conserva.

**Por qué es tan estricto.** El College Board retoca sus textos para plantar redundancias limpias, como *Para nuestra defensa poseemos posibilidades de defensa* (P15). Nosotros no podemos hacerlo. Por eso se buscan textos que traigan sus propias redundancias: prosa del siglo XIX, ensayo, crónica y textos con enumeraciones largas.

### 2.2 Dónde conseguirlos

| Fuente | Acceso | Verificación | Uso |
|---|---|---|---|
| Project Gutenberg vía GITenberg en GitHub | `https://raw.githubusercontent.com/GITenberg/<repo>/master/<id>-0.txt` (o `-8.txt` en latin1, que se convierte con `iconv -f latin1 -t utf-8`) | `check_fuente.py`, palabra por palabra | Primera opción |
| Wikisource (con oldid), Ciudad Seva | Navegador integrado (el proxy bloquea curl) | Hash SHA-256 por párrafo | Segunda opción |
| NASA Ciencia en español | Navegador integrado | Hash por párrafo | Divulgación moderna (dominio público de EE. UU.) |

**Cómo buscar un repositorio.** Con `gh api -X GET search/repositories -f q="org:GITenberg <autor o tema>"`. El nombre del repositorio termina en `_<id>`. `gh api repos/GITenberg/...` está denegado, pero la URL raw con el nombre de archivo adivinado funciona.

Se descartan Wikipedia y las traducciones web, porque tienen errores de redacción y no son una edición publicada.

### 2.3 Qué texto sirve para cada segmento

| Seg. | Busca | Ejemplos que funcionaron | Ejemplos posibles |
|---|---|---|---|
| I | Descripción con adjetivación, figuras y un personaje o un lugar que aparece a mitad del texto (para la segunda mitad) | Darío, "Paisaje" (*Azul*) | Zeno Gandía (*La charca*), Alonso (*El gíbaro*), estampas de viaje |
| II | Escena de costumbres o narración breve, con un rasgo de personaje que el texto dice de forma indirecta | Larra, "La diligencia" | Alonso, Meléndez Muñoz, crónicas de Martí |
| III | Divulgación con oración temática clara y una clasificación o un proceso | Ramón y Cajal, *Reglas y consejos* | textos de higiene, ciencia o pedagogía del siglo XIX-XX |
| IV | Ensayo con tesis, redundancias de estilo y vocabulario abstracto | Hostos, *Moral social* | Rodó, Martí, Varona, Hostos (otros capítulos) |

**Puerto Rico y el Caribe.** Al menos un segmento debe tener autor o tema puertorriqueño o caribeño. La oficial lo hace en la mitad de sus segmentos: Guayama, el quiosco de café, Lares y la calle Cruz.

**Mezcla de épocas.** Los cuatro textos de la prueba 1 eran de 1835 a 1917, y todos los auditores lo señalaron: el léxico de época (*acémilas*, *colleras*, *acezando*) sube la carga de lectura sin subir la dificultad de la operación. Al menos uno de los cuatro debe ser del siglo XX tardío o actual (con licencia que lo permita, como NASA en español) o de léxico accesible.

**Sin conocimiento previo.** Ninguna clave puede exigir un dato de cultura que el texto no da (*mudaban de vara* exige saber que la vara era la insignia del corregidor).

**Contenido.** Debe ser específico, no de libro escolar: un texto genérico da ítems obvios (lección de Lectura). Hay que evitar temas que exijan conocimiento previo y textos con violencia o polémica gratuita.

### 2.4 Validez del texto (antes de escribir un solo ítem)

**A. Integridad**

- Edición identificable: autor, obra, año, editorial o número de Gutenberg.
- Archivo completo y en UTF-8.
- Cada párrafo es literal: `check_fuente.py` da OK.

**B. Longitud**

| Seg. | Palabras | Enunciados | Palabras por enunciado |
|---|---|---|---|
| I | 200-245 | 14-16 | 14-18 |
| II | 170-215 | 10-13 | 15-20 |
| III | 245-310 | 16-22 | 13-18 |
| IV | 265-320 | 14-17 | 18-24 |

Las palabras se cuentan **sin** los números de enunciado «(1)», «(2)»…, igual que `check_fuente.py`. El oficial da así 238, 189, 288 y 303 (con números daba 253, 200, 310 y 319; los rangos anteriores estaban inflados por eso).

Como solo se recorta por párrafos, se acepta hasta un 15 % de más. Es mejor eso que cortar un párrafo (el Hostos de la prueba 1 tuvo 366 palabras).

**C. Autonomía**

- No empieza con un pronombre sin antecedente, ni con "Pero" o "Por eso" referidos a algo omitido.
- No remite a capítulos ni a notas que no están.
- Abre y cierra una idea.

**D. Inventario.** Es el filtro que más textos descarta. Antes de aceptar el texto, hay que señalar en él:

1. **Gen:** una oración temática o un término paraguas por cada tramo de generalización.
2. **Eli:** una repetición limpia por cada elisión, con su primera mención antes.
3. **Adi:** una figura (metáfora, símil o personificación) en un tramo donde haya al menos tres fragmentos literales y descriptivos para los distractores.
4. **Part:** un rasgo dicho de forma indirecta y, además, de forma directa en otro lugar del tramo (el distractor fuerte).
5. **Int:** un propósito global que un título pueda nombrar, y una mitad que otro título pueda nombrar.

Si falta algo, se cambia de texto. No se fuerza el ítem.

**E. No repetido.** Consultar `Comun/fuentes/textos-usados.md` de la carpeta del proyecto, que es el registro completo. Hasta la prueba 2 ya se usaron:

- Darío, "Paisaje";
- Larra, "La diligencia", párrafo 3;
- Cajal, *Reglas y consejos*, cap. II c) y d);
- Hostos, *Moral social*, "Sociedad";
- Blasco Ibáñez, *La barraca*, cap. I (el amanecer en la huerta);
- Quiroga, "Nuestro primer cigarro" (el pozo y el cañaveral);
- Coll y Toste, *Prehistoria de Puerto-Rico*, cap. VIII (el casabe);
- Ingenieros, *El hombre mediocre*, "El clima del genio".

### 2.5 Corte en enunciados

El College Board no numera oraciones sino unidades que aíslan los fragmentos que serán opciones. Cortar en:

- punto;
- punto y coma;
- dos puntos;
- coordinación con *y* que abre una cláusula nueva: `(5) Fue construido en el 1938, (6) remodelado en el año 1993 (7) y aún conserva su fachada original`;
- subordinada pospuesta larga.

El Segmento III oficial tiene 22 enunciados en 288 palabras (sin contar los números).

No se corta dentro de una frase nominal ni deja enunciados de una o dos palabras.

En `examen.json`, el primer enunciado de cada párrafo (salvo el primero) lleva `¶`. Así se rearma el texto con sangría.

---

## 3. Formato del cuadernillo

```
Parte 2
30 minutos
25 ejercicios

NOTA
Los textos para esta prueba se tomaron de material impreso que presenta planteamientos para el análisis o evaluación. Las ideas contenidas en las lecturas son responsabilidad exclusiva de sus autores.

INSTRUCCIONES
Seleccione la MEJOR respuesta para cada uno de los ejercicios; luego llene el espacio de la letra correspondiente en la hoja de respuestas. Lea cuidadosamente.
```

El original escribe *Selecccione*: esa errata no se copia.

**Instrucción de cada segmento.** "Utilice el siguiente texto (Segmento I) para contestar los ejercicios del 1 al 9." Si el segmento tiene un solo ejercicio: "...para contestar el ejercicio 8."

**Numeración.** `(n)` va pegada antes de la primera palabra del enunciado, dentro del texto corrido. Un párrafo nuevo lleva sangría y continúa la numeración.

**Cierre.** Tras el último ítem va DETÉNGASE con la fórmula oficial: "Si termina antes de que se le avise, repase esta sección únicamente. No trabaje en ninguna otra parte de la prueba."

**Fuentes.** Decisión de Soham (15/12/2026): cada segmento va citado en el cuadernillo, debajo del texto, con autor, obra y enlace verificado (`enlace` en `examen.json`; el script la imprime). Al final del .md va además la ficha completa de la edición.

---

## 4. Plantillas de enunciado (literales)

Copiar palabra por palabra; solo cambian el tramo y el [tema] o el [rasgo].

| Op. | Plantilla | Palabras oficiales |
|---|---|---|
| Gen | Los enunciados del X al Y del Segmento N [describen / tratan sobre] [tema]. ¿Cuál de ellos recoge MEJOR su contenido general? | 21-30 |
| Eli | Los enunciados del X al Y del Segmento N [tratan sobre / tratan de / describen] [tema]. ¿Cuál de ellos puede omitirse sin perder información necesaria? | 23-31 |
| Adi | ¿Cuál de los siguientes enunciados le añade información y enriquece ESTILÍSTICAMENTE la secuencia de los enunciados del X al Y del Segmento N sin negar lo que en ellos se expresa? | 31, fija |
| Part | ¿Cuál de los siguientes enunciados del X al Y del Segmento N [expresa / describe] INDIRECTAMENTE MEJOR [rasgo]? | 21-24 |
| Int | ¿Cuál de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del X al Y del Segmento N? | 21, fija |

**Mayúsculas de énfasis.**

- MEJOR: Gen, Int y Part.
- ESTILÍSTICAMENTE: Adi.
- INDIRECTAMENTE: Part.
- La elisión no lleva mayúsculas.

**El [tema].** Es un sintagma nominal neutro que nombra el asunto del tramo, nunca su tesis. Por ejemplo: "un paisaje del campo", "el viaje en diligencia", "la sociedad".

**El [rasgo].** Nombra qué se busca sin decirlo con las palabras del texto. Por ejemplo: "la descripción de la estructura del teatro", "el gusto por las combinaciones a base de café".

**Prohibido en el stem:**

1. **Coincidencia léxica (regla 10.2.6, sustituye a «el stem no comparte palabras con las opciones»).** Si una palabra o un sinónimo cercano del stem, o de los stems y claves del mismo segmento, aparece en la clave, **cada** una de esas palabras aparece también en al menos un distractor. No se aplica a la particularización, donde la forma directa nombra el rasgo por definición; allí el rasgo del stem no puede ser sinónimo de la clave (*bullicio* ~ *discordante concierto*). El oficial la incumple 6 veces contando las opciones; aceptamos como máximo 1 caso por prueba, incluidas las pistas entre ítems: **más estricto que el oficial**, declarado.
2. La conclusión del texto.
3. Palabras que descarten por sí solas al distractor fuerte. Si el rasgo es "las autoridades" y el distractor fuerte habla de "empleados", el distractor muere por el stem.
4. Variantes de Aprendo Libre que el College Board no usa: "podría omitirse", "sin que se altere el contenido esencial", "caracteriza INDIRECTAMENTE", y tramos sin rango ("los enunciados del Segmento III").

---

## 5. Opciones

**Forma.**

- **Gen, Eli, Adi y Part:** fragmentos literales del tramo, en el orden del texto, con el número del enunciado: `... situado frente a la plaza pública... (3)`.
  - Se lleva `...` delante si el fragmento no abre el enunciado.
  - Se lleva `...` detrás si no lo cierra.
  - Un enunciado completo se copia con su punto final: `Son inconcebibles la una sin la otra. (6)`.
  - Si el enunciado continúa una oración (empieza en minúscula), el fragmento lleva `...` delante aunque abra el enunciado: `... y aún conserva su fachada original. (7)`. Si el enunciado no cierra oración (termina en coma, punto y coma o dos puntos), lleva `...` detrás: `Fue construido en el 1938,... (5)`.
  - El script hace todo esto; en `items.json` solo se escribe el fragmento.
- **Int:** títulos de 2 a 6 palabras, sin número y sin punto final, con mayúscula inicial. Los patrones "X, Y" y "X: Y" se permiten, pero los cuatro títulos del ítem deben ser paralelos (no uno solo con dos puntos).

**Literalidad.** P8 oficial cita *guarda en el interior* donde el texto dice *guarda el interior*. Por eso las opciones se generan por script, nunca a mano.

**Longitud.** No se igualan: el College Board no lo hace en Redacción, porque los fragmentos salen del texto.

| Op. | Opción media | Rango | Diferencia máxima en un ítem |
|---|---|---|---|
| Gen | 10 | 5-17 | 8 |
| Eli | 6 | 3-12 | 5 |
| Adi | 8 | 6-13 | 5 |
| Part | 8,5 | 5-17 | 9 (P23: 7 frente a 16) |
| Int | 5 | 2-9 | 3 |

**Regla anti-delación.** Si la clave es la opción más larga, al menos otra debe igualarla (±2 palabras). En elisión, la clave suele ser corta: incluir al menos un distractor igual de corto.

**Unicidad.**

- **Reutilización (10.3.1).** El oficial reutiliza fragmentos entre ítems de operaciones distintas (la clave de P13 es distractor de P11), y eso obliga a aplicar el criterio de cada operación. Se permite, con tres límites: nunca una clave dentro de otra clave (defecto de la prueba 1, ítems 10 y 11); la clave de un ítem no es distractor del ítem contiguo; y el mismo fragmento no se repite dentro de una misma operación. El script avisa de cada solape para revisarlo.
- **Pistas entre ítems (10.3.5).** La clave de integración puede compartir como mucho una idea o palabra con la clave de generalización del mismo segmento, como el oficial (P1 → P4), y el atacante sin segmento no debe acertar más integraciones que en el oficial.

### 5.1 Reglas del análisis complementario (calibradas con el oficial)

**Amplitud de las opciones** (Gen, Eli, Adi, Part). Es el número de enunciados que abarcan las cuatro opciones (máx − mín + 1). En el oficial va de 4 a 17, con mediana 7. Ningún ítem por debajo de 4 y mediana ≥ 7: con opciones apiñadas en dos enunciados, el alumno no busca en el tramo y el ítem se vuelve más fácil y más corto que el oficial. Para ganar amplitud sin sumar tiempo, se toman distractores de los extremos del tramo en ítems de generalización, adición o particularización, que solo releen entre opciones. Al ensanchar una elisión se relee desde 2 enunciados antes de la primera opción.

**Tiempo modelado por segmento** (sección 4.1 del análisis: segmento a 150 palabras por minuto una sola vez; enunciado y opciones a 150; relectura a 200; 10 s por ítem). Cada segmento ≤ su par oficial (I 676, II 472, III 604, IV 533 s) y el total ≤ 2,285 s. El largo del texto se elige dentro del rango de la sección 1: un segmento largo no se compensa después.

**Independencia** (eje 1). Lo mide `capa_v2.py` (claves en otro ítem) y lo revisa el juez:
- palabras de contenido del enunciado de un ítem que solo están en la clave de otro del mismo segmento: ≤ 8 pares, en ≤ 4 ítems (oficial). Un enunciado no nombra la clave de otro con las mismas palabras (en la prueba 2: el 6 decía *el despertar de la huerta* y la clave del 5 es *Despertaba la huerta*);
- claves que comparten una palabra que las distingue: ≤ 4 pares;
- claves de integración con una palabra tomada de otro ítem: ≤ 3 de 5;
- la clave de generalización como antecedente de la clave de elisión del mismo segmento: ≤ 1 por prueba.
- **La reutilización de fragmentos no es una cuota.** El oficial tiene 15 pares, pero es un efecto de segmentos cortos con muchos ítems, no una propiedad que el alumno note. Se permite (10.3.1) y no se fuerza.

**Equidad** (eje 4; pautas de revisión de equidad del College Board y ETS):
- ninguna palabra rara decide la clave o el distractor fuerte sin estar explicada en el tramo (oficial: 1 ítem, P22);
- ningún tema sensible como tema central (alcohol, drogas, violencia, riesgo de menores); las menciones laterales se anotan en `decisiones.md`;
- como mucho 2 de 4 segmentos de la misma región, y ningún ítem decidido por conocimiento regional;
- ningún ítem pide haber visitado, comprado o consumido algo de nivel alto;
- representación: buscar textos con personas de los dos sexos; si todo logro o autoridad es masculino, se anota (oficial: ninguna mujer en los cuatro segmentos; no se copia);
- ortografía antigua (*á*, *ó*, *fué*): pendiente de la decisión de Soham; hasta entonces se conserva (regla 2.1) y se anota cuántos ítems la llevan en las opciones.

**Dificultad** (eje 2). La dificultad oficial está en III y IV (fallos 14, 20, 50 y 35% con 4 corridas). La verificación de la sección 13 corre H, S1, S2 y otra Haiku sobre la prueba y el oficial en la misma sesión. Si un resolvedor falla con opción competidora, la clave debe ser esa competidora; si no la nombra, el ítem se revisa.

---

## 6. Diseño de cada operación

Cada operación tiene un mecanismo de clave y un distractor fuerte que lo imita. Primero se elige la clave en el inventario del texto, luego el distractor fuerte y por último los de relleno.

### 6.1 Elisión (7 por prueba)

**Qué mide.** Distinguir lo redundante de lo necesario. Según la Guía, lo que se presupone para lo que sigue no se elide.

**Subtipos de clave (catálogo oficial):**

| Subtipo | Ejemplo oficial | Ejemplo de la prueba 1 |
|---|---|---|
| Sinónimo en enumeración | *las transformaciones* tras *los cambios* (P22) | — |
| Glosa o pleonasmo | *cuesta arriba* tras *Subí la empinada calle* (G5) | *agobiados* tras *inclinaban... hasta rozar el césped* |
| Aposición explicativa | *una de las calles del casco urbano del pueblo* (P2) | — |
| Lugar o sujeto repetido | *En nuestra nariz* tras *La nariz* (P16) | — |
| Oración que reitera otra | *Son inconcebibles la una sin la otra* (P21) | — |
| Precisión innecesaria | *visitante isleño o extranjero*, ya incluido en *el que llega* (P6) | — |

**La clave tiene que pasar tres pruebas:**

0. **Antecedente señalable (10.2.1):** con número de enunciado, dentro del tramo y a no más de dos enunciados (el oficial está entre 0 y 2). Un sujeto elidido cuenta como mención; la distancia es la diferencia de números.
1. **Va después de su primera mención.** Una primera mención no se elide nunca, aunque parezca adorno. En la prueba 1, *uno de esos fuertes campesinos* glosaba *huaso* y se rechazó por eso.
2. **La oración queda gramatical sin ella.** Leerla en voz alta sin el fragmento. En la prueba 1, *o, mejor dicho,* dejaba la oración rota.
3. **Es la única redundancia de las cuatro opciones.**

**Distractores.**

- Información nueva y necesaria: un lugar, una fecha, un dato o un agente.
- El distractor fuerte es la primera mención de lo que la clave repite: parece igual de prescindible.
- **Conector o marcador como distractor (E-con, 10.3.4).** Es la trampa más eficaz del oficial (P16 *En realidad*, P6 *sobre todo*: 4 de 12 fallos de elisión). Se permite cuando el conector marca una relación (contraste, refuerzo, jerarquía, suma) que se pierde sin él, y la clave tiene un antecedente numerado indiscutible. Prescindible no es redundante: lo elidible es lo que «ya ha sido expresado» (Guía). Al menos 2 E-con por prueba.
- **Mínimo por ítem (10.1):** al menos un E-sec o un E-con.
- Con autores redundantes (Hostos, Larra, Rodó), revisar cada distractor. En la prueba 1, *sino colectivo* y *siendo natural el medio* también eran omitibles.
- No pueden ir dos redundancias entre las opciones. En la prueba 1 lo eran *con cierta pereza* y *agobiados*.
- Los distractores deben dejar la oración gramatical si se quitan, pero con información perdida. Un distractor que solo se descarta porque rompe la gramática (*las doctrinas* en *no solo..., sino...*) no mide la redundancia.
- La clave y su primera mención no van juntas como opciones contiguas del mismo enunciado (*con la lengua fuera* / *acezando*): el par delata que una sobra y vuelve el ítem una elección entre dos. El distractor fuerte puede ser la primera mención solo si está en otro enunciado.
- La sinonimia de la clave debe ser nítida (*los cambios* / *las transformaciones*). Un parecido de sentido (*el criterio* / *los principios directores*) o un atenuante que matiza otra afirmación (*al menos en muchos casos*) no basta: tres auditores lo rechazaron en la prueba 1.
- Una aposición que explica un dato (*en una época en que la plasticidad...*) no es redundante: aporta el porqué.

**Tramo.** De 3 a 10 enunciados. P17 oficial (15 enunciados para dos palabras) alarga la búsqueda sin hacerla más difícil.

**Las dos elisiones del mismo segmento** (III y IV) deben usar subtipos distintos.

### 6.2 Adición (4 por prueba)

**Qué mide.** Reconocer el fragmento que enriquece estilísticamente. En los 10 ítems oficiales, la clave es siempre lenguaje figurado y los distractores son literales.

**Clave.**

- **Símil:** *como el zumbido de las abejas dentro de un panal*.
- **Personificación:** *entre susurros roncos perseguía las hojas*, *engañar al calor*.
- **Metáfora:** *primera línea defensiva*, *parece haberse detenido el tiempo*.
- Ejemplos de la prueba 1: *sauces inclinaban sus cabelleras verdes* y *semejantes los hombres a los troncos*.

**Distractores.**

- Literales pero "vistosos": adjetivación intensa (*amor instintivo, profundo, invencible*), enumeraciones o nombres propios llamativos (*Ciudad de los Brujos*).
- Así el estudiante debe reconocer la figura y no solo "lo bonito".

**Grado de figuración (10.2.2), con la prueba del DLE por dominio.** Para cada opción: *lexicalizado* si una acepción del DLE cubre el dominio del uso (*faja* «franja», *huronear* «escudriñar», *guarida* «refugio», *disolver* «destruir», *la noche de los tiempos*); *intermedio* si solo lo cubre por extensión; *vivo* si ninguna acepción lo cubre (*asaltos* para un juego de niños, *pañuelos verdes* para huertos). La clave es intermedia o viva y es la **única** opción de mayor grado. Anáfora, antítesis y frase hecha no son claves. Un símil o una personificación con imagen cuentan como figura viva, salvo frase hecha registrada; la intensidad (A-int) cuenta como literal.

**Distractores mínimos (10.1):** en cada ítem, al menos un A-lex (metáfora lexicalizada) o un A-int (adjetivación intensa); en la prueba, al menos 2 A-lex. Es lo que hace el oficial (P3, P18): los distractores que «cumplen la mitad del criterio» son los que atraen. Ningún distractor puede ser una segunda figura viva (A-dob, defecto de P12).

**Si el texto no tiene una figura viva en el tramo que toca, se cambia el texto**, no se acepta una clave lexicalizada (prueba 2 v1, ítem 18: *la noche de los tiempos*).

**Prueba obligatoria.** Revisar cada distractor buscando figuras. Un verbo de persona aplicado a una cosa ya es personificación, y un *como* puede ser símil. P12 oficial tiene dos figuras (*engañar al calor* y *bautizan su café*); Aprendo Libre verde y violeta también. **Un solo fragmento figurado por ítem.**

**Tramo.** Amplio (1-8, 1-17). Puede haber otras figuras en el tramo, pero no entre las opciones.

### 6.3 Generalización (5 por prueba)

**Qué mide.** Encontrar el enunciado que recoge lo que los demás particularizan.

**Clave.**

- **Oración temática al inicio del tramo** (4 de 5 en la Parte 2): *La estructura externa del teatro es digna de admirarse*.
- **Oración temática en medio:** *sirven una gran variedad de mezclas de café*, P10, enunciado 7 de 1 a 11.
- **Término más amplio entre rasgos:** *me siento distinto* frente a *una confusa alegría*, *me animo* y *más activo* (G10).
- Ejemplos de la prueba 1: *bañaba de claridad áurea y perlada un recodo del camino* y *clasificarlos en lentos y rápidos* (Cajal).

**Distractores.** Detalles del mismo tramo (G-det), afirmaciones generales de otro aspecto o nivel (G-otro: el marco, la impresión, una conclusión) y, en al menos 1 de las 5 generalizaciones, un **G-casi**: otra oración temática que abarca solo una parte (la de una mitad del tramo). Ninguno debe abarcar a la clave.

**Prueba del juez (10.2.7):** al menos 3 oraciones del tramo son casos de la clave («caso de» = desarrolla, ejemplifica o detalla su predicado, no solo su tema); ningún distractor tiene como casos la mitad o más de las oraciones; ninguna oración fuera de las opciones es más abarcadora.

**Errores a evitar.**

- Armar el tramo antes de localizar la oración temática. En la prueba 1 (ítem 15), la verdadera temática quedó fuera de las opciones y el ítem cayó.
- Usar un tema del stem que no corresponda al tramo (Aprendo Libre azul).

**Longitud.** La clave suele ser larga (5 a 17 palabras). Aplicar la regla anti-delación.

### 6.4 Particularización (4 por prueba)

**Qué mide.** Reconocer la expresión INDIRECTA de un rasgo, una relación o un atributo.

**Recursos de clave (catálogo oficial):**

| Recurso | Ejemplo oficial | Rasgo del stem |
|---|---|---|
| Antonomasia | *la Ciudad del Grito* (por Lares) | dónde conoció a Luisa |
| Efecto por causa | *perseguido hasta la puerta de la calle por aullidos* | los efectos del ruido |
| Perífrasis | *múltiples consentidores del paladar* | el gusto por las combinaciones |
| Metáfora designativa | *Se trata de una complicada malla* | la defensa inmunológica |
| Analogía | *Igual que el concepto de cultura...* | la relación cultura-naturaleza |
| Hazaña por cualidad | *toscos hércules que detienen un toro* (prueba 1) | la fuerza del campesino |

**Distractores.**

- **El fuerte dice el mismo rasgo de forma directa (P-dir, obligatorio en cada ítem, como en 6 de 6 oficiales):** *en Lares* frente a *la Ciudad del Grito*, *dos niveles de gran elegancia* frente a *los secretos que guarda*. Es obligatorio en cada ítem: es lo que convierte el ítem en una pregunta de "indirectamente".
- Los otros dos son fragmentos del tramo ajenos al rasgo.
- Ningún distractor puede ser también indirecto. En la prueba 1, *suelen fatigarse pronto* era efecto por causa y competía con la clave.

**Condición previa.** Antes de escribir el ítem, señalar en el texto la forma indirecta y su equivalente directo. Si no hay forma directa, no hay ítem: Aprendo Libre violeta pregunta "indirectamente" con opciones todas directas.

**En un segmento,** los rasgos de los ítems de particularización deben ser distintos.

### 6.5 Integración (5 por prueba)

**Qué mide.** Elegir el título que resume todo el tramo. Mide el propósito, no el inventario: *Espera en la plaza* gana a *Una tarde tranquila en la plaza* porque el narrador espera impaciente.

**Ubicación.**

- Es la última pregunta de cada segmento.
- En el Segmento I hay además una de la primera mitad (ítem 4).

**Clave.**

- **Frase del texto:** *Amo la noche*.
- **Título nuevo que nombra objeto y rasgo:** *Las defensas inmunológicas del cuerpo humano*.
- **Propósito narrativo:** *Espera en la plaza*.

**Mínimo (10.1):** I-par e I-foc juntos en al menos 2 de las 5 integraciones (el oficial: P14, P25 y G6). Se aceptan también I-obj (solo el objeto, sin la postura) e I-amp. La clave recoge la postura o el propósito solo si el texto la tiene.

**Distractores.** Los cuatro tipos oficiales, de los que se eligen tres:

1. **Mitad del tramo.** Es obligatorio: exige leer todo. *Historia del Teatro Guayama*.
2. **Demasiado amplio:** *La zona histórica de Guayama*.
3. **Foco equivocado.** Lo que el texto rechaza, o el escenario en lugar del propósito: *Dualismo entre naturaleza y cultura*.
4. **Frase del texto que solo nombra el objeto:** *La negra inmensidad*.

**Pruebas obligatorias.**

- Probar la clave contra cada párrafo del tramo. En la prueba 1 (ítem 20), *El trabajo, creador del talento* solo cubría la primera mitad.
- Probar cada distractor contra el tramo entero, para que ninguno lo cubra también (defecto de P20 oficial).
- La clave no debe ser la suma literal de los dos distractores de mitad ("El trabajo" + "la lentitud"): eso se resuelve por mecánica. Mejor un título de propósito con una sola idea.
- La clave de la integración total no repite la palabra central de la clave de generalización del mismo tramo (*ser viviente* / *organismo natural... vivo*).
- Los títulos deben ser paralelos y concordar en género con el texto. Aprendo Libre escribe *El maracuyá* para *la maracuyá*.
- El Int de la primera mitad (ítem 4) y el total (ítem 9) no comparten palabras clave. En la prueba 1, la cadena *recodo* los delataba.

---

## 7. Retroalimentación

La Guía da la fórmula (4 de sus 5 explicaciones empiezan «Este ejercicio es de…»; la de generalización dice «Este es un ejercicio de…»). El simulacro usa **siempre** la fórmula fija, por decisión del proyecto, y la amplía con el distractor fuerte. La extensión es de 60 a 110 palabras.

```
Este ejercicio es de [operación]. La respuesta correcta es la opción (X) porque *[fragmento clave]* [mecanismo: qué repite / qué figura es / qué abarca / cómo dice el rasgo sin nombrarlo / qué cubre del tramo]. La opción (Y) es la más tentadora porque [razón], pero [por qué falla]. Las opciones (Z) y (W) [razón común: aportan información nueva / son literales / son detalles / no tratan el rasgo / cubren solo una parte].
```

**Reglas.**

- Siempre "Este ejercicio es de [operación]". Para nombrar la operación se usa el sustantivo: elisión, adición, generalización, particularización, integración.
- Se nombra la clave como "opción (X)" y se descartan las otras tres letras.
- Los fragmentos citados van en cursiva; el script lo hace.
- Para elisión, se cita la primera mención que la clave repite, con su número de enunciado.
- Para particularización, se cita la forma directa que la clave evita.
- La retro se escribe después de fijar las opciones definitivas. En la prueba 1 (ítem 2), la retro explicaba un fragmento que ya no estaba.
- **Si la retro necesita forzar** ("aunque podría pensarse que...", "en cierto modo..."), el ítem está mal: se rehace el ítem, no la retro.

---

## 8. Archivos y herramientas

```
Redaccion/simulacros/NN-nombre/
  examen.json     segmentos: id, archivo, autor, obra, edicion, url, items [ini, fin], enunciados [...] (¶ = párrafo nuevo)
  items.json      [{n, seg, op, stem, opts: [4 fragmentos] | titles: [4 títulos], key}]
                  un fragmento que aparece en dos enunciados se da como {"t": "...", "e": n}
  feedback.json   lista paralela a items.json
  fuentes/        generado por check_fuente.py (párrafos verificados)
  alumno.txt      generado (cuadernillo sin clave, para la resolución a ciegas)
  <nombre>.md     generado (entregable)
```

**Pasos.**

1. Descargar los libros a una carpeta temporal (el scratchpad de la sesión, nunca dentro del proyecto) y verificar el texto con `python tools/check_fuente.py Redaccion/simulacros/NN-nombre <carpeta-temporal>/libro1.txt ...`. Debe dar OK en cada segmento y reporta palabras y enunciados.
2. Escribir los ítems y la retro y verificar con `python tools/paa_red.py Redaccion/simulacros/NN-nombre`. El script comprueba:
   - que las opciones sean literales y estén en orden y dentro del tramo;
   - que no haya fragmentos repetidos;
   - que la retro nombre la operación, la clave y las tres letras restantes;
   - la longitud del stem.

   También cuenta las letras y genera `alumno.txt` y el `.md`.
3. Corregir todo lo que el script marque antes de pasar a la revisión.

---

## 9. Revisión hasta 95

### 9.1 Autorrevisión con checklist (antes de cualquier agente)

**Texto**

- [ ] Literal, verificado por script, recortado solo por párrafos
- [ ] Autónomo
- [ ] Inventario completo (sección 2.4 D)
- [ ] Enunciados cortados en cláusulas como el oficial
- [ ] No usado antes; al menos un segmento puertorriqueño o caribeño

**Cada ítem**

- [ ] Plantilla literal; el tema o rasgo no comparte palabras con las opciones ni delata la conclusión
- [ ] Opciones literales y en orden; ninguna repetida en otro ítem
- [ ] Clave única: leer cada distractor como si fuera la clave y buscar un argumento a su favor
- [ ] Eli: repetición posterior, oración gramatical sin ella, ningún distractor omisible
- [ ] Adi: un solo fragmento figurado
- [ ] Gen: la clave abarca a las otras tres
- [ ] Part: distractor directo presente; ningún otro distractor indirecto
- [ ] Int: clave probada contra cada párrafo; distractor de la mitad; títulos paralelos
- [ ] La longitud no delata la clave

**Prueba completa**

- [ ] Plano exacto (sección 1); letras entre 4 y 9
- [ ] Gen e Int del mismo tramo no se delatan entre sí
- [ ] Ningún stem delata la clave de otro ítem
- [ ] Erratas revisadas en todo lo que redactamos (stems, títulos, retro), no en los textos

### 9.2 Verificación de proceso (sustituye a la resolución a ciegas y a la auditoría por rúbrica)

Sección 13. La 9.2 antigua y la 9.3 quedan como referencia histórica.

### 9.2-bis Resolución a ciegas (histórica)

Un agente Sonnet nuevo recibe solo `alumno.txt` y resuelve marcando su seguridad por ítem.

- **Calibración:** debería fallar entre 2 y 5 de 25.
  - Si falla 0, la prueba es más fácil que la oficial: subir la cercanía del distractor fuerte o la finura de la clave.
  - Si falla más de 6, revisar las claves dudosas.
- Cada fallo se analiza: si el agente defendió su respuesta con un argumento sostenible, hay dos claves y el ítem se rehace. Si aplicó mal una regla (por ejemplo, eligió una primera mención en elisión), es dificultad real.

### 9.3 Auditoría

Un auditor Opus nuevo, que no ha visto rondas anteriores, recibe el `.md`, el análisis (`Redaccion/investigacion/redaccion-analisis.md`) y la rúbrica de 100 puntos:

| Criterio | Puntos |
|---|---|
| Fidelidad al formato y a las plantillas | 15 |
| Unicidad y solidez de las claves | 25 |
| Calidad de los distractores | 20 |
| Dificultad comparable a la oficial | 15 |
| Textos (autenticidad, adecuación) | 10 |
| Retroalimentación | 15 |

**Calibración obligatoria.** El mismo auditor califica también la Parte 2 oficial con la misma rúbrica. La oficial sacó 91 en la prueba 1. Si el auditor da a la oficial mucho menos de 90, es demasiado severo y se interpreta su nota en relación con ella.

**Meta (decidida por Soham el 14/12).** La oficial no llega a 95 con esta rúbrica (saca de 88 a 92), así que la meta es relativa: el simulacro iguala o supera la nota que el mismo auditor da a la Parte 2 oficial, en dos auditorías seguidas con auditores distintos.

**Ritmo de cambios.**

- Aplicar solo los hallazgos sostenibles.
- No deshacer un cambio de una ronda anterior sin una razón más fuerte que la que lo motivó: los auditores nuevos encuentran detalles nuevos cada vez.
- Tras cada cambio, volver a correr `paa_red.py`.

**Meseta.** Si cuatro rondas seguidas quedan en la misma franja (en la prueba 1: 82 a 85 frente a 88-92 de la oficial, es decir, unos 92 relativos), el límite ya no está en los ítems sino en los textos: cambiar el segmento que más fallos acumula en vez de seguir parchando.

**Ruido del auditor.** Con la misma prueba, auditores distintos dan ±3 puntos y cada uno encuentra defectos nuevos. Un parche puede crear un defecto peor (en la prueba 2, cambiar un título de mitad en el ítem 9 creó una doble clave y bajó la nota de 87 a 84). Antes de aceptar un arreglo, volver a pasar las preguntas de 9.1 sobre el ítem cambiado y sobre los ítems de su mismo segmento.

**Lecciones de la prueba 2 (rondas 1 a 11).**
- La metáfora lexicalizada (*huroneando*, *la noche de los tiempos*) y la palabra rara (*diluviano*, *incontrastable*) no son buenas claves: la dificultad sale del léxico, no de la operación.
- Un rasgo de particularización con adjetivo evaluativo dentro de la clave (*la mejor flor de harina*) se lee como forma directa. El rasgo debe inferirse, no leerse.
- El stem no comparte palabra con ninguna opción ni con la clave de otro ítem (ítems 5, 8 y 23: *luz*, *animal*, *ingenio*).
- La forma directa no va siempre justo después de la clave: alternar su posición entre los cuatro ítems de particularización.
- Integración: un distractor cubre la mitad del tramo, otro un solo paso, y ninguno es subconjunto de otro. Ningún título puede repetir la idea de la clave de generalización del mismo segmento.
- Elisión: ningún distractor se descarta solo por la gramática (*vuela y vuela*, *preparan su advenimiento*), y dos distractores paralelos (*como artista ó profeta* / *como inventor ó filósofo*) se eliminan juntos: usar solo uno.
- Las cuatro opciones no salen de un mismo enunciado, y la clave no es por mucho la opción más corta.
- Si la resolución a ciegas pasa de 23/25, la prueba quedó fácil: endurecer distractores, no claves.

### 9.4 Registro de errores

Todo error nuevo se anota en la sección "Registro de errores" de `Redaccion/investigacion/redaccion-analisis.md` (y en el doc vivo) con la regla que lo evita. Si la regla es general, se sube a este SKILL.md.

---

## 10. Entregables y guardado

Todo se guarda directamente en la carpeta del proyecto (`Proyecto PAA (Claude)`). Solo .md, .json, .txt y scripts.

1. `Redaccion/simulacros/NN-nombre/<nombre>.md`: cuadernillo, clave, retroalimentación y fuentes (autor, obra, edición y enlace de verificación).
2. Los textos nuevos en `Comun/fuentes/textos-usados.md`.
3. El estado actualizado en `README.md`.
4. Las notas de auditoría y las lecciones nuevas en `Redaccion/investigacion/redaccion-analisis.md` (sección "Registro de errores"); si la regla es general, también en este SKILL.md.

---

## 11. Por qué cada regla (respaldo)

| Regla | Evidencia |
|---|---|
| Plano y orden de operaciones | Conteo ítem por ítem de la Parte 2 oficial y de la Guía (`Redaccion/investigacion/redaccion-analisis.md`, "Conteo") |
| Clave de adición siempre figurada | 10 de 10 ítems oficiales |
| La elisión no toca primeras menciones | Guía, explicación del ejemplo 3; los 11 ítems oficiales |
| Distractor directo en particularización | G4, P8, P13, P19 |
| Distractor de la mitad en integración | P4, P9, P20; error del ítem 20 de la prueba 1 |
| Un fragmento figurado por ítem | Defecto P12 oficial; Aprendo Libre verde y violeta |
| Ningún marcador como distractor de elisión | Defecto P6 y P16 oficiales |
| Opciones por script | Defecto P8 oficial; transcripciones de Aprendo Libre |
| Stem sin palabras de la clave | Ítems 5 y 13 de la prueba 1 |
| Calibrar al auditor con la oficial | Prueba 1: notas de 78 a 94 para el mismo material; la oficial sacó 91 |
| Códigos mínimos de distractor | `redaccion-proceso.md` 5 y 10.1: atraen los distractores que cumplen la mitad del criterio |
| E-con permitido | P16 y P6: 4 de 12 fallos oficiales de elisión |
| 10.2.3 (letra de Gen) | Parte 2: 4 de 5 generalizaciones en A; atajo de posición |

---

## 12. Ficha de proceso por ítem (`items.json`, campo `proceso`)

```json
"proceso": {
  "objeto": "antecedente (7) «el níquel, el cobre y el zinc» → clave (7) «de los tres metales»",
  "paso": "ver que «la mezcla» ya se sabe de qué es",
  "error_dominante": "E-sec",
  "distractores": {"A": "E-sec", "B": "E-fig", "D": "E-sec"},
  "alcance_opcion": "complemento de «la mezcla» en (7)",
  "pistas_entre_items": "...",
  "atajo_bloqueado": "la clave no es la más corta; hay una figura que parece adorno"
}
```

**Antes de escribir el ítem** se señala en el texto el objeto de la operación: el par antecedente-repetición (Eli), la figura viva única (Adi), la oración abarcadora y lo que abarca (Gen), las partes del tramo (Int), la expresión indirecta y su equivalente directo (Part). Si no se puede señalar, no hay ítem.

**Códigos** (definiciones y ejemplos oficiales en `redaccion-proceso.md`, sección 5):
- Eli: E-sec, E-con, E-pre, E-pri, E-res, E-ext, E-enu, E-fig.
- Adi: A-int, A-lex, A-nom, A-lit, A-ret (A-dob prohibido).
- Gen: G-det, G-casi, G-otro.
- Int: I-par, I-amp, I-foc, I-obj, I-exc.
- Part: P-dir, P-aje, P-otr.

**Error dominante por operación** (el distractor fuerte lo representa): elisión, prescindible no es redundante (E-sec, E-con); adición, intensidad o figura muerta no son estilo (A-int, A-lex); generalización, abarca pero menos (G-casi); integración, una parte no es el todo (I-par); particularización, decirlo no es aludirlo (P-dir).

**Exigencias por prueba (las comprueba `paa_red.py`):** E-sec o E-con en cada elisión; A-lex o A-int en cada adición y 2 A-lex en la prueba; G-casi en al menos 1 generalización; I-par + I-foc en 2 integraciones; P-dir en cada particularización; ningún A-dob; ficha con los tres distractores codificados.

**Retroalimentación con proceso.** La retro nombra el error de cada distractor con las palabras del código: «es una metáfora gastada, el diccionario ya la registra» (A-lex), «marca un contraste que se pierde sin él» (E-con), «dice el rasgo de forma directa» (P-dir), «solo abarca la primera mitad» (G-casi o I-par).

---

## 13. Verificación calibrada con la oficial (`redaccion-proceso.md` 10.4)

**El juez se calibra solo con la oficial:** todo umbral se fija con lo que hace la Parte 2 oficial corrida en el mismo ensayo, con los mismos agentes. La oficial pasa por definición; nuestra prueba tiene que llegar a su nivel. Nunca un umbral más laxo que el de la oficial.

1. **Resolvedores con el segmento:** H (Haiku), S1 y S2 (Sonnet), sin la clave, con justificación y cita. Cada agente resuelve **la oficial y la nuestra en la misma corrida**.
   - Solo cuentan las trampas válidas: los fallos oficiales en P8, P12, P17, P20, P21 y P22 (ítems discutibles que no copiamos) se excluyen; en la nuestra se excluyen los ítems que incumplan una regla.
   - **Criterio:** (a) suma de fallos válidos ≥ 60 % de la oficial; (b) ítems con al menos 1 fallo válido ≥ oficial − 1. Más dificultad no es defecto por sí sola: se revisa ítem por ítem.
   - Se compara el perfil por segmento y por operación.
2. **Atacante sin segmento.** Solo en elisión cuenta el número (aciertos ≤ oficial + 1). En las demás operaciones se revisa la **pista** usada: válida si es la operación misma («la figura evidente», «la más abarcadora»); inválida si es palabra del stem, pista entre ítems, longitud, posición o gramática.
3. **Revisión de ítems marcados.** Un ítem se marca si 3 de 3 resolvedores con texto eligen el mismo distractor, si un acierto sin texto usa una pista inválida, o si un resolvedor defiende otra opción con un argumento del texto. Un Opus revisa solo los marcados con las pruebas de sí o no de 10.2.7 (secciones 6.x). Que todos elijan la misma opción no prueba que la clave esté mal.
   Pruebas de sí o no del juez, por operación (resumen de `redaccion-proceso.md` 10.2.7, pendientes de la última auditoría):
   - **Elisión:** el antecedente se señala con número de enunciado; un sujeto elidido cuenta como mención; la distancia es la diferencia de números (0 a 2).
   - **Adición:** un símil o una personificación con imagen cuentan como figura viva, salvo frase hecha registrada en el DLE; el A-int cuenta como literal; la clave es intermedia o viva y es la única de mayor grado.
   - **Generalización:** al menos 3 enunciados del tramo son casos de la clave; ningún distractor abarca **todos** los casos de la clave, dicho con números de enunciado; ninguno tiene como casos la mitad o más del tramo; ninguna oración fuera de las opciones es más abarcadora.
   - **Integración:** se aceptan I-foc (partes cubiertas con el foco o la postura equivocados) e I-obj; la «postura» solo cuenta si el texto la tiene.
   - **Particularización:** una opción es sinónima, y por tanto forma directa, si el DLE define la clave con la palabra del rasgo.
4. **Capa v2 frente al oficial** (`tools/capa_v2.py <carpeta> referencia/red_oficial.json`): clave más larga, coincidencia léxica con el enunciado, absolutos, largo del tramo, distancia de la elisión a su antecedente (anótala en `proceso.objeto` como «antecedente (a) … → clave (b)»), independencia, orden, palabras, amplitud de las opciones (mínimo y mediana) y tiempo modelado por segmento (5.1). El umbral es el valor del oficial. Al elegir texto, busca repeticiones entre enunciados para las elisiones: el oficial pone el antecedente en el enunciado anterior en 5 de 7.
5. **Revisión final por script:** 25 ítems, 30 minutos, letras 4-9, sin vecinos iguales, 10.2.3, fichas completas.



## Descargo en el cuadernillo (decisión de Soham, 17/12/2026)

Como hace el College Board, el cuadernillo que ve el estudiante lleva un descargo en la NOTA que va antes de las instrucciones. Lo pone el generador (`paa_red.py`, en el .md, el PDF y `alumno.txt`), así que sobrevive a cada regeneración: no lo escribas a mano ni lo quites.
- Sobre los textos: «Las ideas y opiniones expresadas en los textos pertenecen a sus autores y no representan necesariamente las de KEY INSTITUTE. Los textos son propiedad de sus autores y se citan con fines educativos.»
- Sobre la marca: «PAA es una marca del College Board, que no está afiliado a KEY INSTITUTE ni respalda este material.»
- Nada de lo que ve el estudiante dice «oficial» (ni «prueba oficial», ni una opción con esa palabra). La comparación con la prueba de práctica del College Board va solo en `decisiones.md` y en la ficha técnica para el docente.
