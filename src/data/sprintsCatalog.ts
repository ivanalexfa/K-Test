import type { ParteId, SprintConfig } from '../types/exam';

/**
 * Sprints de 15 minutos con las pruebas de Key (ADR examen/0006 y 0007): uno por lectura, uno por
 * segmento y uno por área de Matemáticas, 13 en total. Las lecturas y los segmentos nunca se parten.
 * Matemáticas sigue la columna Área de la clave: la selección múltiple del área y sus preguntas
 * abiertas (46 al 55).
 */
/** Las preguntas de Key llevan la versión en el id (lectura-key2-12): ADR examen/0007. */
const idsKey = (parte: ParteId, numeros: number[]) => numeros.map((n) => `${parte}-key2-${n}`);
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
  ...[
    {
      title: 'Aritmética',
      description: 'Operaciones con números reales, razón, proporción y porcentaje, divisibilidad y factores primos, y radicales.',
      topics: ['Números reales', 'Razón y porcentaje', 'Teoría de números'],
      numeros: [...rango(1, 11), 46, 47],
    },
    {
      title: 'Análisis de datos y probabilidad',
      description: 'Probabilidad y conteo, media, mediana y moda, dispersión, población y muestra, y gráficas.',
      topics: ['Probabilidad', 'Tendencia central', 'Gráficas'],
      numeros: [...rango(12, 20), 48, 49],
    },
    {
      title: 'Álgebra',
      description: 'Expresiones, ecuaciones e inecuaciones, sistemas, funciones, patrones, variación, rectas y coordenadas.',
      topics: ['Ecuaciones', 'Funciones', 'Sistemas'],
      numeros: [...rango(21, 33), 50, 51, 52],
    },
    {
      title: 'Geometría',
      description: 'Pitágoras, rectas y ángulos, círculos y polígonos, áreas y volúmenes de sólidos.',
      topics: ['Ángulos', 'Círculos y polígonos', 'Volúmenes'],
      numeros: [...rango(34, 45), 53, 54, 55],
    },
  ].map(
    (b, i): SprintConfig => ({
      id: `sprint-m${i + 1}`,
      code: `M-0${i + 1}`,
      title: b.title,
      parte: 'matematicas',
      mode: 'sprint_math',
      durationMinutes: 15,
      description: b.description,
      topics: b.topics,
      questionIds: idsKey('matematicas', b.numeros),
    }),
  ),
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
      title: 'Segmento III · Historia de la cuchara y el tenedor',
      description: 'Cómo se funde el metal de los cubiertos en un taller de platería, en La Edad de Oro de José Martí (1889).',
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
