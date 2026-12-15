import type { ParteId, SprintConfig } from '../types/exam';

/**
 * Sprints de 15 minutos. Matemáticas: por tema, con los ejercicios de la Prueba de práctica (ADR
 * examen/0003). Lectura y Redacción: uno por lectura y uno por segmento de las pruebas de Key, con
 * todas sus preguntas (ADR examen/0006).
 * Los de Matemáticas llevan una cantidad de preguntas proporcional a los 15 minutos (la PAA da cerca
 * de un minuto por pregunta); las lecturas y los segmentos nunca se parten.
 */
const ids = (parte: ParteId, numeros: number[]) => numeros.map((n) => `${parte}-${n}`);
/** Lectura y Redacción son las pruebas de Key (ADR examen/0006): sus preguntas llevan la versión en el id. */
const idsKey = (parte: ParteId, numeros: number[]) => numeros.map((n) => `${parte}-key1-${n}`);
const rango = (desde: number, hasta: number) => Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);

interface Bloque {
  title: string;
  description: string;
  numeros: number[];
  topics?: string[];
}

/** Un sprint por lectura o por segmento, con todas sus preguntas (ADR examen/0006). */
const sprintsPorBloque = (parte: ParteId, letra: 'L' | 'R', bloques: Bloque[], temas: string[]): SprintConfig[] =>
  bloques.map((b, i) => ({
    id: `sprint-${letra.toLowerCase()}${i + 1}`,
    code: `${letra}-${String(i + 1).padStart(2, '0')}`,
    title: b.title,
    parte,
    mode: 'sprint_reading',
    durationMinutes: 15,
    description: b.description,
    topics: b.topics ?? temas,
    questionIds: idsKey(parte, b.numeros),
  }));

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
  ...sprintsPorBloque('redaccion', 'R', [
    {
      title: 'Segmento I · La barraca',
      description: 'Un amanecer en la huerta de Valencia, de Vicente Blasco Ibáñez (1898).',
      numeros: rango(1, 9),
    },
    {
      title: 'Segmento II · Nuestro primer cigarro',
      description: 'Dos niños exploran un pozo y un cañaveral, en un cuento de Horacio Quiroga (1917).',
      numeros: rango(10, 14),
    },
    {
      title: 'Segmento III · El casabe',
      description: 'Cómo los taínos convertían la yuca venenosa en pan, según Cayetano Coll y Toste (1907).',
      numeros: rango(15, 20),
    },
    {
      title: 'Segmento IV · El clima del genio',
      description: 'El genio y el momento que lo hace posible, en un ensayo de José Ingenieros (1913).',
      numeros: rango(21, 25),
    },
  ], ['Idea general', 'Enunciados que sobran', 'Estilo e integración']),
  ...sprintsPorBloque('lectura', 'L', [
    {
      title: 'Lectura 1 · Los inválidos',
      description: 'Narrativa: el caballo Diamante sale de la mina, en un cuento de Baldomero Lillo.',
      numeros: rango(1, 11),
      topics: ['Vocabulario', 'Ideas del texto', 'Inferencias'],
    },
    {
      title: 'Lectura 2 · Volcanes vistos desde el espacio',
      description: 'Expositivo: la NASA y el Smithsonian leen en los árboles si un volcán despierta.',
      numeros: rango(12, 18),
      topics: ['Vocabulario', 'Ideas del texto', 'Evidencia'],
    },
    {
      title: 'Lectura 3 · La ameba de fuego',
      description: 'Expositivo con gráfica: un organismo complejo que soporta un calor récord.',
      numeros: rango(19, 25),
      topics: ['Ideas del texto', 'Gráfica', 'Propósito'],
    },
    {
      title: 'Lectura 4 · En paz',
      description: 'Poema de Amado Nervo en el que el hablante le habla a la Vida.',
      numeros: rango(26, 32),
      topics: ['Lenguaje figurado', 'Vocabulario', 'Interpretación'],
    },
    {
      title: 'Lectura 5 · Martí y Rodó',
      description: 'Lecturas comparadas sobre la educación y el espíritu, y la relación entre ellas.',
      numeros: rango(33, 45),
      topics: ['Comparación', 'Propósito del autor', 'Inferencias'],
    },
  ], ['Vocabulario', 'Ideas del texto', 'Inferencias']),
];
