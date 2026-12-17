---
name: paa-matematicas
description: Crea simulacros de Matemáticas (Parte 3) de la PAA del College Board, 55 ejercicios en 60 minutos y sin calculadora. Cada ítem sale de un patrón de un banco construido con la prueba de práctica, la Guía y Aprendo Libre, sobre el plano oficial. Lleva figuras por script, clave verificada por máquina y retroalimentación con área, tema, capacidad y habilidad, en un solo .md.
---

# paa-matematicas

Esta skill produce una Parte 3 de la PAA (Matemáticas): **55 ejercicios en 60 minutos**, sin calculadora, de dos formatos:
- **1-45:** selección múltiple, A-D;
- **46-55:** suplir la respuesta.

**La meta:** que el examen mida lo mismo que el oficial y se resuelva igual. Mismas habilidades, mismas cadenas de operaciones, misma carga de cálculo y distractores que salen de los mismos errores.

**La salida** es un solo `.md` con:
- instrucciones para quien publique;
- el cuadernillo, con las figuras en `img/`;
- la clave;
- la retroalimentación.

No se hacen PDF.

**Material de apoyo**

- `../investigacion/matematicas-analisis.md`: análisis de forma. Plano, formato literal, voz, opciones, figuras e ítems oficiales discutibles.
- `../investigacion/matematicas-proceso.md`: análisis de proceso. Habilidades, mapa de errores, perfil de cálculo, estrategias, anatomía de los 100 ítems oficiales y juez calibrado.
- `referencia/corpus_oficial.json`: los 100 ítems oficiales con su ficha.
- `referencia/corpus_aprendo_libre.json` y `../investigacion/banco-patrones.json`: fuentes de Aprendo Libre codificadas y el banco de patrones.
- `tools/medir.py`: mide la carga de cálculo y la forma, igual para el oficial y para el nuestro.
- `tools/paa_mat.py`: verificador y generador del `.md` y de `alumno.txt`.
- `tools/figuras.py`: dibuja las figuras desde los datos de `items.json`.

**Autoridad de las fuentes**

1. Guía de estudio PAA (págs. impresas 34-59): las habilidades, las capacidades y los temas con sus palabras exactas; 20 ejemplos explicados y 25 ejercicios. La clave de los ejercicios está en la pág. 75: `BBBBCADCAACBACADABBB`; 21-25: 4, 40, 1/3, 1/4, 5.
2. Prueba de práctica, Parte 3: 55 ítems. Clave (pág. 47 del PDF, de cabeza): `DBDDCACBDCBCDBBBACACACBCDDBDCDCCDADBAABACDDCC`; 46-55: 6, 1|4|7, 1/9, 3, 1.55, 3, 2, 70, 20, 96.
3. Aprendo Libre (Azul, Violeta, Amarilla, Verde): fuentes del banco de patrones; no traen clave y la clave se infirió resolviendo. Los .docx son de solo lectura.

**El oficial es el techo.** Vale 100 y cada juez se calibra con él (sección 9). De sus ítems discutibles se conserva la habilidad y la trampa, y se corrige solo el defecto: los distractores de relleno (matematicas-analisis.md, sección 11).

---

## 1. Plano: banco de patrones (versión 4, decisión de Soham, 16/12/2026)

**Por qué no gemelos.** Hasta la v4 de la prueba, el ítem n era gemelo del oficial Pn. Eso tenía dos problemas: el examen era, ítem por ítem, una obra derivada de una sola prueba con derechos, y el alumno que había hecho la prueba de práctica reconocía cada ítem. Ver `Comun/investigacion/plan-despues-capa-v3.md`, sección 1.

**El banco.** El banco está en `../investigacion/banco-patrones.json` (con su resumen en `.md`). Tiene 104 patrones, sacados de 310 ítems:
- la prueba de práctica (P);
- la Guía (GE y GP);
- las cuatro pruebas de Aprendo Libre (AZ, VI, AM, VE), codificadas en `referencia/corpus_aprendo_libre.json`, sin enunciados y con la clave inferida resolviendo.

Un patrón es:
- el área, el tema, la capacidad y la habilidad;
- las estrategias aceptadas;
- los pasos y la CC;
- las incógnitas que se han pedido;
- las variantes posibles;
- el mapa de errores;
- sus fuentes.

El contexto y los números no forman parte del patrón. Un patrón está **confirmado** si aparece en 2 o más familias (P, G, AL); si aparece en una sola, se usa con tolerancia.

**Amarilla cuenta como oficial.** La prueba Amarilla de Aprendo Libre repite el patrón del oficial en 52 de sus 55 posiciones, así que para los límites de fuentes cuenta como P.

**Armado.**
1. **Plano.** Se mantiene el plano oficial: el área y el formato por posición (tabla de abajo), los no rutinarios en las posiciones 3, 4, 5, 32, 33, 37, 41 y 54, y la carga de cada posición: CC a ±1 de la del oficial en esa posición.
2. **Llenado.** Cada posición se llena con un patrón del banco de esa área. El ítem declara `patron` (id del banco) y `origen` (el ítem fuente de ese patrón del que parte).
   - Ningún patrón se repite en la prueba.
   - **Como máximo 1/3 de los ítems (18) salen del oficial**, contando la Amarilla.
   - **Nunca dos ítems seguidos salen de la misma fuente** (P, G, AZ, VI o VE).
3. **Variación.** Se varía más que los números. Respecto de **todas** las fuentes del patrón y del oficial de esa posición, cada ítem cambia al menos una de estas cosas:
   - la incógnita;
   - el sentido (se da el resultado y se pide un dato);
   - la representación (tabla y gráfica, palabras y figura).

   El ítem declara cuál en `variacion` (`incognita`, `inversa` o `representacion`) y la explica en `variacion_nota`. Se mantienen la capacidad, la habilidad principal y la clase de carga.
4. **Juez de distancia a la fuente.** Un juez compara cada ítem con todas las fuentes de su patrón y con el oficial de su posición. Marca «cerca» el ítem que tenga la misma estructura y la misma pregunta que alguna fuente, aunque cambien los números o el contexto.
   - **Oficial de la misma posición (auditoría Opus, 17/12/2026).** Contra el oficial de su posición (P<n> o AM<n>), invertir la pregunta o cambiar la incógnita no basta, porque el alumno reconoce el ítem por su marco. El ítem queda «cerca» salvo que cambie también la representación (figura, tabla, lista, palabras, símbolos) o el marco (contexto y oración inicial, plantilla de la expresión o de la figura).
   - La instrucción completa del juez está en `referencia/juez_distancia.md`. `tools/distancia_prep.py` arma su entrada.
   - El resultado va en el campo `distancia` (`lejos` o `cerca`).
   - `paa_mat.py` exige 55/55 «lejos» (J13).
   - Los límites de fuentes del paso 2 los comprueba `paa_mat.py` en J12.
5. **Método.** Primero el banco. Luego un piloto de unos 10 ítems con el juez de distancia. Si funciona, la prueba completa, con las letras de la clave fijadas de antemano por posición para que cuadre el reparto, y al final la verificación (sección 10).
   - Los scripts de apoyo (extracción de los .docx, armado del plano, preparación del juez) están en `tools/` o descritos en `decisiones.md`.
   - `capa_v2.py`, J1-J13 y `verificacion_final.py` deben pasar contra el oficial.

| Posición | Área | Formato | Contenidos del oficial en esa posición (solo para la carga y el plano; no se copian) |
|---|---|---|---|
| 1-11 | Aritmética | SM | recta → reparto proporcional → mcm en contexto (NR) → factores de kp (NR) → dígitos ocultos (NR) → múltiplo por factorización → descuentos sucesivos → fracción de una cantidad → jerarquía con signos → radicales semejantes → exponentes con cero |
| 12-20 | Datos y probabilidad | SM | unión y complemento → permutaciones por patrón → media de factores primos → probabilidad desde diagrama de puntos → moda en barras → mediana en las mismas barras → población → desviación estándar → tallo y hoja con porcentaje |
| 21-33 | Álgebra | SM | cuadrática pura → coordenadas con desplazamientos → traducción verbal → dominio de una raíz → evaluar f(a) → inecuación en la recta → sucesión con primer término distinto → despejar un múltiplo → variación inversa → suma y diferencia → razón de cambio → sustituir una expresión (NR) → parámetro en ecuación radical (NR) |
| 34-45 | Geometría | SM | 45-45-90 → cuerdas congruentes → complementarios → paralelas con sistema (NR) → volumen de un prisma → escala del área → razón de volúmenes de conos → sombreado por simetría (NR) → razón de áreas → longitud de una verja → volumen de un cilindro → ángulo exterior |
| 46-55 | Mezcla | SR | 46-47 Arit. · 48-49 Datos · 50-52 Álg. · 53-55 Geom. (54 NR) |

**Totales.**
- Por área: Aritmética 13, Datos 11, Álgebra 16, Geometría 15.
- No rutinarios (H1): 8, en las posiciones 3, 4, 5, 32, 33, 37, 41 y 54.
- Habilidad principal: H2 36, H1 8, H3 7, H4 4.

**Variantes.** Ya no hacen falta: con el banco, cualquier fuente de la Guía o de Aprendo Libre entra por su patrón.

---

## 2. Formato del cuadernillo (literal)

```
Parte 3
60 minutos
55 ejercicios

INSTRUCCIONES
Resuelva cada problema de esta sección. Use cualquier espacio disponible de la página para hacer cálculos y anotaciones. Indique luego la única respuesta correcta en el espacio correspondiente de la hoja de respuestas. La siguiente información es para su conveniencia al resolver algunos de los problemas.
```

Después va la hoja de referencia literal, con estos elementos:
- el círculo;
- el triángulo;
- los símbolos;
- el triángulo ABC con la altura CD y estas dos fórmulas:
  1. (AC)² = (AD)² + (DC)²
  2. área = (AB × CD)/2
- después de las NOTAS, el **recuadro de fórmulas** dibujado (`img/formulario.png`): A = πr², C = 2πr; A = la; A = ½bh; V = lah; V = πr²h; c² = a² + b²; triángulos rectángulos 30°-60°-90° (x, √3x, 2x) y 45°-45°-90° (s, s, √2s).

Siguen las tres NOTAS literales. El texto exacto está en `matematicas-analisis.md`, sección 4, y `paa_mat.py` lo escribe solo.

**Antes del 46** va la página de suplir la respuesta: INSTRUCCIONES, OBSERVACIONES y las reglas del encasillado.

**Cierre.** «DETÉNGASE / Si termina antes de que se le avise, repase esta sección únicamente. / No trabaje en ninguna otra parte de la prueba.»

---

## 3. Enunciados (voz literal)

- **Longitud:** de 6 a 60 palabras; media de unos 25, como el oficial.
- **Figura:** va **encima** del enunciado, y el enunciado la nombra «En la figura anterior, …», «La figura anterior muestra…» o «La gráfica anterior representa…».
- **Figura compartida:** se anuncia con «Utilice la siguiente gráfica para contestar los ejercicios 16 y 17.» (solo 16-17).
- **Plantillas de pregunta:**
  - «¿Cuál es el valor de …?», «¿Cuál es …?», «¿Cuántos …?»;
  - enunciados incompletos que completa la opción: «El valor de … es», «… se obtiene», «La pendiente de … es».
- **Unidades:**
  - la unidad va en la pregunta: «en metros cúbicos», «en grados», «en dólares»;
  - no se repite en las opciones, salvo el signo $.
- **Mayúsculas:** solo para la negación o el extremo: NO, MENOR, MAYOR.
- **Notación:**
  - coma de miles y punto decimal: $27,000 y 0.55;
  - porcentaje pegado: 35%;
  - signo menos con raya: –3;
  - funciones: f (x);
  - variables y puntos en cursiva;
  - intervalos: [1, ∞);
  - pares ordenados: (–3, 2).
- **Contexto:**
  - latinoamericano neutro: mercado, transporte, escuela, cooperativa, cultivo, deporte común;
  - nombres de mujer y de hombre en proporción pareja;
  - unidades métricas y dólares;
  - nada de conocimiento cultural o técnico ajeno a la matemática escolar.

**Prohibido en el enunciado:**
1. Datos que dan la respuesta de otro ítem.
2. Palabras que delaten el método, cuando la fuente no las da. Por ejemplo, «use el mcm» en un ítem de mcm.
3. Contextos irreales que obliguen a interpretar más que a calcular.

---

## 4. Opciones

1. **Orden.** Las opciones numéricas van en orden ascendente o descendente, el mismo sentido que la fuente cuando lo hay.
   - Con radicales o π se ordenan por el coeficiente.
   - Las expresiones (polinomios, intervalos, desigualdades) siguen un orden paralelo, como en la fuente.
2. **Misma forma de escribir en toda la lista:** todas enteras, todas fracciones o todas decimales. La excepción es un ítem de representaciones de un número (como P1), que mide representaciones.
3. **La clave no se delata por su forma.** No es la única «redonda», la única con otra forma de escribir ni la única simplificada. Puede ser la única que cumple una condición visible solo si también lo es en la fuente del patrón (P3: único múltiplo de 6; P33: única con x ≥ 3), porque ahí esa condición es el proceso que se mide.
4. **Posición de la clave en el orden numérico.** En la prueba, cada posición (menor, 2.ª, 3.ª, mayor) sale entre 5 y 14 veces, como el oficial (6, 9, 11, 12).
5. **Letras.**
   - Cada letra entre 8 y 15.
   - **Ninguna clave repetida entre ítems vecinos** (regla del plan, más estricta que el oficial, que tiene 8 repeticiones).
   - Como las opciones van en orden, la letra se mueve eligiendo los valores de los distractores, nunca desordenando.
6. **Suplir la respuesta.** La respuesta:
   - es positiva;
   - cabe en 4 espacios;
   - no lleva radicales ni literales;
   - si es fraccionaria, se acepta como fracción o como decimal exacto. Si hay varias correctas (como en P47), todas se listan en la clave.

---

## 5. Proceso por ítem: la ficha (obligatoria)

Cada ítem de `items.json` lleva su ficha. El juez la revisa.

```json
{"n": 2, "patron": "AR-14", "origen": "AZ5", "variacion": "inversa", "variacion_nota": "la fuente da el total y pide una parte; el nuestro da una parte y pide el total", "distancia": "lejos", "area": "AR", "tema": "AR.t2", "cap": "AR.c4", "hab": ["H2"], "estr": ["EF","PN","MO"], "nr": false,
 "t": "Tres socias compraron ... ¿Cuánto recibió Marta?", "fig": null,
 "opts": ["$15,000", "$12,000", "$9,000", "$7,200"], "key": "C",
 "calc": "36000*3/12",
 "cadena": ["sumar los aportes", "fracción de la parte pedida", "multiplicar por el total"],
 "ops": ["4+5+3", "36000/12", "3000*3"],
 "calculo_mental": ["4 + 5 + 3 = 12", "36,000 ÷ 12 = 3,000"],
 "dist": {"A": ["OTRO","36000*5/12"], "B": ["OTRO","36000*4/12"], "D": ["INV","36000/5"]},
 "atajo": "las cuatro opciones son múltiplos de 100: probarlas no ayuda"}
```

**Campos de la ficha:**
- `area`, `tema`, `cap` y `hab`: los códigos de `medir.py`. Son los del patrón.
- `estr`: el conjunto de estrategias que funcionan. La primera es la esperada.
- `calc`: la clave como expresión. `paa_mat.py` la evalúa con fracciones exactas y comprueba que coincide con la opción marcada.
- `dist`: el código de error (mapa de `matematicas-proceso.md`, sección 4) y la **fórmula que reproduce el valor** de cada distractor. El script la evalúa.
  - Al menos 2 de los 3 distractores llevan código distinto de REL; cada uno con código y valor numérico lleva una fórmula que opera sobre datos del enunciado.
  - Ningún distractor es REL si el patrón tiene un error para esa opción.
- `ops`: las operaciones que hace el alumno a mano. `medir.py` calcula su CC. Convención (la misma del corpus):
  - una potencia pequeña es una operación (`2**3`, no `2*2*2`);
  - no se cuenta escribir un resultado que ya está a la vista (8π/π, √1);
  - los productos de fracciones se escriben como fracciones (`1/4*1/6`), para que salte la marca de fracción.
- `calculo_mental`: los hechos memorizados que usa.
- `atajo`: por qué no hay una pista que las fuentes del patrón no tengan.

---

## 6. Reglas de proceso (de `matematicas-proceso.md`, sección 10.2)

1. **Cadena.** Pasos dentro del rango del patrón (`pasos`), en un orden que se pueda seguir. El paso de la trampa (el resultado intermedio, la otra incógnita) sigue siendo distractor.
2. **Cálculo sin calculadora.**
   - CC dentro de ±1 de la del oficial en esa posición, y ninguna por encima de 7 (el máximo oficial es 6).
   - Ningún número operado de más de 4 cifras significativas.
   - Los resultados intermedios son enteros o fracciones comunes, salvo que el patrón use decimales (dinero).
   - π queda simbólico.
   - Las raíces son exactas o se simplifican con 4, 9, 16, 25, 36, 49, 64 o 81.
   - Las ternas pitagóricas: 3-4-5 y sus múltiplos, 5-12-13, 8-15-17 y 45-45-90.
   - Ninguna división tiene resto, salvo que el resto sea la trampa (como en P27).
3. **No rutinarios.** Los 8 del plano, cada uno con un paso que desbloquea como en las fuentes del patrón:
   - sustituir un bloque entero;
   - particularizar;
   - tantear con restricciones;
   - simetría o recomposición;
   - datos ocultos en dos etapas (P33: deducir el parámetro antes de resolver; P37: ver qué ángulos se igualan).

   Un ejercicio de fórmula o un procedimiento estándar (teorema del residuo, despejar un bloque cuando la vía directa es igual de corta) **no** es H1. H1 tampoco va de habilidad secundaria en un ítem que no es no rutinario.
4. **Distractores.** Salen del mapa de errores.
   - Cada ítem usa el mapa de errores de su patrón; un REL de la fuente se cambia por un error del mapa.
   - Al menos 2 de los 3 distractores con código (regla de generación: el oficial la cumple en 34 de 45 y corregimos donde falla).
   - Cada distractor con código y valor numérico lleva su fórmula, y la fórmula **opera** sobre datos del enunciado (`95//3+1`, no `32`). En opciones de texto o expresión basta el código.
   - En toda la prueba, al menos el 81 % de los distractores con código, como el oficial (109 de 135); la meta es el 90 %.
   - No hay cuota de error dominante por área: en el oficial ninguno llega a la mitad de los ítems (PAR es el más frecuente en Aritmética, Datos y Álgebra; FORM y PAR en Geometría).
5. **Estrategias.** El mismo conjunto que el patrón:
   - si las fuentes del patrón se resuelven probando las opciones, el nuestro también;
   - si no, tampoco;
   - ningún atajo que el patrón no tenga.
6. **Clave única.** Antes de fijar las opciones hay que resolver cada distractor como si fuera la clave y buscarle un argumento. Si lo tiene, se cambia el distractor.
7. **Independencia.**
   - Ninguna clave aparece como dato que la delate en otro ítem.
   - Independencia medida en el oficial (`../investigacion/matematicas-analisis-complementario.md`, eje 1). El juez usa el valor del oficial; al generar no se añade ninguna ayuda que el patrón no tenga:
     - clave de un ítem con 2 o más números en común en otro enunciado: ≤ 1 par (R-IND-1, `capa_v2.py`);
     - figura compartida: ≤ 1 par, y con claves distintas (el oficial repite clave en P16-P17; no se copia) (R-IND-2);
     - valor de 2 o más cifras de la clave o de un intermedio que aparece como dato u opción en el ítem anterior o siguiente: ≤ 8 pares (R-IND-3);
     - ítems seguidos con el mismo tema y la misma capacidad: ≤ 4 pares, los del plano (R-IND-4). Esto sustituye la antigua regla «nunca vecinos», que el propio oficial no cumple (P39-P40);
     - un ítem que da o enseña la fórmula, el procedimiento o la trampa que otro necesita: ≤ 2 fórmulas y 3 principios, los mismos pares que el oficial (P40→P44, P38→P55, P39-P42, P39-P40, P7-P46) (R-IND-5, juez sí/no por par);
     - ítems seguidos con la misma cadena: ≤ 2 (P32-P33, P43-P44) (R-IND-6).
8. **Dificultad por bloque** (eje 2). No hay curva creciente en el oficial (Spearman por bloque de −0.40 a 0.52). Además de CC ±1 y RZ igual (regla 2) y los no rutinarios en sus 8 posiciones:
   - el reparto de niveles 1, 2 y 3 de cada bloque queda a ±1 del oficial (R-DIF-3; nivel 3 = no rutinario o D ≥ 8; nivel 1 = D ≤ 3);
   - el primer ítem de cada bloque no es más difícil que el del oficial (niveles 2, 2, 2, 3, 2) (R-DIF-4).
9. **Carga de tiempo** (eje 3; modelo en la sección 4 del análisis complementario: 0.4 s por palabra, 10-15 s por figura, 12 s por operación o 15 si hay 3 o más cifras, fracción o raíz, y la decisión). Todo lo mide `capa_v2.py`, con el oficial como techo:
   - palabras de enunciado ≤ 1,349 y operaciones a mano ≤ 130 (sin la tolerancia del 10% que había antes);
   - tiempo modelado total ≤ 59.7 min y cada bloque ≤ el oficial + 3%;
   - ningún ítem por encima de 118 s, y como mucho 5 de 100 s o más;
   - como mucho 4 ítems que operen con números de 3 o más cifras significativas. Si la fuente opera con 350 (2 cifras), el nuestro no opera con 325 (3 cifras).
10. **Equidad y contexto** (eje 4; pautas de revisión de equidad del College Board y ETS). El juez usa el valor del oficial; al generar, la meta es 0:
    - nombres: entre 37.5% y 62.5% femeninos, sin grupos de un solo sexo (R-EQ-1);
    - ningún escenario de nivel socioeconómico alto u ocio de pago (club, piscina, seguro) (R-EQ-2; oficial 5);
    - ningún azar con dinero: lotería, rifa ni apuesta (R-EQ-3; oficial 1, P2). Un reparto proporcional va como ganancia de un negocio;
    - unidades métricas o de uso diario en El Salvador: la libra se admite; pies, millas, galones y pulgadas no (R-EQ-4; oficial 1, pies en P43);
    - ningún ítem exige reglas de un juego, deporte o seguro (R-EQ-5; oficial 0);
    - como mucho 2 ítems con una palabra regional o un calco que frene la lectura (R-EQ-6), y ninguna con doble sentido local (por ejemplo, «banda»).

---

## 7. Figuras

- **Por script, nunca a mano.** `tools/figuras.py` las dibuja desde `fig` (tipo y parámetros) en `items.json`. Esos mismos datos alimentan `calc`.
- **Estilo del oficial:**
  - línea negra fina y relleno gris;
  - letras de los puntos en cursiva serif;
  - cotas con barras;
  - cuadradito de ángulo recto;
  - cuadrícula punteada en el plano y en las barras.
- **Escala.** Todas las figuras están a escala. Si alguna no puede estarlo, el enunciado dice «La figura no está dibujada a escala.» (nota 1 del oficial).
- **Todo dato que el enunciado nombra se ve en la figura** (lección del piloto): el centro y los puntos medios llevan punto o marca de lados iguales; un radio rotulado se dibuja como segmento desde el centro.
- **Revisión mirando la imagen.** Después de generarla, un modelo **mira** cada PNG y comprueba que medidas, rótulos y escala coinciden con el enunciado y con `calc`. Se anota en `revision_figuras.md`.
- **Archivos:** en `img/fig_NN.png`. Se insertan con `![Figura del ejercicio NN](img/fig_NN.png)`.

---

## 8. Retroalimentación

**Molde de cada ítem:**

```
### Ejercicio N (clave X)

**Área:** … · **Tema:** … · **Capacidad que se mide:** … · **Habilidad:** …

**Solución.** Paso 1 … Paso 2 … (las cuentas a mano, en líneas aparte cuando son ecuaciones).
Por consiguiente, la opción correcta es la X.     ← en suplir: «Por consiguiente, la respuesta correcta es N.»

**Otro camino.** … (al menos uno cuando el ítem lo admite: probar las opciones, un caso más simple, simetría, una tabla).

**Por qué fallan las otras opciones.**
- (A) [valor]: [el error, en palabras del alumno: «se detuvo en …», «sumó en vez de multiplicar», «tomó el diámetro como radio»].
- …
```

**Reglas:**
- Los cuatro niveles van con las palabras exactas de la Guía (`medir.py`: `TEMAS`, `CAPS`, `HABS`).
- El cierre es literal de la Guía.
- Cada distractor se explica con su código de error **traducido** a una frase. El código no aparece en el texto para el alumno.
- **Si la retro necesita forzar** («aunque podría pensarse…»), el ítem está mal: se rehace el ítem, no la retro.
- **Extensión:** de 90 a 220 palabras por ítem.

---

## 9. Juez calibrado (el oficial vale 100)

`paa_mat.py` corre cada criterio sobre nuestra prueba y sobre el oficial (`referencia/corpus_oficial.json`, P1-P55). El umbral es el valor del oficial; nuestras reglas más estrictas se exigen al generar, no al juzgar.

| N.º | Criterio | Umbral (el oficial lo cumple) |
|---|---|---|
| J1 | Clave correcta y única (script) | 55/55 |
| J2 | Plano: área y formato por posición | Exacto |
| J3 | Distractores con error nombrado | ≥ 81 % |
| J4 | Fórmulas con operación que reproducen el valor | Todas (oficial 61/61) |
| J5 | CC total y máxima | 144 ± 10 %; máx. 7 (oficial 6) |
| J6 | RZ total; no rutinarios | 164 ± 10 %; 8 ± 1 |
| J7 | Habilidad principal | H2 36, H1 8, H3 7, H4 4, cada una ±2 |
| J8 | Estrategias por ítem; ítems donde funciona TE | 1.9-2.3; 13 ± 2 |
| J9 | Opciones numéricas en orden | ≥ 89 % |
| J10 | Letras | 8-15 por letra; racha ≤ 3 |
| J11 | Posición de la clave en el orden | Cada posición 5-14 |
| J12 | Fuentes: ≤ 18 del oficial (con la Amarilla); nunca dos seguidos de la misma fuente; CC ±1 de la posición | sí |
| J13 | Distancia a la fuente (juez: ningún ítem es una fuente con otros números o contexto) | 55/55 «lejos» |

---

## 10. Verificación (liviana)

1. **Autorrevisión** con la lista de 10.1.
2. **`paa_mat.py`** sin errores.
3. **Figuras** generadas y revisadas mirando la imagen.
4. **Resolvedores.** Haiku y Sonnet resuelven `alumno.txt` «a mano, mostrando cada cuenta», sin calculadora ni código. Lo mismo hacen con la prueba de práctica, en el mismo ensayo.
   - Se revisa cada fallo y cada camino distinto del de la ficha.
   - Un argumento sostenible a favor de otra opción es doble clave: se rehace el ítem.
   - El número de fallos se compara solo con el oficial corrido igual. La dificultad de cálculo se juzga con CC, no con los modelos.
5. **Capa v2 frente al oficial** (`tools/capa_v2.py <items.json>`): clave «redonda», más larga o de forma distinta; opciones en orden; pasos y operaciones; independencia entre ítems; orden de dificultad por bloque; palabras y operaciones totales; tiempo modelado total, por bloque y por ítem; ítems con números de 3 cifras; azar con dinero y unidades ajenas. Cada medida con el mismo script sobre P1-P55; el umbral es el valor del oficial. Fallos: 0.
6. **Una ronda de corrección.** Las revisiones Opus son solo de los ítems marcados; no hay auditorías en cadena.

### 10.1 Lista de autorrevisión

**Por ítem**

- [ ] `patron` y `origen` declarados; capacidad y habilidad del patrón; `variacion` y `variacion_nota`; `distancia` «lejos»
- [ ] Cadena con los mismos pasos; CC ±1; sin calculadora (dig ≤ 4, raíces exactas, π simbólico)
- [ ] La clave sale de `calc`; ninguna otra opción defendible
- [ ] Al menos 2 de 3 distractores con código; fórmula que opera en cada numérico con código; ninguno de relleno donde el patrón tiene error
- [ ] Mismas estrategias que el patrón; ningún atajo nuevo
- [ ] Opciones en orden y con la misma forma de escribir; la clave no se delata por su forma
- [ ] Figura generada desde los mismos datos y revisada mirando la imagen
- [ ] Retro con los cuatro niveles, la solución, otro camino y el error de cada distractor

**Por prueba**

- [ ] 55 ítems, 60 minutos, plano exacto
- [ ] Letras 8-15, sin vecinos iguales; posiciones de la clave 5-14 cada una
- [ ] Juez J1-J12 en verde
- [ ] Ningún ítem da la respuesta de otro
- [ ] Versión y fecha en el encabezado: «Matemáticas, prueba N, vN (dd/mm/aaaa)»

---

## 11. Archivos

```
Matematicas/simulacros/NN-nombre/
  items.json          los 55 ítems con su ficha (sección 5)
  feedback.json       {n: {solucion, caminos, distractores: {L: texto}}}
  img/fig_NN.png      figuras generadas por figuras.py
  alumno.txt          generado: cuadernillo sin clave, para los resolvedores
  revision_figuras.md revisión de cada figura mirando la imagen
  <nombre>.md         generado: el entregable
```

**Pasos.**

```
python tools/figuras.py Matematicas/simulacros/NN-nombre
python tools/paa_mat.py Matematicas/simulacros/NN-nombre --titulo "Matemáticas, prueba N" --version vN
```

`paa_mat.py` hace cuatro cosas:
- comprueba el plano y la ficha;
- recalcula cada clave y cada distractor;
- corre el juez contra el oficial;
- genera `alumno.txt` y el `.md`.

Todo lo que marque se corrige antes de pasar a los resolvedores. **Antes de cambiar esta skill**, se respalda en `_desfasado/Matematicas/skill/versiones-anteriores/SKILL_vN.md`.

---

## 12. Por qué cada regla (respaldo)

| Regla | Evidencia |
|---|---|
| Carga por posición (del oficial) | El oficial no tiene una curva creciente: el perfil es ítem por ítem (`matematicas-analisis.md`, sección 10.2) |
| Distractores con fórmula | La Guía no explica los distractores; las 92 fórmulas que operan sobre datos reproducen su valor (`matematicas-proceso.md`, sección 4) |
| Al menos 2 errores por ítem | El 19 % del oficial es relleno (P38 con 3) y es un defecto: un relleno no mide nada |
| CC ±1 | Los modelos no sienten el «sin calculadora»: la carga se mide por script |
| Mismas estrategias | Un ítem más rígido o con un atajo nuevo cambia lo que mide |
| Opciones en orden | 34 de 38 numéricas de la prueba y 24 de 25 de la Guía |
| No rutinarios en 3, 4, 5, 32, 33, 37, 41 y 54 | La anatomía de la prueba |

---

## 13. Versiones

| Versión | Fecha | Cambio |
|---|---|---|
| v1 | 15/12/2026 | Primera versión (respaldo en `_desfasado/Matematicas/skill/versiones-anteriores/SKILL_v1.md`) |
| v3 | 16/12/2026 | Análisis complementario (independencia, dificultad, tiempo y equidad): reglas 6.7 a 6.10; `capa_v2.py` sin tolerancia del 10% y con tiempo modelado y equidad (respaldo de la v2 en `_desfasado/Matematicas/skill/versiones-anteriores/SKILL_v2.md`) |
| v4 | 17/12/2026 | Banco de patrones en lugar de gemelos (sección 1); J12 de fuentes y J13 de distancia en `paa_mat.py`; descargo en el cuadernillo (respaldo de la v3 en `_desfasado/Matematicas/skill/versiones-anteriores/SKILL_v3.md`) |
| v2 | 15/12/2026 | Auditoría Opus: juez recalibrado (CC 144, máx. 6; TE 13; J4 solo fórmulas que operan), H1 depurado, recuadro de fórmulas en la hoja de referencia, regla de condición visible relativa al gemelo, distractores sin cuota por área. Piloto (10 gemelos, Haiku y Sonnet 20/20, tiempos iguales al oficial): figuras con centro y puntos medios marcados |


## Descargo en el cuadernillo (decisión de Soham, 17/12/2026)

Como hace el College Board, el cuadernillo que ve el estudiante lleva un descargo, después de las notas de la hoja de referencia. Lo pone el generador (`paa_mat.py`: `DESCARGO_MARCA`, en el .md y en `alumno.txt`), así que sobrevive a cada regeneración: no lo escribas a mano ni lo quites.
- Sobre la marca: «PAA es una marca del College Board, que no está afiliado a KEY INSTITUTE ni respalda este material.»
- Nada de lo que ve el estudiante dice «oficial» (ni «prueba oficial», ni una opción con esa palabra). La comparación con la prueba de práctica del College Board va solo en `decisiones.md` y en la ficha técnica para el docente.
