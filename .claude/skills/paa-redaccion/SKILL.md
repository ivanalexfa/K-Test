---
name: paa-redaccion
description: Crea simulacros de Redacción (Parte 2) de la PAA del College Board con textos reales copiados literalmente, clave y retroalimentación estilo Guía, en un solo .md.
---

# paa-redaccion

Este skill produce una Parte 2 de la PAA (Redacción): 25 ejercicios en 30 minutos sobre cuatro segmentos con enunciados numerados. La meta es que un estudiante no distinga el simulacro de la prueba oficial, ni por los textos ni por la forma de los ítems ni por su dificultad.

La salida es un solo `.md` con cuatro partes: cuadernillo, clave, retroalimentación y fuentes. No se hacen PDF.

**Material de apoyo**

- `analisis.md` es la investigación completa: taxonomía de los 43 ítems oficiales, longitudes, voz, defectos del oficial, Aprendo Libre y registro de errores. La versión viva está en https://claude.ai/artifact/MPwGJ1DrSUDZbEw6Vas64E.
- `tools/check_fuente.py` y `tools/paa_red.py` son los dos verificadores.
- `pruebas/prueba-N/` contiene las pruebas terminadas; `pruebas/prueba-1/` sirve de ejemplo completo.

**Autoridad de las fuentes**

Las fuentes se consultan en este orden de autoridad:

1. Guía de estudio PAA: 5 ejemplos con explicación y 13 ejercicios con clave AABDACBCDCCCA.
2. Prueba de práctica, Parte 2: 25 ítems, con clave ABDCABCDCCBBDDACDCDADCCAD (página 47, impresa de cabeza).
3. Aprendo Libre: verde, azul y violeta. La amarilla es una copia de la oficial. Sirven solo como contraste: no tienen clave y tienen errores de diseño.

---

## 1. Plano de la Parte 2

Copiar exactamente este orden. Es el de la prueba de práctica, no el de Aprendo Libre.

| Seg. | Texto | Palabras | Enunciados | Ítems | Operaciones en orden |
|---|---|---|---|---|---|
| I | Descriptivo concreto: lugar, paisaje, escena | 210-260 | 14-16 | 1-9 | Gen, Eli, Adi, Int (primera mitad) · Gen, Eli, Adi, Part (segunda mitad) · Int (todo) |
| II | Costumbrista o narrativo, mejor en primera persona | 180-230 | 10-13 | 10-14 | Gen, Eli, Adi, Part, Int |
| III | Divulgación: ciencia, salud, pensamiento científico | 260-330 | 16-22 | 15-20 | Gen, Eli, Eli, Adi, Part, Int |
| IV | Ensayo o reflexión abstracta | 280-340 | 14-17 | 21-25 | Eli, Eli, Part, Gen, Int |

**Totales.** Elisión 7, generalización 5, integración 5, adición 4, particularización 4.

**La dificultad sube por segmento.** El Segmento I es concreto y el IV es abstracto. Las claves de III y IV son más finas: una palabra entre varias, o una analogía.

**Letras.** No se equilibran, porque salen del orden del texto. La oficial da A5 B5 C7 D8. Solo como control: ninguna letra puede pasar de 9 ni bajar de 4.

**Sesgos de posición que el orden del texto produce y que se conservan:**

- En generalización, la clave tiende a la A, porque la oración temática va primero.
- En particularización, la clave tiende a la D, porque la expresión indirecta cierra el desarrollo.

Si una prueba sale con todas las Gen en A, mover al menos una clave: tomar un tramo cuya oración temática quede en medio, como en P10.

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
| I | 210-260 | 14-16 | 14-18 |
| II | 180-230 | 10-13 | 15-20 |
| III | 260-330 | 16-22 | 13-18 |
| IV | 280-340 | 14-17 | 18-24 |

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

**E. No repetido.** Consultar la memoria del proyecto y `fuentes/textos-usados.md` de la carpeta local. Ya se usaron:

- Darío, "Paisaje";
- Larra, "La diligencia", párrafo 3;
- Cajal, *Reglas y consejos*, cap. II c) y d);
- Hostos, *Moral social*, "Sociedad".

### 2.5 Corte en enunciados

El College Board no numera oraciones sino unidades que aíslan los fragmentos que serán opciones. Cortar en:

- punto;
- punto y coma;
- dos puntos;
- coordinación con *y* que abre una cláusula nueva: `(5) Fue construido en el 1938, (6) remodelado en el año 1993 (7) y aún conserva su fachada original`;
- subordinada pospuesta larga.

El Segmento III oficial tiene 22 enunciados en 310 palabras.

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

**Fuentes.** No van en el cuadernillo (el oficial no las cita). Van al final del .md.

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

1. Palabras de cualquier opción del ítem. La clave *Un huaso robusto* no admite el stem "describen al huaso".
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
| Part | 8,5 | 5-17 | 7 |
| Int | 5 | 2-9 | 3 |

**Regla anti-delación.** Si la clave es la opción más larga, al menos otra debe igualarla (±2 palabras). En elisión, la clave suele ser corta: incluir al menos un distractor igual de corto.

**Unicidad.**

- Un mismo fragmento no aparece en dos ítems: en la prueba 1, *Un huaso robusto* estaba en los ítems 5 y 8.
- Las claves de Gen e Int del mismo tramo no deben decir lo mismo: quien acierta una no debe acertar la otra por eso.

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

1. **Va después de su primera mención.** Una primera mención no se elide nunca, aunque parezca adorno. En la prueba 1, *uno de esos fuertes campesinos* glosaba *huaso* y se rechazó por eso.
2. **La oración queda gramatical sin ella.** Leerla en voz alta sin el fragmento. En la prueba 1, *o, mejor dicho,* dejaba la oración rota.
3. **Es la única redundancia de las cuatro opciones.**

**Distractores.**

- Información nueva y necesaria: un lugar, una fecha, un dato o un agente.
- El distractor fuerte es la primera mención de lo que la clave repite: parece igual de prescindible.
- Nunca puede ser distractor un conector o un marcador (*En realidad*, *sobre todo*): son omitibles y crean dos claves. Es un defecto del oficial (P6, P16) que no se copia.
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

**Prueba obligatoria.** Revisar cada distractor buscando figuras. Un verbo de persona aplicado a una cosa ya es personificación, y un *como* puede ser símil. P12 oficial tiene dos figuras (*engañar al calor* y *bautizan su café*); Aprendo Libre verde y violeta también. **Un solo fragmento figurado por ítem.**

**Tramo.** Amplio (1-8, 1-17). Puede haber otras figuras en el tramo, pero no entre las opciones.

### 6.3 Generalización (5 por prueba)

**Qué mide.** Encontrar el enunciado que recoge lo que los demás particularizan.

**Clave.**

- **Oración temática al inicio del tramo** (4 de 5 en la Parte 2): *La estructura externa del teatro es digna de admirarse*.
- **Oración temática en medio:** *sirven una gran variedad de mezclas de café*, P10, enunciado 7 de 1 a 11.
- **Término más amplio entre rasgos:** *me siento distinto* frente a *una confusa alegría*, *me animo* y *más activo* (G10).
- Ejemplos de la prueba 1: *bañaba de claridad áurea y perlada un recodo del camino* y *clasificarlos en lentos y rápidos* (Cajal).

**Distractores.** Tres detalles del mismo tramo, cada uno una de las particularizaciones que la clave abarca. Ninguno debe abarcar a los otros.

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

- **El fuerte dice el mismo rasgo de forma directa:** *en Lares* frente a *la Ciudad del Grito*, *dos niveles de gran elegancia* frente a *los secretos que guarda*. Es obligatorio en cada ítem: es lo que convierte el ítem en una pregunta de "indirectamente".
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

La Guía da la fórmula; el simulacro la amplía con el distractor fuerte. La extensión es de 60 a 110 palabras.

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
pruebas/prueba-N/
  examen.json     segmentos: id, archivo, autor, obra, edicion, url, items [ini, fin], enunciados [...] (¶ = párrafo nuevo)
  items.json      [{n, seg, op, stem, opts: [4 fragmentos] | titles: [4 títulos], key}]
                  un fragmento que aparece en dos enunciados se da como {"t": "...", "e": n}
  feedback.json   lista paralela a items.json
  fuentes/        generado por check_fuente.py (párrafos verificados)
  alumno.txt      generado (cuadernillo sin clave, para la resolución a ciegas)
  <nombre>.md     generado (entregable)
```

**Pasos.**

1. Descargar los libros a `/tmp/` y verificar el texto con `python3 tools/check_fuente.py pruebas/prueba-N /tmp/libro1.txt ...`. Debe dar OK en cada segmento y reporta palabras y enunciados.
2. Escribir los ítems y la retro y verificar con `python3 tools/paa_red.py pruebas/prueba-N`. El script comprueba:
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

### 9.2 Resolución a ciegas

Un agente Sonnet nuevo recibe solo `alumno.txt` y resuelve marcando su seguridad por ítem.

- **Calibración:** debería fallar entre 2 y 5 de 25.
  - Si falla 0, la prueba es más fácil que la oficial: subir la cercanía del distractor fuerte o la finura de la clave.
  - Si falla más de 6, revisar las claves dudosas.
- Cada fallo se analiza: si el agente defendió su respuesta con un argumento sostenible, hay dos claves y el ítem se rehace. Si aplicó mal una regla (por ejemplo, eligió una primera mención en elisión), es dificultad real.

### 9.3 Auditoría

Un auditor Opus nuevo, que no ha visto rondas anteriores, recibe el `.md`, `analisis.md` y la rúbrica de 100 puntos:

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

Todo error nuevo se anota en la sección "Registro de errores" de `analisis.md` (y en el doc vivo) con la regla que lo evita. Si la regla es general, se sube a este SKILL.md.

---

## 10. Entregables y guardado

1. `pruebas/prueba-N/<nombre>.md`: cuadernillo, clave, retroalimentación y fuentes (autor, obra, edición y enlace de verificación).
2. Copia en la carpeta local de Soham:
   - el simulacro en `Proyecto PAA (Claude)\simulacros\redaccion\NN-nombre\`;
   - el skill en `skills\paa-redaccion\`;
   - los textos nuevos en `fuentes\textos-usados.md`;
   - el estado actualizado en `README.md`.

   Se copia con `device_commit_files`. Solo .md, .json, .txt y scripts.
3. Memoria del proyecto: textos usados, notas de auditoría y lecciones nuevas en `paa-redaccion.md`.

---

## 11. Por qué cada regla (respaldo)

| Regla | Evidencia |
|---|---|
| Plano y orden de operaciones | Conteo ítem por ítem de la Parte 2 oficial y de la Guía (`analisis.md`, "Conteo") |
| Clave de adición siempre figurada | 10 de 10 ítems oficiales |
| La elisión no toca primeras menciones | Guía, explicación del ejemplo 3; los 11 ítems oficiales |
| Distractor directo en particularización | G4, P8, P13, P19 |
| Distractor de la mitad en integración | P4, P9, P20; error del ítem 20 de la prueba 1 |
| Un fragmento figurado por ítem | Defecto P12 oficial; Aprendo Libre verde y violeta |
| Ningún marcador como distractor de elisión | Defecto P6 y P16 oficiales |
| Opciones por script | Defecto P8 oficial; transcripciones de Aprendo Libre |
| Stem sin palabras de la clave | Ítems 5 y 13 de la prueba 1 |
| Calibrar al auditor con la oficial | Prueba 1: notas de 78 a 94 para el mismo material; la oficial sacó 91 |
