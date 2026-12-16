export type OptionId = 'A' | 'B' | 'C' | 'D';

export type UserRole = 'student' | 'teacher';

export type TestMode = 'simulacro' | 'sprint_reading' | 'sprint_math';

/** Área que puntúa de 200 a 800: Lectura y Redacción juntas, y Matemáticas. */
export type SectionType = 'reading' | 'math';

/** Partes de la Prueba de práctica de la PAA, en el orden de la prueba. */
export type ParteId = 'lectura' | 'redaccion' | 'matematicas';

/** Una respuesta: la letra (A–D) o, en respuesta abierta, lo que escribió el estudiante. */
export type Respuesta = string;

export interface SprintConfig {
  id: string;
  code: string;
  title: string;
  parte: ParteId;
  mode: TestMode;
  durationMinutes: number;
  description: string;
  topics: string[];
  questionIds: string[];
}

export interface OpcionPaa {
  id: OptionId;
  texto: string;
}

export interface PreguntaPaa {
  id: string;
  parte: ParteId;
  /** Número de la pregunta en su parte, como en el folleto. */
  numero: number;
  grupo: string;
  tipo: 'opcion' | 'abierta';
  enunciado: string;
  opciones: OpcionPaa[];
  /** Imagen recortada del folleto y su descripción (texto alternativo). */
  figura?: string;
  descripcionFigura?: string;
  /** Letra correcta, o la primera respuesta aceptada en las abiertas. */
  clave: string;
  /** Respuestas abiertas aceptadas (por ejemplo, «1/9» y «.111»). */
  aceptadas?: string[];
  /** Por qué la clave es la correcta y por qué tientan las otras; solo se ve en el solucionario. */
  retroalimentacion?: string;
}

/** Un bloque de la prueba: una lectura, un segmento de redacción o un grupo de ejercicios. */
export interface GrupoPaa {
  id: string;
  encabezado?: string;
  introduccion?: string;
  instrucciones?: string;
  cuerpo?: string;
  figura?: string;
  descripcionFigura?: string;
  /** De dónde se tomó el texto (autor, obra y enlace), en letra pequeña debajo de la lectura. */
  fuente?: string;
  notas: string[];
  /** Lecturas dobles (Lectura A y Lectura B), cada una con su introducción y su fuente. */
  textos: { titulo: string; cuerpo: string; introduccion?: string; fuente?: string }[];
  preguntas: string[];
}

export interface PartePaa {
  id: ParteId;
  numero: number;
  titulo: string;
  area: SectionType;
  minutos: number;
  ejercicios: number;
  instrucciones: string;
  referencia?: string;
  /** Hoja de fórmulas ilustradas y su texto alternativo. */
  figuraReferencia?: string;
  descripcionFiguraReferencia?: string;
  /** Triángulo ABC con la altura CD de la hoja de referencia (ADR examen/0007). */
  figuraTriangulo?: string;
  descripcionFiguraTriangulo?: string;
  grupos: GrupoPaa[];
}

export interface SimulacroPaa {
  titulo: string;
  fuente: string;
  partes: PartePaa[];
  preguntas: Record<string, PreguntaPaa>;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  cohort: string;
  createdAt: string;
  /** Versión de los términos aceptada (src/legal/version.ts); null si aún no acepta. */
  termsVersion?: string | null;
}


export interface StudyMaterial {
  id: string;
  title: string;
  section: SectionType;
  category: string;
  summary: string;
  content: string;
  readingTimeMinutes: number;
  authorId: string;
  authorName: string;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  attachmentUrl?: string | null;
  youtubeUrl?: string | null;
  createdAt: string;
}

export interface TestAttemptRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userCohort: string;
  mode: TestMode;
  modeTitle: string;
  readingCorrect: number;
  readingTotal: number;
  mathCorrect: number;
  mathTotal: number;
  totalCorrect: number;
  totalQuestions: number;
  percentage: number;
  scaledScore: number;
  durationSeconds: number;
  answers: Record<string, Respuesta>;
  completedAt: string;
}
