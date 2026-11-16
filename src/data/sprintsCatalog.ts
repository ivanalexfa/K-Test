import type { ParteId, SprintConfig } from '../types/exam';

/**
 * Sprints por tema con los ejercicios de la Prueba de práctica (ADR examen/0003).
 * Todos duran 15 minutos y llevan una cantidad de preguntas proporcional a ese tiempo: la PAA da
 * cerca de un minuto por pregunta (Lectura 50/45, Redacción 30/25, Matemáticas 60/55). Las lecturas
 * y los segmentos de Redacción no se parten: cada sprint toma bloques completos.
 */
const ids = (parte: ParteId, numeros: number[]) => numeros.map((n) => `${parte}-${n}`);
const rango = (desde: number, hasta: number) => Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);

export const SPRINTS_CATALOG: SprintConfig[] = [
  {
    id: 'sprint-m1',
    code: 'M-01',
    title: 'Números y operaciones',
    parte: 'matematicas',
    mode: 'sprint_math',
    durationMinutes: 15,
    description: 'Recta numérica, proporciones, primos y factores, porcentajes, radicales y exponentes.',
    topics: ['Aritmética', 'Porcentajes', 'Exponentes y radicales'],
    questionIds: ids('matematicas', [...rango(1, 11), 14, 46, 47]),
  },
  {
    id: 'sprint-m2',
    code: 'M-02',
    title: 'Datos, estadística y probabilidad',
    parte: 'matematicas',
    mode: 'sprint_math',
    durationMinutes: 15,
    description: 'Probabilidad, conteo, gráficas, moda, mediana, desviación estándar y tallo y hoja.',
    topics: ['Probabilidad', 'Estadística', 'Gráficas'],
    questionIds: ids('matematicas', [12, 13, ...rango(15, 20), 48, 49]),
  },
  {
    id: 'sprint-m3',
    code: 'M-03',
    title: 'Álgebra y funciones',
    parte: 'matematicas',
    mode: 'sprint_math',
    durationMinutes: 15,
    description: 'Ecuaciones, lenguaje algebraico, dominio y evaluación de funciones, pendiente y variación.',
    topics: ['Ecuaciones', 'Funciones', 'Modelos'],
    questionIds: ids('matematicas', [...rango(21, 33), 50, 51, 52]),
  },
  {
    id: 'sprint-m4',
    code: 'M-04',
    title: 'Geometría y medición',
    parte: 'matematicas',
    mode: 'sprint_math',
    durationMinutes: 15,
    description: 'Triángulos, ángulos, círculos, áreas y volúmenes de cuerpos geométricos.',
    topics: ['Ángulos', 'Áreas', 'Volúmenes'],
    questionIds: ids('matematicas', [...rango(34, 45), 53, 54, 55]),
  },
  {
    id: 'sprint-r1',
    code: 'R-01',
    title: 'Redacción: segmentos I y II',
    parte: 'redaccion',
    mode: 'sprint_reading',
    durationMinutes: 15,
    description: 'Idea principal, enunciados que sobran, estilo y orden de un texto descriptivo.',
    topics: ['Cohesión', 'Estilo', 'Orden de ideas'],
    questionIds: ids('redaccion', rango(1, 14)),
  },
  {
    id: 'sprint-r2',
    code: 'R-02',
    title: 'Redacción: segmentos III y IV',
    parte: 'redaccion',
    mode: 'sprint_reading',
    durationMinutes: 15,
    description: 'Conectores, concordancia, puntuación y precisión del vocabulario.',
    topics: ['Conectores', 'Normativa', 'Vocabulario'],
    questionIds: ids('redaccion', rango(15, 25)),
  },
  {
    id: 'sprint-l1',
    code: 'L-01',
    title: 'Lectura: textos informativos',
    parte: 'lectura',
    mode: 'sprint_reading',
    durationMinutes: 15,
    description: 'Dos textos de ciencia y sociedad: idea principal, vocabulario en contexto e inferencias.',
    topics: ['Idea principal', 'Vocabulario', 'Inferencia'],
    questionIds: ids('lectura', rango(12, 25)),
  },
  {
    id: 'sprint-l2',
    code: 'L-02',
    title: 'Lectura: lecturas comparadas',
    parte: 'lectura',
    mode: 'sprint_reading',
    durationMinutes: 15,
    description: 'Dos lecturas sobre matemáticas y arte, y la relación entre ellas.',
    topics: ['Comparación', 'Propósito del autor', 'Argumentación'],
    questionIds: ids('lectura', rango(33, 45)),
  },
];
