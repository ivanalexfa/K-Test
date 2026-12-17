---
name: paa-lectura
description: Genera pruebas o lecturas de Lectura con el formato y la dificultad de la PAA del College Board, con textos reales verificados, clave, retroalimentación estilo Guía y PDF.
---

# paa-lectura

Genera ítems de comprensión lectora idénticos en formato, voz y dificultad a la PAA (Prueba de Aptitud Académica) del College Board, para KEY INSTITUTE (El Salvador). Cada entrega lleva textos reales verificados, ítems, clave, retroalimentación estilo Guía, PDF para el estudiante y un md completo para publicar en la web.

**Versión 8 (16/12/2026):** reglas del análisis complementario en la sección 11.7 (tiempo simétrico, independencia contada con el oficial en la misma pasada). **Versión 7 (15/12/2026).** Incorpora el análisis de proceso (`Lectura/investigacion/lectura-proceso.md` v4 y su anexo): orden de los tipos de pregunta ítem por ítem (sección 1.1), ficha de proceso por ítem, «cómo se construye la clave», códigos de distractor con estado y juez calibrado solo con la oficial (sección 11). La profundidad es la misma que la de Redacción y Matemáticas: un ítem con la forma correcta cuyo distractor fuerte está contradicho por una línea no mide lo que mide el oficial. **Lectura no se calibra a su medida:** todo umbral sale de la prueba oficial corrida en el mismo ensayo, y nunca es más laxo que ella.

Orden de autoridad cuando algo choque: 1) Guía de estudio PAA, 2) Prueba de práctica PAA, 3) pruebas de Aprendo Libre (solo para variedad de plantillas), 4) este skill.

**Herramientas:** `Lectura/skill/tools/` dentro de la carpeta del proyecto (`Proyecto PAA (Claude)`). Lee primero su `README.md`.
- Cada prueba es una carpeta con `examen.json` (lecturas, fichas, intro, nota, gráfica), `items.json`, `feedback.json` y `fuentes/`.
- `bash tools/run_all.sh <carpeta>` maqueta (`lay.py`), verifica ítems (`check_items.py`) y retroalimentación (`check_fb.py`), y genera el PDF (`build_pdf.py`) y el md web (`build_md.py`, con assert de textos contra fuentes).
- Ejemplos completos en `tools/ejemplos/`: `prueba-completa-1` (45 ítems, 96/95) y `prueba-skill` (bloque 2).
- Cada carpeta lleva un `decisiones.md` con lo ya resuelto ("Ya corregido en ronda N…", "NO REABRIR"), que leen los auditores.
- No escribas scripts nuevos si estos sirven; si falta una regla, añádela a las herramientas.

## 1. Plano (blueprint) de una prueba de 45 ítems

| Bloque | Ítems | Texto | Palabras | Voc | Ideas | Análisis | Cuant | Lit |
|---|---|---|---|---|---|---|---|---|
| 1 | 1-11 | Literario narrativo | 450-650 | 3 | 3 | 4 (1 par) | 0 | 1 |
| 2 | 12-18 | No literario de ciencias, con nota al pie | 200-300 | 3-4 | 1-2 | 2 (1 par) | 0 | 0 |
| 3 | 19-25 | No literario con gráfica o tabla | 250-360 | 2 | 2 | 1 (tipo de discurso) | 2 | 0 |
| 4 | 26-32 | Poema, 12-20 versos | 80-150 | 2 | 1 | 1 (evidencia del tema) | 0 | 3 |
| 5 | 33-45 | Lectura doble A/B no literaria | 230-340 cada una | 4 | 3 | 6 (1 par) | 0 | 0 |

- Totales: Voc 15, Ideas 10, Análisis 14, Cuant 2, Lit 4 (±1 por categoría).
- Cuatro pares afirmación-evidencia en el oficial: 6-7, 17-18, 30-31, 35-36. **Decisión de Soham (16/12/2026): seis pares**, como hace Aprendo Libre con 6 a 8: se añaden 40-41 (el 41 deja de ser vocabulario) y 43-44 (el 44 deja de ser comparación). Se declaran en `examen.json` («plano_desvios»), y `check_proceso.py` solo los acepta si el ítem anterior es de análisis.
- El poema sigue este orden: figura, vocabulario, figura ("se conoce como"), vocabulario, tema, evidencia, composición.
- Reglas del poema (prueba Storni, 78-82 → 85-86):
  - La intro del poema no describe nada que se evalúe (figura, a quién habla, forma): "La lectura es un fragmento de un poema." basta.
  - No evalúes palabras cuya grafía de la edición contradiga la norma vigente (p. ej., adjetivo "sólo" con tilde) ni palabras que se repiten en el texto con otro sentido.
  - No uses una expresión cuya clave salga por asociación léxica (alas de luto → duelo).
  - La línea de fuente del alumno no dice cuántas estrofas tiene el fragmento (build lo omite en poemas); en el md maestro la estructura va como nota NO MOSTRAR.
  - Definiciones de figuras: las mismas en todo el bloque, según el DLE (metáfora = identifica sin nexo; apóstrofe, solo cuando es distractor = dirigir la palabra en segunda persona a seres presentes, ausentes, abstractos o inanimados).
  - La retro de composición no mide sílabas salvo que el ítem lo evalúe; si lo hace, nombra sinalefa, sinéresis y ley del acento final.
- Los textos cubren al menos 3 campos: ciencias naturales, estudios sociales, historia, humanidades y tecnología.
- Si piden menos (una lectura suelta), respeta el bloque correspondiente:
  - numera los ítems desde 1;
  - el par de evidencia ocupa la misma posición relativa (en el bloque 2, los ítems 6-7);
  - el encabezado usa la numeración nueva.
- Bloque 2 suelto (7 ítems): 3 de vocabulario (uno sobre la palabra de la nota al pie), 2 de ideas (dato y tema) y 2 de análisis (inferencia y evidencia).
- Si el recorte queda por debajo del rango de palabras, añade el párrafo vecino (si es autónomo) o elige otro texto.
- Las palabras se cuentan solo en el texto: sin la intro, las notas al pie ni la gráfica.

### 1.1 Orden de los tipos de pregunta, ítem por ítem (prueba oficial de práctica)

| Bloque | Ítems | Orden |
|---|---|---|
| 1 Narrativo | 1-11 | Voc, Voc, Voc · Ideas · Anál, Anál, Evid (6-7 par) · Lit · Anál · Ideas, Ideas |
| 2 Ciencias | 12-18 | Voc, Voc, Voc, Voc · Ideas · Anál, Evid (17-18 par) |
| 3 Con gráfica | 19-25 | Ideas · Voc, Voc · Ideas · Cuant, Cuant · Anál (tipo de discurso) |
| 4 Poema | 26-32 | Lit, Voc, Lit, Voc, Ideas, Evid (del tema), Lit (composición) |
| 5 Doble A/B | 33-45 | Voc, Voc · Anál, Evid (35-36 par) · Ideas, Ideas, Ideas · Anál · Voc, Voc · Anál, Anál, Anál (comparación). Con seis pares: … Anál, Evid (40-41 par) · Voc · Anál, Evid (43-44 par) · Anál |

- Tres de los cinco bloques abren con vocabulario (1, 2 y 5).
- En el bloque con gráfica, la cuantitativa va casi al final; la comparación entre lecturas cierra el bloque doble.
- Los ítems siguen el orden del texto: el vocabulario de las primeras líneas va primero.
- Tolerancia: un ítem puede moverse una posición si el texto lo exige (la misma que en Redacción). El script compara el orden con esta tabla.

**Orden de trabajo:**
1. Elegir el texto y obtenerlo (sección 2).
2. Verificarlo por hash.
3. Maquetarlo y numerarlo (sección 3).
4. Hacer el inventario de anclajes sobre el texto ya numerado.
5. Redactar los ítems.
6. Asignar las letras.
7. Escribir la retroalimentación.
8. Correr la verificación (sección 8).
9. Preparar los entregables.

## 2. Textos: reales, humanos y sin retoque

**Regla absoluta:** la IA no escribe, no corrige y no moderniza el texto. Nunca lo reconstruyas de memoria.

1. Toma el texto de una edición publicada en línea, de dominio público o de uso libre: Ciudad Seva, Wikisource (enlace con `oldid`) o NASA Ciencia en español. Descarta Wikipedia y las traducciones institucionales con errores.
2. Solo se permite:
   - recortar en límites de párrafo;
   - añadir una frase introductoria;
   - añadir notas al pie;
   - añadir una gráfica con datos del mismo artículo.
3. Si una edición tiene grafías antiguas o erratas, busca otra edición humana; no las corrijas tú.
4. **Cómo obtener el texto literal.** Hazlo en la sesión principal, nunca en un subagente.
   - WebFetch no sirve: resume y corta las citas a unos 125 caracteres.
   - `curl` desde el contenedor suele estar bloqueado por el proxy para estos sitios.
   - Usa el navegador integrado (`Claude_Browser__navigate` y luego `javascript_tool`) para extraer los párrafos:
     `[...document.querySelectorAll('.entry-content p, article p, .mw-parser-output p')].map(p=>p.innerText.trim())`
   - Copia esos párrafos tal cual a `fuentes/<nombre>.txt`, con una línea en blanco entre párrafos.
   - Si no hay navegador, pide a la persona que pegue el texto o que conecte su dispositivo.
5. **Verificación palabra por palabra.**
   - En Python, calcula `sha256(párrafo.strip())` de cada párrafo del archivo.
   - En la página, haz el mismo cálculo con `crypto.subtle.digest('SHA-256', new TextEncoder().encode(p.innerText.trim()))`.
   - Todos los hashes deben coincidir. Anota los primeros 16 caracteres de cada uno en la ficha.
   - Solo después de verificar el texto se entrega a los subagentes.
6. Ficha por texto: autor, título, obra y año, URL final (sin redirecciones), fragmento ("párrafos x-y" o "poema completo") e intro.
7. Pie de cada texto: `Fuente: Autor, “Título”, Obra. Fragmento (párrafos x-y), sin modificaciones, verificable en: URL`.
8. No repitas textos ni ítems de pruebas anteriores. El registro de textos usados está en `Comun/fuentes/textos-usados.md` de la carpeta del proyecto. Consúltalo antes de elegir y añade los nuevos al terminar.
9. **Elige contenido específico, no de libro escolar.** Si el tema se enseña en la escuela (fotosíntesis, mareas rojas), los ítems se responden sin leer. Busca textos con casos, datos y relaciones propias que el estudiante no puede saber de antemano (la ameba de fuego y sus temperaturas sí funcionó). Prefiere el centro del rango de palabras, no el mínimo.
   - Evidencia: el bloque del fitoplancton (200 palabras, tema escolar) se estancó en 83-87 durante 4 rondas, porque 4-6 de sus 7 ítems se adivinaban sin texto.
10. Antes de aceptar un texto, comprueba que da para los ítems que debe sostener:
   - 3-4 palabras corrientes usadas en una acepción no frecuente;
   - una idea central que no esté dicha en una sola oración;
   - una inferencia con un tramo de apoyo contiguo de 1-5 líneas y al menos tres tramos más del mismo tema que no la prueben;
   - según el bloque: figuras inequívocas, datos cuantificables o un punto de contacto claro con su pareja.
11. El fragmento es autónomo:
   - no empieza con un conector ni con un pronombre sin referente;
   - termina con una idea cerrada;
   - **no remite a imágenes, mapas, animaciones ni videos** que no se reproducen ("la animación anterior", "en el mapa global"). Si un párrafo lo hace, déjalo fuera.
12. Contenido apto para estudiantes de 16-18 años y con datos vigentes.
13. La frase introductoria es neutra: dice tema y tipo de texto, nunca la interpretación. Ejemplo: "La lectura trata sobre Diamante, un caballo de una mina." Nunca "…tras muchos años de trabajo". Si el fragmento supone un referente que no se ve (un mapa, una imagen de satélite), la intro puede nombrarlo.
14. **El título de la fuente se imprime al pie del texto:** comprueba que no apoye un distractor de tema o de propósito (en el fitoplancton, "da vida a los océanos" defendía la opción "La importancia del fitoplancton para la vida en el mar").

## 3. Maquetación (réplica de la prueba de práctica)

- Tamaño carta (612 × 792 pt), dos columnas separadas por una línea fina. La columna oficial mide 230 pt; las herramientas maquetan a 232.5 pt (`COL_W` en `tools/paa_common.py`). Si cambias uno de los dos valores, vuelve a comparar los cortes de línea con la prueba completa 1.
- Fuente serif 10/12: Minion Pro, o Liberation Serif como sustituta. Corte de línea greedy sin guionar, alineación a la izquierda y sangría de 18 pt al inicio de cada párrafo, salvo el primero.
- **Numera las líneas después de maquetar.** Marca "(5)", "(10)"… en itálica de 8 pt, en el margen. Las referencias de los ítems se calculan sobre esas líneas.
- El texto fluye de la columna izquierda a la derecha y a la página siguiente. Los ítems empiezan donde termina el texto. Ningún ítem se parte entre columnas. Cada lectura empieza en una página nueva.
- Encabezado en sans negrita: "Los ejercicios del X al Y se basan en la siguiente lectura:". En el poema: "…en el siguiente texto:". En la lectura doble: "…en las siguientes lecturas y la relación entre ellas:", con los rótulos "Lectura A" y "Lectura B".
- La lectura doble tiene numeración continua: B sigue donde termina A.
- Intro en sans itálica de 9 pt.
- Nota al pie: anota un término técnico que la comprensión necesita y que el texto **no** explica. No anotes un término que el texto ya define, porque la nota sobra. Si una clave depende de un concepto (por ejemplo, que la clorofila indica fitoplancton), ese concepto tiene que estar en la nota o en la intro. La definición es paratexto: redáctala tú, con base en el DLE, en la forma "Término: definición." El CB pregunta por la palabra anotada en un ítem de vocabulario.
- Formato de la nota: superíndice ¹ en la palabra; debajo, una raya corta y "¹ Término: definición." La nota se reinicia en cada lectura.
- Gráfica:
  - blanco y negro (barras grises con borde negro), con título, unidades, valores impresos y eje;
  - las etiquetas llevan solo datos, nunca conclusiones ni marcas que regalen la respuesta;
  - debajo: "Datos tomados del mismo artículo de …".
- Los ítems llevan el número en sans negrita y las opciones A) a D) con sangría colgante. No uses "todas las anteriores" ni combinaciones.
- Pie de página: "Prueba de Lectura (formato PAA). Uso interno KEY INSTITUTE." y el número.

## 4. Plantillas de enunciados (copia literal de ítems oficiales)

Las MAYÚSCULAS solo van en MEJOR, INFERIR/INFIERE, NO y APROPIADAMENTE. Usa comillas tipográficas “ ”. Cada enunciado es una oración de 6-22 palabras. Di "ejercicio", nunca "pregunta". En prosa se dice "lectura" y "línea"; en el poema, "texto" y "verso".

- **Vocabulario:**
  - Según la lectura, la palabra “X” (línea n) se usa en el sentido de
  - En la lectura, la palabra “X” (línea n) se puede sustituir por / se refiere a / significa
  - La expresión “X” (línea n) se refiere a
  - En el texto, la expresión “X” (verso n) significa
  - En la lectura A, la palabra “X” (línea n) significa
  - En la lectura B, ¿cuál de las siguientes opciones NO tiene el mismo significado que el de la palabra “X” (línea n)?
  - En lecturas de 11 ítems, prefiere "se puede sustituir por" y "se refiere a".
- **Ideas:**
  - ¿Cuál de las siguientes opciones describe MEJOR el tema de la lectura? / El tema principal del texto es
  - ¿Cuál de las siguientes opciones resume MEJOR la lectura?
  - Seleccione la opción que resume MEJOR el propósito de la lectura. / ¿Cuál es el propósito principal de la lectura?
  - Según la lectura, … porque / ¿qué les sucede a X?
  - ¿Cuál de las siguientes opciones NO aparece en la lectura B?
- **Análisis:**
  - De la lectura se puede INFERIR que … / De la lectura A se INFIERE que
  - De la lectura se INFIERE que cuanto
  - En la lectura, la expresión “X” (línea n) se refiere a que
  - Evidencia: ¿Qué opción evidencia MEJOR la respuesta del ejercicio anterior? / ¿Cuál opción evidencia MEJOR la respuesta del ejercicio anterior? (P31)
  - ¿Qué enunciado expresa MEJOR la relación que existe entre ambas lecturas?
  - En las lecturas A y B, se expresa que … / se recoge la opinión de
  - Una idea que comparten ambas lecturas, A y B, es
  - En esta lectura predomina un discurso / En la lectura predominan los discursos
- **Cuantitativa:**
  - Según la gráfica, ¿cuál es la diferencia…? / Del diagrama que acompaña la lectura se desprende que
  - De acuerdo con la gráfica de la lectura, ¿qué se puede afirmar acerca de X?
- **Literario:**
  - En el texto, la expresión “X” (verso n) es un ejemplo de
  - Según el texto, la expresión “X” (verso n) se conoce como
  - ¿De qué está compuesto el texto?
  - ¿A qué género literario pertenece la lectura?

## 5. Opciones: forma y longitud

- Si el enunciado termina en "significa", "se refiere a", "que"…, las opciones van en minúscula y con punto. Con "se refiere a" y sustantivos contables, pon el artículo ("un pigmento."), porque cada opción debe leerse como continuación gramatical del enunciado. Si el enunciado es una pregunta o se trata de títulos, van en mayúscula. Sin punto si son frases sin verbo o títulos (P37: «La idea griega de belleza»); con punto si son oraciones completas (P38: «Es imposible medir la percepción de la belleza porque es subjetiva.»). Las cuatro opciones de un ítem llevan la misma puntuación. Se sigue la gramática correcta: si el material oficial puntúa mal, eso no es regla.
- Longitud por tipo:
  - vocabulario de una palabra, figuras y discursos: 1 palabra (2-3 si son pares);
  - tema o resumen: frase nominal de 2-8 palabras;
  - propósito: infinitivo de 4-11 palabras;
  - datos e inferencias: 5-13 palabras;
  - evidencia: `Líneas a-b (“primeras palabras… últimas palabras”)` en orden ascendente, sin solaparse; en la lectura doble, dos tramos unidos por "y".
- Entre la opción más larga y la más corta de un ítem hay como máximo 3 palabras de diferencia. En toda la prueba, la clave es la única más larga en un tercio de los ítems o menos.
- Las opciones son gramaticalmente paralelas, ninguna pareja comparte las primeras palabras y todas tienen el mismo grado de matiz.
- **Ningún absoluto en ninguna opción** (solo, todo, siempre, nunca, ningún, por completo), porque delata a los distractores.
- Las opciones numéricas van en orden ascendente.
- Letras de la clave: el CB no las equilibra. **Decisión de Soham (16/12/2026): copiar el reparto del oficial, A 9, B 14, C 16, D 6** (Aprendo Libre también carga B y C: 69 %). Rachas de hasta 3 iguales; que no falte ninguna letra. Para llegar al reparto, intercambia opciones solo en ítems que no sean de evidencia ni su inferencia, porque los pares se citan por letra. Coloca cada clave en la letra que toca después de redactar, y vuelve a leer el orden final antes de escribir la retroalimentación.

## 6. Diseño de cada tipo de ítem

- **Distractores de vocabulario (prueba Storni):** uno es otra acepción DLE de la palabra; los otros dos salen de campos distintos tomados del texto. Nunca tres casi sinónimos que dejen sola a la clave.

- **Vocabulario:**
  - Usa una palabra corriente en una acepción no frecuente.
  - La clave es un sinónimo contextual de la misma categoría gramatical que sustituye a la palabra sin cambiar el sentido.
  - Distractores, cada uno de una acepción distinta: la acepción más frecuente (el distractor fuerte), otras acepciones del DLE, un casi sinónimo demasiado fuerte o débil y un sentido "pegado" a una palabra vecina.
  - **Pon cada distractor dentro de la oración:** si funciona, cámbialo. **Pon también la clave:** debe concordar en género y número, incluido el artículo ("un área", no "una área").
  - Los distractores salen de campos de sentido distintos. Si tres son de la misma familia ("suciedad", "mancha de tinta"…), la clave se delata por exclusión.
  - Toda afirmación sobre una acepción ("se dice solo de personas") se verifica en el DLE.
  - Revisa todas las acepciones del DLE de cada opción y de cada locución.
- **Exactitud disciplinar:** la clave y los distractores también deben ser correctos según la disciplina, no solo según el texto. Por ejemplo, el fitoplancton no tiene "alimento", sino nutrientes; no "surgen algas", sino que el fitoplancton prolifera.
- **El enunciado no calca la frase del texto que contiene la clave.** Si lo hace, el ítem se responde buscando palabras.
- **Ciencia y conocimiento general:** en textos científicos, un ítem no debe resolverse con lo que se sabe de ciencia. La clave depende de un detalle propio del texto, y los distractores son tan plausibles científicamente como la clave. Comprueba si una lectura técnica del proceso vuelve verdadero un distractor (por ejemplo, el agua que aflora sí se calienta).
- **Tema y resumen:** el enunciado concuerda con la forma de las opciones: "tema" lleva frases nominales y "resume" lleva oraciones. La clave no debe ser la única opción amplia: mezcla distractores demasiado estrechos (una parte del texto) con uno demasiado amplio (un tema mayor que el texto). La clave abarca todo el texto. Los distractores son partes reales pero parciales, o la literalización de una metáfora.
- **Propósito:** el verbo de la clave describe lo que el texto hace de principio a fin.
- **Distractores absurdos:** un distractor con una relación causal imposible ("el afloramiento ecuatorial los desplaza hacia los polos") o ajeno al tema se descarta sin leer y deja el ítem con tres opciones. Todo distractor debe ser algo que un lector distraído podría creer después de leer el texto.
- **Datos:** la clave parafrasea, no copia. Los distractores invierten, exageran o confunden atributo con consecuencia, y usan elementos que sí están en el texto (si no, se descartan sin leer).
- **Inferencia:** la clave no está dicha en ninguna oración y se deriva de dos o más datos. Prueba: si se resuelve viendo solo la línea citada, es un ítem de dato. La intensidad del verbo es la del texto (el CB infiere poco: transforma la relación, no salta).
- **Pares de evidencia:**
  - Cada distractor de evidencia corresponde a un distractor del ítem anterior: es el tramo que "probaría" esa opción equivocada.
  - "Sin solaparse" significa que dos opciones no comparten líneas citadas. La cita empieza con las primeras palabras de la línea inicial del tramo. Las citas literales pueden contener absolutos ("todo el año"): la regla de absolutos vale para las opciones redactadas, no para las citas.
  - Cada tramo empieza al inicio de una oración o cláusula y termina en un final de oración o cláusula. Nunca se corta a media frase ("…donde los").
  - La clave del ítem anterior queda probada por UN solo tramo contiguo de 1-5 líneas.
  - Los distractores tratan el mismo tema pero no la prueban.
  - La clave de inferencia no repite palabras de su tramo de evidencia.
- **Cuantitativa:**
  - Dos operaciones distintas de un paso (restar, comparar límites, sumar).
  - Formula los ítems como "límite" o "diferencia" explícitos, para que una lectura literal no dé dos claves.
  - Ningún ítem cuantitativo se responde sin la gráfica. Recalcula cada número.
  - Los distractores son resultados de errores típicos (barra equivocada, ±1).
- **Tipo de discurso:** narración, descripción, exposición, argumentación (o pares). El distractor fuerte es el discurso vecino.
- **Figuras:**
  - **La clave** sale solo del repertorio de la Guía: metáfora, símil, personificación, onomatopeya, metonimia, paradoja, ironía, hipérbole e imágenes sensoriales (y sinestesia, que aparece como clave oficial). El estudiante nunca necesita conocer una figura de fuera de la lista para acertar.
  - **El apóstrofe** puede ser distractor, nunca clave (decisión de Soham, 15/12/2026). Cuando sea distractor, comprueba que el verso citado no se dirija a nadie en segunda persona; si lo hace, el ítem tendría dos claves.
  - **Nunca antítesis**, ni como clave ni como distractor.
  - La figura es inequívoca y los distractores son figuras vecinas.
  - Sigue la taxonomía escolar del CB: "pensamiento se perfuma" es personificación.
- **Composición del poema:** número de estrofas y versos (forma oficial). Si se pide tipo de verso, mide con sinalefa, sinéresis y ley del acento final, y verifica cada conteo.
- **Lectura doble:**
  - Verifica cada afirmación sobre "ambas" en cada lectura por separado.
  - Pon la relación (complemento, contraste o refutación) en las opciones.
  - Ninguna clave repite una palabra literal de otra clave ni de su lectura.

## 7. Retroalimentación (estilo Guía, en su mejor versión)

Un párrafo por ítem, en tercera persona impersonal, sin segunda persona y sin trucos de examen ("la más larga").

1. **Oración 1, la clasificación** (siempre, con fórmula fija: decisión del proyecto, aunque la Guía no siempre lo hace):
   - "Este ejercicio es de [componente], específicamente de [subtipo]." Los subtipos son los de la Guía:
     - vocabulario: sinonimia en contexto, palabra de la nota al pie, expresión;
     - ideas: tema, resumen, propósito, datos y detalles, sentido literal; también la causa y efecto cuando el texto la dice en una oración (así la clasifica el CB en G7);
     - análisis: inferencia, evidencia, comparación y contraste, relación entre lo general y lo específico, causa y efecto cuando hay que unir datos separados, tipos de discurso, estructura;
     - cuantitativa: lectura de la gráfica, operación con los datos;
     - literario: figuras, género, voz, composición del poema, tema del poema.
   - Usa siempre los cinco nombres de la Guía (pág. 10, verificados en su texto): vocabulario en contexto; ideas explícitas e implícitas; análisis, interpretación e inferencias; análisis de información cuantitativa o de gráficos; análisis literario. No uses "ideas principales y secundarias", "lenguaje literario" ni "razonamiento cuantitativo": la Prueba completa 1 los usó en 17 retroalimentaciones, ningún auditor lo notó y lo detectó el verificador.
   - En los ítems de evidencia, esta fórmula literal: "En este ejercicio de análisis, interpretación e inferencias se evalúa la identificación de evidencias en el texto para validar las inferencias."
   - La clasificación coincide con la etiqueta de componente del ítem.
2. Qué dice el texto, con una cita literal entre comillas.
3. El descarte de **cada** distractor con una razón textual **y una cita**, incluido el distractor más fuerte: no basta con decir por qué atrae, hay que decir por qué falla. Agrupa solo los que tienen una razón idéntica. Señala uno como "el distractor más fuerte" (el que más eligen los resolvedores) y explica por qué atrae.
4. No anticipes la clave: ni "como expresa la opción (B)" al inicio, ni el significado correcto antes de descartar los distractores. Describe con exactitud por qué falla cada distractor: si contradice el texto (cita), si lo invierte o si el texto simplemente no lo dice. No digas "invierte" cuando el texto no lo dice.
5. Justifica la clave con una cita del texto o una definición del DLE. Señala como distractor más fuerte el que de verdad atrae más (el que eligieron los resolvedores), no uno débil.
6. La clave al final: "Por lo tanto, la respuesta correcta es la (X)." Varía los cierres (ninguna fórmula en más del 60 % de los ítems).
7. Extensión:
   - vocabulario: 70-110 palabras;
   - ideas, inferencia, evidencia y cuantitativa: 90-150;
   - literario y tipología: 130-200.
8. **Verifica cada afirmación contra el texto, no solo las citas:** quién dice qué, si algo es un hecho o una suposición del narrador, las cantidades y la métrica. Las definiciones de figuras salen de la lista fija; no confundas metonimia con sinécdoque.

## 8. Verificación (obligatoria, en este orden)

**Quien redacta no se audita a sí mismo.** La sesión principal reparte el trabajo:
- un agente (Sonnet) redacta y corre los verificadores;
- otros resuelven sin clave (Sonnet y Haiku) y sin texto;
- dos Opus independientes auditan.

El skill ahorra errores, pero no reemplaza las rondas. Con la primera versión del skill, un borrador sacó 77/100; con los ajustes, 83/100. Planea de 3 a 6 rondas de corrección y auditoría. Los ítems de nota al pie y algunos de ciencia se responden por conocimiento escolar; eso se acepta en el ítem de la nota, pero en ninguno más.

1. **Verificadores automáticos** (`bash tools/run_all.sh <carpeta>`):
   - Ítems: longitudes, paralelismo, mayúsculas y puntos, absolutos, primeras palabras repetidas, referencias de línea y citas de evidencia contra el texto maquetado, reparto de claves, clave más larga.
   - Retroalimentación: rango de palabras, fórmula inicial, todos los distractores descartados, distractor fuerte, clave al final y coincidente, citas literales, segunda persona.
   - FALLAS 0 en ambos antes de seguir. Vuelve a correrlos después de cada cambio.
   - Capa v2 frente al oficial (`python tools/capa_v2.py <carpeta>`): clave más larga, coincidencia léxica, absolutos, datos que hay que reunir, independencia, orden y palabras, medidos igual sobre `referencia/lec_oficial.json`. Fallos: 0.
2. **Resolución sin clave** por un modelo fuerte y uno débil. Si alguno se aparta de la clave o duda entre dos opciones, revisa el ítem.
3. **Prueba sin texto:** un modelo intenta responder con solo los ítems. Un distractor que se descarta sin leer se reemplaza con contenido del texto.
4. **Revisión de pistas cruzadas:** compara cada clave con todos los enunciados y las demás claves. Ninguna contiene ni parafrasea otra, y la intro no revela respuestas.
5. **Panel de dos auditores** (Opus) con una rúbrica fija:
   - Texto 20, Enunciados 15, Claves 25, Distractores 20, Retroalimentación 20.
   - Se acepta con **95 o más en ambos**.
   - Los auditores leen el `decisiones.md` de la carpeta, para que no reabran puntos resueltos.
6. **Registra cada error nuevo** como regla en `Lectura/investigacion/lectura-analisis.md` (sección "Registro de errores").

Lo que más falló al generar (vigílalo desde el primer borrador):
- ítems adivinables sin texto;
- distractores defendibles por otra acepción del DLE;
- claves que copian palabras del texto o de su evidencia;
- absolutos;
- intros que revelan respuestas;
- pistas entre ítems vecinos;
- etiquetas de gráfica que regalan la respuesta;
- dobles claves en lectura literal;
- retroalimentación con hechos falsos;
- letras desfasadas tras reordenar;
- figuras fuera del repertorio;
- pronombres sin antecedente en la clave;
- la etiqueta de componente distinta de la clasificación.

## 9. Entregables

**Citas en el cuadernillo (decisión de Soham, 15/12/2026).** Cada texto va citado en el cuadernillo con autor, título y enlace verificado (que responde). Para la verificación (resolvedores y atacante sin texto), el `alumno.txt` que reciben los agentes se genera **sin** la línea de fuente, para que el nombre del autor no sea una pista (`lectura-proceso.md` 9.2).


En una subcarpeta nueva `Lectura/simulacros/NN-nombre/` de la carpeta del proyecto (y añade sus textos a `Comun/fuentes/textos-usados.md`):
1. `…_estudiante.pdf`: cuadernillo maquetado según la sección 3.
2. `….md` completo para publicar en la web (`tools/build_md.py`):
   - instrucciones para quien publique: no tocar textos, cortes de línea fijos, cómo mostrar los números, ¶, ¹, estrofas y gráfica, y ocultar la clave mientras se responde;
   - fuentes, cuadernillo, clave con componente, retroalimentación y un anexo JSON.
   - Comprueba con un script que los textos del md coinciden palabra por palabra con las fuentes.
3. `alumno.txt` generado desde la misma fuente que el PDF, con la sangría de párrafo como espacios y **sin marcas internas** (¶ solo va en el md para el publicador): intro, texto con ¹ y números solo cada 5 (5), (10)…, nota, gráfica como lista y fuente.
4. `items.json`, `feedback.json`, `notas.json` y `fichas.json`, más `fuentes/` con los textos verificados.

Informa con los puntajes del panel, lo que se corrigió y lo que queda pendiente de una decisión humana. La dificultad real solo se calibra con un piloto con estudiantes: recomiéndalo.

## 10. Respaldo de las decisiones (investigación)

Cada regla de este skill sale de una medición sobre el material oficial o de un error detectado en una auditoría. El detalle completo está en el doc "Análisis del componente de Lectura PAA" (https://claude.ai/artifact/9wT1KFH6DtkFu6XqvKAosQ).

**Material analizado.**
- Guía de estudio PAA: 19 ejemplos con explicación oficial y 30 ejercicios de práctica.
- Prueba de práctica PAA: 45 ítems, con la clave oficial de la pág. 47, impresa de cabeza: `BCBBDACCDABBBCBCBCABBACDACDACBCAADBDCBCCCCBAC`.
- Cuatro pruebas de Aprendo Libre: 180 ítems. La amarilla copia la oficial.
- En total, 274 ítems clasificados uno por uno.

**Datos que respaldan cada regla.**
- *Plano:* la prueba de práctica tiene Voc 15, Ideas 10, Análisis 14, Cuant 2 y Lit 4, en 5 lecturas de 509, 206, 292, 103 (poema) y 329 + 280 palabras (conteo por script). El College Board declara que esta prueba tiene el mismo nivel que la real.
- *Maquetación:* medida en el PDF oficial.
  - Carta, dos columnas, Minion Pro 10/12, columna de 230 pt.
  - Líneas de 50.2 caracteres de media (182 líneas medidas) y de 8.4 palabras.
  - Números (5) en itálica de 8 pt. La numeración es por líneas, no por oraciones (la numeración por oraciones es de Redacción).
- *Longitud de opciones:* 64 ítems medidos.
- Vocabulario: 1 palabra de mediana, con 0.8 palabras de diferencia media entre opciones.
  - Ideas e inferencia: 7 palabras de mediana, con 2.4-2.5 de diferencia media y 6 en el peor caso.
  - En la oficial, la clave es la única más larga en el 33 % de los ítems. Por eso el límite de un tercio.
- *Letras de la clave:* la oficial tiene C 16, B 14, A 9 y D 6, con rachas de hasta 4 (CCCC en 39-42). Por eso no se equilibran las letras.
- *Retroalimentación:* 19 explicaciones oficiales.
  - Media de 137 palabras (rango 74-231). 17 de 19 nombran la categoría al inicio; las dos de análisis literario empiezan «Este ejercicio es para identificar/reconocer…» sin nombrarla, y algunas varían la frase («El ejercicio es de…»). La fórmula fija de la sección 7 es decisión del proyecto (Soham, 15/12/2026), no copia del oficial.
  - La fórmula literal de evidencia aparece en 3 de 3.
  - La clave va al final en 15 de 19 y se descartan los distractores en 18 de 19.
- *Taxonomía del CB:* las 6 diferencias entre mi clave razonada y la oficial (39 de 45 coincidían) enseñan cómo razona el CB.
  - Usa la nota al pie (12).
  - Lee la expresión dentro del propósito del texto (14).
  - Acepta un absoluto si el texto lo respalda (16).
  - Infiere poco (17-18).
  - Llama personificación a "pensamiento se perfuma" (26).
- *Legibilidad (INFLESZ):* los literarios oficiales dan 57-68 y los no literarios, 37-50.
- *Errores del propio material oficial*, que no se copian:
  - la Guía define la metonimia como sinécdoque;
  - el ítem 1 de la Guía descarta los distractores sin razón.

**Validación del método.**
- Lectura de entrenamiento (Quiroga, 11 ítems): la auditoría pasó de 72 a **95 y 95** en 7 rondas.
- Prueba completa 1 (45 ítems, Lillo, NASA ×2, Nervo, Martí y Rodó): pasó de 84 a **96 y 95** en 21 rondas.
- Prueba del skill (un agente nuevo, bloque 2 sobre el fitoplancton): el primer borrador sacó 77/100. Tras añadir al skill las reglas que faltaban, otro agente nuevo sacó 83/100 en primer borrador. Después, tres rondas más de corrección dieron 87/83, 86/87 y 84/87: el techo lo puso el texto (corto y de tema escolar), no la redacción. De ahí la regla 2.9.
- Prueba del skill con poema (agente nuevo, Storni "Golondrinas", 7 ítems): 82/78 en primer borrador → 86/85 en la ronda 2 (Haiku con texto 7/7). Fallas: tilde de "sólo", intro que definía la figura, línea de fuente que delataba la composición, tres distractores de la misma acepción. Ronda 3 sin auditar (límite de uso); se detuvo por ahorro de tokens.
- En la prueba completa:
  - ningún auditor encontró una clave incorrecta;
  - los resolvedores sin clave (Sonnet y Haiku) acertaron 45/45;
  - los 6 textos quedaron verificados por hash contra la fuente en vivo.
- El puntaje se estabilizó entre 93 y 96 desde la ronda 5. Más rondas del mismo tipo rinden poco: lo que falta es un piloto con estudiantes reales.

**Esfuerzo invertido** (13 de diciembre de 2026, una sola jornada).
- Unas 11 horas de trabajo continuo, de las 4:27 a. m. a las 3:30 p. m. (hora de El Salvador), incluida la redacción y la prueba de este skill.
- Unas 30 rondas de auditoría en total, con unos 60 informes de auditores Opus, más los resolvedores Sonnet y Haiku, las pruebas sin texto y los lectores de Aprendo Libre.
- **Tokens: unos 8 millones (estimado, no medido).** Cada auditoría Opus de la prueba completa consumió unos 105 000 tokens (dato medido en las rondas 20-21). Las 42 auditorías de esa prueba suman unos 4.4 millones, a lo que se agregan el entrenamiento, la investigación y la sesión principal. La plataforma no da un total exacto.
- Generar una prueba nueva con este skill debería costar mucho menos, porque las reglas ya están escritas. Meta: llegar a 95 en bastantes menos rondas que las 21 de la prueba completa 1.


---

## 11. Proceso (versión 7): ficha, clave, distractores y juez calibrado con la oficial

Fuente: `Lectura/investigacion/lectura-proceso.md` (v4), secciones 4-6 y 10, y su anexo ítem por ítem. Los códigos y sus ejemplos oficiales están en la sección 5 de ese documento.

### 11.1 Ficha de proceso por ítem (`items.json`, campo `proceso`)

```json
"proceso": {
  "subtipo": "inferencia (general y específico)",
  "pasos": ["reunir las menciones a ciencias (l. 11-16) y artes (l. 1-9, 14-17)", "subir al nivel general: presentes en ambas"],
  "datos": {"numero": 2, "lineas": ["11-16", "14-17"]},
  "nivel": "situación",
  "clave": {"parafrasea": true, "nivel_del_enunciado": true, "limitador": "ninguno", "contra_lo_esperable": false, "palabras_exclusivas_con_el_enunciado": []},
  "distractores": {
    "A": {"codigo": "N-esp", "estado": "sostenido", "atrae_porque": "Mozart sí maneja conceptos matemáticos", "falla_porque": "es un ejemplo, no la idea de la lectura"},
    "C": {"codigo": "N-esp", "estado": "sostenido", "atrae_porque": "...", "falla_porque": "..."},
    "D": {"codigo": "N-ext", "estado": "no sostenido", "atrae_porque": "...", "falla_porque": "..."}
  },
  "fuerte": "A",
  "par": {"evidencia": 36, "E-par": {"C": "A", "B": "C"}},
  "atajo_previsto": "ninguno"
}
```

**Estado** de cada distractor: *sostenido* (el texto lo dice o lo apoya en parte, pero no responde a lo que se pregunta: otro alcance, otro nivel, otra lectura), *no sostenido* (el texto no lo dice) o *contradicho* (una línea o la nota lo niega). En vocabulario, una acepción real de la palabra, un casi sinónimo o un sentido contagiado por una palabra vecina es *sostenido*; solo es *contradicho* si una línea o la nota lo excluye.

### 11.2 Cómo se construye la clave (del anexo y de la sección 6 del análisis)

1. **Parafrasea, no copia:** ninguna clave reproduce una secuencia de 4 o más palabras del texto (salvo vocabulario y evidencia).
2. **Está al nivel que pide el enunciado:** situación (lo que pasa) o macroestructura (tema, propósito, resumen). Una clave de «tema» no es un detalle; una de inferencia no es una línea.
3. **Lleva los limitadores que el texto respalda** (*solo*, *principalmente*, *en parte*, P16 y P19 oficiales). Los absolutos no aparecen solo en los distractores (atajo A4).
4. **A veces va contra lo esperable** (P39 *psicológico* frente a *estético*, P22 *definir*): al menos un ítem de ideas o análisis con un distractor X-mun («esperable en el mundo, no dicho por el texto»).
5. **No comparte en exclusiva palabras con el enunciado:** si una palabra del enunciado está en la clave, también está en al menos un distractor.
6. **No copia la nota al pie** (P12 y P21 de PC1 v1 no exigían lectura).

### 11.3 El distractor fuerte

- **Sostenido por el texto pero fuera de alcance o de nivel**, no contradicho por una línea: el ejemplo en lugar de la generalización (N-esp), la verdad de una sola lectura (N-una), la inferencia plausible no autorizada (N-ela), la idea secundaria (X-sec), lo esperable (X-mun), el tramo que prueba un distractor del ítem anterior (E-par), la otra acepción (V-otra, V-frec), el resultado parcial (Q-par), la figura vecina (L-vec).
- Un distractor contradicho por una línea se descarta sin terminar el proceso: puede completar las cuatro opciones, pero no es el fuerte.
- **Vocabulario (regla 1, más estricta que el oficial):** en cada ítem, al menos un distractor ligado a la palabra (V-frec, V-otra, V-casi o V-vec) con estado *sostenido*. El oficial la cumple en 9 (+3 dudosos) de 15. V-frec entre los distractores en al menos 3 ítems por prueba.
- **Evidencia:** en cada par, al menos un E-par *claro* (el tramo contiene el dato que respalda un distractor del ítem anterior). El oficial: 3 de 4 pares.
- **Cuantitativa:** al menos un ítem que obligue a relacionar dos datos, con Q-par.

### 11.4 Juez calibrado solo con la oficial

El juez se corre primero sobre la prueba oficial de práctica (codificada en el anexo); la oficial pasa por definición. Lo implementa `tools/check_proceso.py` (también en `run_all.sh`); el estado de cada distractor lo revisa con el texto un agente que no escribió los ítems. Nuestra prueba pasa si llega a su nivel en cada medida. Ningún umbral es más laxo que el oficial.

| Medida (por script sobre las fichas) | Oficial | Umbral para la nuestra |
|---|---|---|
| Ítems cuyo distractor fuerte está *sostenido* (sin contar ítems NO) | 38 (+4 dudosos) de 43 | ≥ 38 |
| Ítems sin ningún distractor sostenido (sin contar ítems NO) | 1-2 | ≤ 2 |
| Vocabulario con un distractor ligado *sostenido* | 9 (+3) de 15 | todos (regla 1) |
| Pares de evidencia con E-par claro | 3 de 4 | 4 de 4 |
| Claves que copian la nota al pie | 0 | 0 |
| Ítems con X-mun | 1 (P39) | ≥ 1 |
| Claves con limitador respaldado | P16, P19 | ≥ 2 |
| Orden de tipos (11 → sección 1.1) | — | igual, ±1 posición |

**Con resolvedores (`lectura-proceso.md` 10.4, mismas corridas para la oficial y la nuestra):**
1. Haiku y Sonnet con texto, sin clave, con justificación y seguridad. Cada fallo se clasifica con el texto: *legítimo* (la opción elegida tiene menos respaldo que la clave y es un error previsto en la ficha), *defendible* (la clave depende de una convención: definición, taxonomía escolar, riqueza frente a cantidad; oficial P12, P17, P18, P26) o *discutible* (tanto respaldo como la clave: se corrige el ítem; oficial P14).
2. **Métrica:** ítems con al menos un fallo legítimo, frente a la oficial corrida en las mismas corridas: dentro de ±2. Oficial de referencia (ensayo del 15/12): 4 ítems legítimos (P9, P24, P35, P36: H 2, S1 3, S2 1, 6 fallos).
3. **Atacante sin texto:** ≤ 38 de 45 con el mismo modelo que corrió la oficial (oficial 36). Todo acierto con pista de cultura general o de identificación del autor se revisa.
4. **Atacantes de forma:** A4 (absolutos y gramática) acierta como mucho 1 de los ítems que decide; A3 (la más larga) solo cuenta si decide al menos 8 ítems; A5 (acepción más común) cae en al menos 2.
5. Opus revisa solo los ítems marcados: fallos unánimes, aciertos sin texto con pista inválida, o un resolvedor que defiende otra opción con el texto.

### 11.5 Retroalimentación con proceso

Abre con la fórmula fija (sección 7), explica por qué la clave es correcta con cita, y nombra el error de **cada** distractor con las palabras de su código: «es otra acepción de la palabra, pero aquí...» (V-otra), «es un ejemplo, no la idea general» (N-esp), «es cierto solo para la lectura A» (N-una), «es lo que se esperaría, pero el texto dice...» (X-mun), «el texto lo niega en la línea...» (contradicho).

### 11.6 Lo que dejó la PC1 v2 (16/12/2026)

- El juez de estados y los scripts se cumplen, y el atacante sin texto queda en 38/45. Aun así, con texto Haiku y Sonnet aciertan 45/45, frente a 6 ítems con fallo legítimo en la oficial.
- Copiar el mecanismo de un ítem oficial (P9, P24, P35-P36) no basta: los modelos nombran la trampa y la evitan.
- Antes de dar una prueba por calibrada:
  - corre la oficial en el mismo ensayo;
  - si la nuestra queda por debajo de la ventana, dilo en `decisiones.md` y no iteres más de una ronda.
- La validación que falta es con alumnos (10.4.5).

### 11.7 Reglas del análisis complementario (versión 8, 16/12/2026)

Del análisis `Lectura/investigacion/lectura-analisis-complementario.md` (sección 8: auditoría Opus). Umbral siempre igual al oficial, nunca más laxo. Lo que no llegue tras una ronda se registra en `decisiones.md`.

- **Tiempo (script, `capa_v2.py`):**
  - palabras de las lecturas ≤ 1 718;
  - palabras de enunciados y opciones ≤ 1 342;
  - tiempo modelado ≤ 1 396 s. El modelo es simétrico y no usa tramos: 0,4 s por palabra de lectura, 0,3 s por palabra de ítem y 5, 8 u 11 s de decisión según los datos. No midas tramos distintos para el oficial y para la nuestra.
  - Ítems de evidencia: ≤ 34,5 palabras de media. Las citas llevan una o dos palabras por extremo.
  - Ningún ítem pasa de 82 palabras, y no hay más de 6 ítems con 50 palabras o más.
- **Orden:**
  - el Spearman medio de datos por posición dentro de cada lectura es mayor o igual que el oficial (0,26);
  - los dos primeros ítems de cada lectura son de un solo dato.
- **Independencia:**
  - ninguna clave tiene 3 palabras de contenido seguidas del enunciado de otro ítem (máximo 1, como el oficial).
  - Juez, en la misma pasada para el oficial y para la nuestra: «¿El enunciado, una opción o una cita de otro ítem de la misma lectura permite descartar o confirmar una opción de este sin releer, y no es su par de evidencia?».
  - La nuestra tiene que dar ≤ pares que el oficial en esa corrida, y ≤ pares de ayuda clara. «Ayuda clara» quiere decir que confirma la clave o descarta dos opciones o más.
  - Las citas de evidencia no deben arrastrar palabras que deciden otro ítem (caso 18→16 de la PC1).
- **Equidad:**
  - todo término técnico que decide una clave lleva nota al pie, y la nota no copia la clave;
- **Deuda:** la dificultad real (al menos un fallo legítimo por lectura, y ≥ 40 % de respuestas con seguridad media o baja) se mide con al menos dos corridas de Haiku sobre la prueba y la oficial en el mismo ensayo.


## Descargo en el cuadernillo (decisión de Soham, 17/12/2026)

Como hace el College Board, el cuadernillo que ve el estudiante lleva un descargo, al principio del cuadernillo y al pie de la última página. Lo pone el generador (`paa_common.py`: `DESCARGO_TEXTOS` y `DESCARGO_MARCA`; los usan `lay.py`, `build_pdf.py` y `build_md.py`), así que sobrevive a cada regeneración: no lo escribas a mano ni lo quites.
- Sobre los textos: «Las ideas y opiniones expresadas en los textos pertenecen a sus autores y no representan necesariamente las de KEY INSTITUTE. Los textos son propiedad de sus autores y se citan con fines educativos.»
- Sobre la marca: «PAA es una marca del College Board, que no está afiliado a KEY INSTITUTE ni respalda este material.»
- Nada de lo que ve el estudiante dice «oficial» (ni «prueba oficial», ni una opción con esa palabra). La comparación con la prueba de práctica del College Board va solo en `decisiones.md` y en la ficha técnica para el docente.
