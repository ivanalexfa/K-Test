import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  dbAll,
  dbGet,
  dbRun,
  dbBatch,
  getUploadsDir,
  isTursoConfigured,
  type HttpError,
  type SqlArg,
  type SqlStatement,
} from './dbDriver.ts';
import { isProdAuthEnforced, verifyTeacherPinConstantTime } from './auth.ts';
import simulacroRaw from '../src/data/simulacroPaa.json' with { type: 'json' };
import { SPRINTS_CATALOG } from '../src/data/sprintsCatalog.ts';
import { INICIO_DEL_CONSENTIMIENTO, MESES_DE_CONSERVACION, VERSION_LEGAL } from '../src/legal/version.ts';
import { normalizarUrlYoutube } from '../src/utils/youtube.ts';

export const UPLOADS_DIR = getUploadsDir();

let dbInitPromise: Promise<void> | null = null;

export { resetLocalDbInstance } from './dbDriver.ts';

export function resetDbInitPromise(): void {
  dbInitPromise = null;
}

export interface DbUserRow {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher';
  cohort: string;
  microsoftOid?: string | null;
  googleId?: string | null;
  authProvider?: string | null;
  createdAt: string;
  termsVersion?: string | null;
}

export interface DbStudyMaterialRow {
  id: string;
  title: string;
  section: 'reading' | 'math';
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

interface DbAttemptQueryRow {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userCohort: string;
  mode: 'simulacro' | 'sprint_reading' | 'sprint_math';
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
  answersJson: string;
  completedAt: string;
}

export interface DbTestAttemptRecord extends Omit<DbAttemptQueryRow, 'answersJson'> {
  answers: Record<string, string>;
}

function createDbHttpError(message: string, statusCode: number, code?: string): HttpError {
  const err: HttpError = new Error(message);
  err.statusCode = statusCode;
  if (code) err.code = code;
  return err;
}

/** Ids fijos de las cuentas ficticias que siembra el entorno local. Las reales llevan ids al azar. */
const CUENTAS_DE_EJEMPLO = [
  'tch-1',
  'tch-2',
  ...Array.from({ length: 12 }, (_, i) => `stu-${i + 1}`),
];

export async function ensureDbReady(): Promise<void> {
  if (!dbInitPromise) {
    dbInitPromise = initializeSchemaAndSeed().catch((err: unknown) => {
      dbInitPromise = null;
      throw err;
    });
  }
  return dbInitPromise;
}

async function initializeSchemaAndSeed(): Promise<void> {
  await dbBatch([
    {
      sql: `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL CHECK(role IN ('student', 'teacher')),
        cohort TEXT NOT NULL,
        microsoft_oid TEXT,
        google_id TEXT,
        auth_provider TEXT DEFAULT 'local',
        terms_version TEXT,
        terms_accepted_at TEXT,
        terms_age TEXT,
        created_at TEXT NOT NULL
      )`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS study_materials (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        section TEXT NOT NULL CHECK(section IN ('reading', 'math')),
        category TEXT NOT NULL,
        summary TEXT NOT NULL,
        content TEXT NOT NULL,
        reading_time_minutes INTEGER NOT NULL,
        author_id TEXT NOT NULL,
        author_name TEXT NOT NULL,
        attachment_name TEXT,
        attachment_mime TEXT,
        attachment_size INTEGER,
        attachment_url TEXT,
        youtube_url TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS test_attempts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        mode TEXT NOT NULL CHECK(mode IN ('simulacro', 'sprint_reading', 'sprint_math')),
        mode_title TEXT NOT NULL,
        reading_correct INTEGER NOT NULL,
        reading_total INTEGER NOT NULL,
        math_correct INTEGER NOT NULL,
        math_total INTEGER NOT NULL,
        total_correct INTEGER NOT NULL,
        total_questions INTEGER NOT NULL,
        percentage INTEGER NOT NULL,
        scaled_score INTEGER NOT NULL,
        duration_seconds INTEGER NOT NULL,
        answers_json TEXT NOT NULL,
        completed_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS uploaded_files (
        filename TEXT PRIMARY KEY,
        mime_type TEXT NOT NULL,
        size INTEGER NOT NULL,
        data_base64 TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL
      )`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        reset_at INTEGER NOT NULL
      )`,
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_attempts_user_completed ON test_attempts(user_id, completed_at DESC)`,
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_materials_section_created ON study_materials(section, created_at DESC)`,
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at)`,
    },
  ]);

  const mig = await dbGet<{ version: string }>(
    `SELECT version FROM schema_migrations WHERE version = 'v1_columns'`
  );
  if (!mig) {
    // Safe column migrations for pre-existing local SQLite databases
    const migrationCols = [
      `ALTER TABLE users ADD COLUMN microsoft_oid TEXT`,
      `ALTER TABLE users ADD COLUMN auth_provider TEXT DEFAULT 'local'`,
      `ALTER TABLE users ADD COLUMN google_id TEXT`,
      `ALTER TABLE study_materials ADD COLUMN attachment_name TEXT`,
      `ALTER TABLE study_materials ADD COLUMN attachment_mime TEXT`,
      `ALTER TABLE study_materials ADD COLUMN attachment_size INTEGER`,
      `ALTER TABLE study_materials ADD COLUMN attachment_url TEXT`,
    ];

    for (const sql of migrationCols) {
      try {
        await dbRun(sql);
      } catch {
        // Column already exists
      }
    }
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('v1_columns', ?)`,
      [new Date().toISOString()]
    );
  }

  const migClearPw = await dbGet<{ version: string }>(
    `SELECT version FROM schema_migrations WHERE version = 'v2_clear_passwords'`
  );
  if (!migClearPw) {
    await dbRun(`UPDATE users SET password = '' WHERE password != ''`);
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('v2_clear_passwords', ?)`,
      [new Date().toISOString()]
    );
  }

  const migTerms = await dbGet<{ version: string }>(
    `SELECT version FROM schema_migrations WHERE version = 'v3_terms'`
  );
  if (!migTerms) {
    for (const sql of [
      `ALTER TABLE users ADD COLUMN terms_version TEXT`,
      `ALTER TABLE users ADD COLUMN terms_accepted_at TEXT`,
    ]) {
      try {
        await dbRun(sql);
      } catch {
        // La columna ya existe
      }
    }
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('v3_terms', ?)`,
      [new Date().toISOString()]
    );
  }

  const migEdad = await dbGet<{ version: string }>(
    `SELECT version FROM schema_migrations WHERE version = 'v4_terms_age'`
  );
  if (!migEdad) {
    try {
      await dbRun(`ALTER TABLE users ADD COLUMN terms_age TEXT`);
    } catch {
      // La columna ya existe
    }
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('v4_terms_age', ?)`,
      [new Date().toISOString()]
    );
  }

  const migYoutube = await dbGet<{ version: string }>(
    `SELECT version FROM schema_migrations WHERE version = 'v5_material_youtube'`
  );
  if (!migYoutube) {
    try {
      await dbRun(`ALTER TABLE study_materials ADD COLUMN youtube_url TEXT`);
    } catch {
      // La columna ya existe
    }
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('v5_material_youtube', ?)`,
      [new Date().toISOString()]
    );
  }

  // En TursoDB producción nunca sembramos usuarios ni intentos ficticios automáticamente.
  if (isTursoConfigured()) {
    return;
  }

  await seedDatabaseIfEmpty();

  const isCleanLocalSeed =
    (process.env.VITE_ENABLE_DEMO_ACCOUNTS || 'true').trim().toLowerCase() === 'false';

  if (!isCleanLocalSeed) {
    await ensureScaleSampleData();
    // Las cuentas de ejemplo (locales y ficticias) cuentan como aceptadas; las reales, no.
    if (!isProdAuthEnforced()) {
      await dbRun(
        `UPDATE users SET terms_version = ?, terms_accepted_at = ?
         WHERE id IN (${CUENTAS_DE_EJEMPLO.map(() => '?').join(',')}) AND COALESCE(terms_version, '') != ?`,
        [VERSION_LEGAL, new Date().toISOString(), ...CUENTAS_DE_EJEMPLO, VERSION_LEGAL]
      );
    }
  }
}

/** Guarda qué versión de los términos aceptó un usuario, cuándo y qué declaró de su edad. */
export async function acceptTerms(
  userId: string,
  version: string,
  edad: string | null = null
): Promise<DbUserRow | undefined> {
  await ensureDbReady();
  await dbRun(`UPDATE users SET terms_version = ?, terms_accepted_at = ?, terms_age = ? WHERE id = ?`, [
    version,
    new Date().toISOString(),
    edad,
    userId,
  ]);
  return getUserById(userId);
}

const INITIAL_FACULTY_TEACHERS: SqlArg[][] = [
  [
    'tch-1',
    'Dr. Roberto Méndez',
    'roberto.mendez@keyinstitute.edu.sv',
    '',
    'teacher',
    'Departamento de Matemáticas y Física Aplicada',
    'ms-oid-roberto-101',
    'microsoft',
    '2026-10-01T08:00:00Z',
  ],
  [
    'tch-2',
    'Mtra. Elena Valladares',
    'elena.valladares@keyinstitute.edu.sv',
    '',
    'teacher',
    'Coordinación de Lectura Crítica y Comunicación Científica',
    'ms-oid-elena-102',
    'microsoft',
    '2026-10-01T08:05:00Z',
  ],
];

const INITIAL_STUDY_MATERIALS: SqlArg[][] = [
  [
    'mat-1',
    'Guía Esencial: Relaciones de Volúmenes y Triángulos Especiales en la PAA',
    'math',
    'Geometría y Trigonometría',
    'Domina la comparación rápida entre cilindros, conos y esferas, así como las razones exactas en triángulos 30°-60°-90° y 45°-45°-90°.',
    `En la sección de Matemáticas de la PAA, muchos problemas geométricos se resuelven sin necesidad de largos cálculos decimales si identificas las proporciones estructurales entre figuras.

1) Proporción Cilindro vs. Cono con igual base y altura:
El volumen de un cilindro circular recto es $V_{\\text{cil}} = \\pi r^2 h$, mientras que el volumen de un cono circular recto es $V_{\\text{cono}} = \\frac{1}{3}\\pi r^2 h$.
$$\\frac{V_{\\text{cilindro}}}{V_{\\text{cono}}} = 3$$
Por lo tanto, si un líquido llena un cilindro de altura $h = 10\\text{ cm}$ y se traslada a un cono del mismo radio, el cono necesitará el triple de altura ($H = 30\\text{ cm}$) para alojar el mismo volumen.

2) Triángulos Rectángulos Especiales:
• Triángulo $30^\\circ\\text{-}60^\\circ\\text{-}90^\\circ$: Si el cateto menor (opuesto a $30^\\circ$) mide $x$, el cateto adyacente (opuesto a $60^\\circ$) mide $x\\sqrt{3}$ y la hipotenusa mide exactamente $2x$.
• Triángulo $45^\\circ\\text{-}45^\\circ\\text{-}90^\\circ$: Los dos catetos son iguales ($s$) y la diagonal o hipotenusa mide $s\\sqrt{2}$. Si un cuadrado está inscrito en un círculo de radio $r$, su diagonal es igual al diámetro $d = 2r = s\\sqrt{2}$.`,
    7,
    'tch-1',
    'Dr. Roberto Méndez',
    '2026-10-20T10:00:00Z',
  ],
  [
    'mat-2',
    'Álgebra Estratégica: Diferencia de Cuadrados y Forma Canónica Cuadrática',
    'math',
    'Álgebra y Funciones',
    'Aprende a reconocer atajos algebraicos en sistemas de ecuaciones y a leer el vértice máximo o mínimo de una parábola por inspección.',
    `El tiempo en la PAA es un recurso crítico. Antes de despejar variables individuales en un sistema, observa qué expresión te pide realmente la pregunta.

1) Factorización por Diferencia de Cuadrados:
Siempre que veas la expresión $x^2 - y^2$, escríbela mentalmente como:
$$x^2 - y^2 = (x + y)(x - y)$$
Si el problema te entrega directamente $x + y = 14$ y $x - y = 6$, no necesitas hallar $x$ ni $y$ por separado: basta multiplicar $(14)(6) = 84$.

2) Forma Canónica (Vértice) de una Función Cuadrática:
Una parábola expresada en la forma:
$$f(t) = a(t - h)^2 + k$$
tiene su vértice exactamente en el punto $(h, k)$.
• Si $a < 0$, la parábola abre hacia abajo y alcanza su valor máximo $k$ cuando $t = h$.
• Por ejemplo, en $h(t) = -5(t - 4)^2 + 120$, la altura máxima es $120\\text{ m}$ y ocurre en $t = 4\\text{ s}$.`,
    6,
    'tch-1',
    'Dr. Roberto Méndez',
    '2026-10-22T15:30:00Z',
  ],
  [
    'mat-3',
    'Lectura Crítica por Líneas Citadas: Vocabulario en Contexto e Inferencia',
    'reading',
    'Comprensión de Lectura',
    'Estrategia de lectura en ventana (±3 líneas alrededor de la cita) para responder preguntas de vocabulario contextual y función estructural.',
    `En la vista dividida de Lectura de la PAA, los pasajes tienen sus líneas numeradas de 5 en 5 en el margen izquierdo. Aprovecha esta numeración aplicando la técnica de ventana contextual:

1) Vocabulario en Contexto:
Cuando una pregunta cita las líneas 10–11 (por ejemplo, «frugalidad creativa»), nunca elijas la definición literal de diccionario aislada. Lee desde dos líneas antes hasta dos líneas después: si el texto habla de diseñar satélites modulares de $10\\text{ cm}$ y $1\\text{ kg}$ que redujeron costos en un orden de magnitud, «frugalidad creativa» significa maximizar la innovación con recursos físicos y financieros mínimos.

2) Función de un Párrafo en la Estructura Global:
Observa siempre el conector inicial del párrafo citado. Expresiones adversativas como «No obstante,», «Sin embargo,» o «Por el contrario,» indican un giro argumentativo o la introducción de una advertencia/límite técnico frente a la tesis previa.`,
    5,
    'tch-2',
    'Mtra. Elena Valladares',
    '2026-10-21T11:20:00Z',
  ],
  [
    'mat-4',
    'Redacción Indirecta PAA: Economía Verbal, Queísmo y Conectores Lógicos',
    'reading',
    'Redacción y Estilo',
    'Cómo identificar redundancias, giros perifrásticos («Debido a esto, es que...») y elegir el conector lógico preciso.',
    `La sección de Redacción Indirecta de la PAA evalúa tres pilares: concisión (economía verbal), precisión normativa y cohesión lógica entre oraciones.

1) Eliminación de Perífrasis Redundantes:
En español académico se deben evitar construcciones pesadas como «Debido a esto, es que...», «Es por esta razón que...» o «A causa de esto es por lo que...». Sustitúyelas por conectores causales limpios y directos como «Por ello,», «Por consiguiente,» o «En consecuencia,».

2) Uso del Punto y Coma con Conectores Adversativos:
Cuando dos proposiciones independientes contrastan capacidades complementarias —por ejemplo, la velocidad de cálculo de una computadora frente al juicio ético humano—, el uso de punto y coma seguido de «; en cambio,» o «; sin embargo,» establece un contraste equilibrado sin romper la unidad temática del párrafo.`,
    6,
    'tch-2',
    'Mtra. Elena Valladares',
    '2026-10-23T09:45:00Z',
  ],
];

export async function seedInitialMaterialsOnly(): Promise<void> {
  await ensureDbReady();
  const statements: SqlStatement[] = [];

  for (const t of INITIAL_FACULTY_TEACHERS) {
    statements.push({
      sql: `INSERT OR IGNORE INTO users (id, name, email, password, role, cohort, microsoft_oid, auth_provider, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: t,
    });
  }

  for (const m of INITIAL_STUDY_MATERIALS) {
    statements.push({
      sql: `INSERT OR IGNORE INTO study_materials (
              id, title, section, category, summary, content,
              reading_time_minutes, author_id, author_name, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: m,
    });
  }

  await dbBatch(statements);
}

async function seedDatabaseIfEmpty(): Promise<void> {
  const countRow = await dbGet<{ total: number }>('SELECT COUNT(*) as total FROM users');
  if (countRow && Number(countRow.total) > 0) return;

  const isCleanLocalSeed =
    (process.env.VITE_ENABLE_DEMO_ACCOUNTS || 'true').trim().toLowerCase() === 'false';

  const demoStudents: SqlArg[][] = isCleanLocalSeed
    ? []
    : [
        [
          'stu-1',
          'Sofía Martínez',
          'sofia.martinez@keyinstitute.edu.sv',
          '',
          'student',
          'Ingeniería en Ciencias de la Computación · Admisión 2027',
          'ms-oid-sofia-001',
          'microsoft',
          '2026-10-15T08:30:00Z',
        ],
        [
          'stu-2',
          'Diego Alejandro Rivas',
          'diego.rivas@keyinstitute.edu.sv',
          '',
          'student',
          'Ingeniería Mecatrónica y Robótica · Admisión 2027',
          'ms-oid-diego-002',
          'microsoft',
          '2026-10-16T09:15:00Z',
        ],
        [
          'stu-3',
          'Valeria Cáceres',
          'valeria.caceres@keyinstitute.edu.sv',
          '',
          'student',
          'Ingeniería Aeroespacial y Ciencias Aplicadas · Admisión 2027',
          'ms-oid-valeria-003',
          'microsoft',
          '2026-10-18T14:00:00Z',
        ],
      ];

  const users = [...demoStudents, ...INITIAL_FACULTY_TEACHERS];
  const statements: SqlStatement[] = [];

  for (const u of users) {
    statements.push({
      sql: `INSERT OR IGNORE INTO users (id, name, email, password, role, cohort, microsoft_oid, auth_provider, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: u,
    });
  }

  for (const m of INITIAL_STUDY_MATERIALS) {
    statements.push({
      sql: `INSERT OR IGNORE INTO study_materials (
              id, title, section, category, summary, content,
              reading_time_minutes, author_id, author_name, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: m,
    });
  }

  if (!isCleanLocalSeed) {
    const sampleAttempts: SqlArg[][] = [
      [
        'att-1',
        'stu-1',
        'simulacro',
        'Simulacro Oficial PAA (Test Completo)',
        5,
        5,
        4,
        5,
        9,
        10,
        90,
        1480,
        740,
        JSON.stringify({
          'read-1': 'B',
          'read-2': 'C',
          'read-3': 'B',
          'read-4': 'A',
          'read-5': 'B',
          'math-1': 'C',
          'math-2': 'A',
          'math-3': 'C',
          'math-4': 'A',
          'math-5': 'A',
        }),
        '2026-10-26T16:20:00Z',
      ],
      [
        'att-2',
        'stu-1',
        'sprint_math',
        'Sprint de Matemáticas (Test Corto)',
        0,
        0,
        5,
        5,
        5,
        5,
        100,
        800,
        245,
        JSON.stringify({
          'math-1': 'C',
          'math-2': 'A',
          'math-3': 'C',
          'math-4': 'A',
          'math-5': 'B',
        }),
        '2026-10-27T18:10:00Z',
      ],
      [
        'att-3',
        'stu-2',
        'simulacro',
        'Simulacro Oficial PAA (Test Completo)',
        3,
        5,
        4,
        5,
        7,
        10,
        70,
        1240,
        890,
        JSON.stringify({
          'read-1': 'B',
          'read-2': 'A',
          'read-3': 'B',
          'read-4': 'B',
          'read-5': 'B',
          'math-1': 'C',
          'math-2': 'A',
          'math-3': 'C',
          'math-4': 'B',
          'math-5': 'B',
        }),
        '2026-10-27T11:40:00Z',
      ],
      [
        'att-4',
        'stu-2',
        'sprint_reading',
        'Sprint de Lectura y Redacción (Test Corto)',
        4,
        5,
        0,
        0,
        4,
        5,
        80,
        680,
        210,
        JSON.stringify({
          'read-1': 'B',
          'read-2': 'C',
          'read-3': 'B',
          'read-4': 'A',
          'read-5': 'A',
        }),
        '2026-10-28T09:15:00Z',
      ],
      [
        'att-5',
        'stu-3',
        'simulacro',
        'Simulacro Oficial PAA (Test Completo)',
        4,
        5,
        5,
        5,
        9,
        10,
        90,
        1480,
        685,
        JSON.stringify({
          'read-1': 'B',
          'read-2': 'C',
          'read-3': 'A',
          'read-4': 'A',
          'read-5': 'B',
          'math-1': 'C',
          'math-2': 'A',
          'math-3': 'C',
          'math-4': 'A',
          'math-5': 'B',
        }),
        '2026-10-28T15:05:00Z',
      ],
    ];

    for (const att of sampleAttempts) {
      statements.push({
        sql: `INSERT OR IGNORE INTO test_attempts (
                id, user_id, mode, mode_title,
                reading_correct, reading_total, math_correct, math_total,
                total_correct, total_questions, percentage, scaled_score,
                duration_seconds, answers_json, completed_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: att,
      });
    }
  }

  await dbBatch(statements);
}

async function ensureScaleSampleData(): Promise<void> {
  const stuCountRow = await dbGet<{ total: number }>(
    "SELECT COUNT(*) as total FROM users WHERE role = 'student'"
  );
  if (stuCountRow && Number(stuCountRow.total) >= 10) return;

  const statements: SqlStatement[] = [
    {
      sql: "UPDATE users SET cohort = ? WHERE id = 'stu-1'",
      args: ['Ingeniería en Ciencias de la Computación · Admisión 2027'],
    },
    {
      sql: "UPDATE users SET cohort = ? WHERE id = 'stu-2'",
      args: ['Ingeniería Mecatrónica y Robótica · Admisión 2027'],
    },
    {
      sql: "UPDATE users SET cohort = ? WHERE id = 'stu-3'",
      args: ['Ingeniería Aeroespacial y Ciencias Aplicadas · Admisión 2027'],
    },
  ];

  const extraStudents: SqlArg[][] = [
    [
      'stu-4',
      'Mateo Hernández Lemus',
      'mateo.hernandez@keyinstitute.edu.sv',
      'Ingeniería en Ciencias de la Computación · Admisión 2027',
      'ms-oid-mateo-004',
      '2026-10-19T10:00:00Z',
    ],
    [
      'stu-5',
      'Camila Beatriz Solís',
      'camila.solis@keyinstitute.edu.sv',
      'Ingeniería Industrial y de Sistemas · Admisión 2027',
      'ms-oid-camila-005',
      '2026-10-19T11:30:00Z',
    ],
    [
      'stu-6',
      'Andrés Emiliano Pineda',
      'andres.pineda@keyinstitute.edu.sv',
      'Ingeniería Mecatrónica y Robótica · Admisión 2027',
      'ms-oid-andres-006',
      '2026-10-20T09:00:00Z',
    ],
    [
      'stu-7',
      'Lucía Fernanda Zelaya',
      'lucia.zelaya@keyinstitute.edu.sv',
      'Ingeniería en Energía y Sostenibilidad · Admisión 2027',
      'ms-oid-lucia-007',
      '2026-10-20T14:20:00Z',
    ],
    [
      'stu-8',
      'Gabriel Ernesto Ávila',
      'gabriel.avila@keyinstitute.edu.sv',
      'Ingeniería Aeroespacial y Ciencias Aplicadas · Admisión 2027',
      'ms-oid-gabriel-008',
      '2026-10-21T08:45:00Z',
    ],
    [
      'stu-9',
      'Mariana Isabel Orellana',
      'mariana.orellana@keyinstitute.edu.sv',
      'Ingeniería en Ciencias de la Computación · Admisión 2027',
      'ms-oid-mariana-009',
      '2026-10-21T16:10:00Z',
    ],
    [
      'stu-10',
      'Sebastián Rodrigo Portillo',
      'sebastian.portillo@keyinstitute.edu.sv',
      'Ingeniería Industrial y de Sistemas · Admisión 2027',
      'ms-oid-sebastian-010',
      '2026-10-22T10:05:00Z',
    ],
    [
      'stu-11',
      'Daniela Alejandra Mena',
      'daniela.mena@keyinstitute.edu.sv',
      'Ingeniería en Energía y Sostenibilidad · Admisión 2027',
      'ms-oid-daniela-011',
      '2026-10-22T13:40:00Z',
    ],
    [
      'stu-12',
      'Javier Alejandro Meléndez',
      'javier.melendez@keyinstitute.edu.sv',
      'Ingeniería Mecatrónica y Robótica · Admisión 2027',
      'ms-oid-javier-012',
      '2026-10-23T09:15:00Z',
    ],
  ];

  for (const s of extraStudents) {
    statements.push({
      sql: `INSERT OR IGNORE INTO users (id, name, email, password, role, cohort, microsoft_oid, auth_provider, created_at)
            VALUES (?, ?, ?, '', 'student', ?, ?, 'microsoft', ?)`,
      args: s,
    });
  }

  await dbBatch(statements);
}

export async function getUserById(userId: string): Promise<DbUserRow | undefined> {
  await ensureDbReady();
  return dbGet<DbUserRow>(
    `SELECT
       id,
       name,
       email,
       role,
       cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE id = ?`,
    [userId]
  );
}

export async function getAllUsers(): Promise<DbUserRow[]> {
  await ensureDbReady();
  return dbAll<DbUserRow>(
    `SELECT
       id,
       name,
       email,
       role,
       cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     ORDER BY role ASC, name ASC`
  );
}

export async function updateUserCohort(
  userId: string,
  cohort: string,
  options?: { allowOverride?: boolean; updatedByRole?: string; name?: string }
): Promise<DbUserRow | undefined> {
  await ensureDbReady();
  const existingUser = await dbGet<{
    id: string;
    role: 'student' | 'teacher';
    cohort: string;
    name: string;
  }>(`SELECT id, role, cohort, name FROM users WHERE id = ?`, [userId]);

  if (!existingUser) {
    throw createDbHttpError('Usuario no encontrado.', 404);
  }

  const isTeacher = options?.allowOverride || options?.updatedByRole === 'teacher';

  // Regla de inmutabilidad: Si un estudiante ya definió su ciclo de admisión, no puede alterarlo sin autorización docente
  if (
    !isTeacher &&
    existingUser.role === 'student' &&
    existingUser.cohort &&
    existingUser.cohort.trim() !== ''
  ) {
    throw createDbHttpError(
      'El ciclo de admisión ya ha sido definido y no puede ser modificado por el estudiante.',
      403,
      'COHORT_ALREADY_SET'
    );
  }

  const newCohort = typeof cohort === 'string' ? cohort.trim() : existingUser.cohort;
  const newName =
    isTeacher && typeof options?.name === 'string' && options.name.trim() !== ''
      ? options.name.trim()
      : existingUser.name;

  await dbRun(`UPDATE users SET cohort = ?, name = ? WHERE id = ?`, [newCohort, newName, userId]);
  return dbGet<DbUserRow>(
    `SELECT
       id,
       name,
       email,
       role,
       cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE id = ?`,
    [userId]
  );
}

interface JwtClaims {
  exp?: number;
  preferred_username?: string;
  email?: string;
  upn?: string;
  name?: string;
  oid?: string;
  sub?: string;
}

/**
 * Decodes JWT payload (for Microsoft Entra ID / Google idToken verification)
 */
function decodeJwtPayload(token: string): JwtClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const json = Buffer.from(parts[1], 'base64url').toString('utf-8');
    return JSON.parse(json) as JwtClaims;
  } catch {
    return null;
  }
}

/**
 * Checks whether an email belongs to the allowed institutional domains
 */
function isEmailDomainAllowed(email: string): { allowed: boolean; allowedList: string[] } {
  const rawRule = (process.env.ALLOWED_EMAIL_DOMAINS || '*').trim();
  if (!rawRule || rawRule === '*') {
    return { allowed: true, allowedList: ['*'] };
  }
  const allowedList = rawRule
    .split(',')
    .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);

  const emailDomain = email.split('@')[1]?.toLowerCase() || '';
  return {
    allowed: allowedList.includes(emailDomain),
    allowedList,
  };
}

/**
 * Checks whether a Teacher email belongs exclusively to Key Institute's institutional domains
 */
function isTeacherInstitutionalDomain(email: string): {
  allowed: boolean;
  allowedList: string[];
} {
  const rawRule = (
    process.env.TEACHER_EMAIL_DOMAINS || 'keyinstitute.edu.sv'
  ).trim();
  const allowedList = rawRule
    .split(',')
    .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);

  const emailDomain = email.split('@')[1]?.toLowerCase() || '';
  return {
    allowed: allowedList.includes(emailDomain),
    allowedList,
  };
}

interface MicrosoftGraphProfile {
  id?: string;
  displayName?: string;
  givenName?: string;
  mail?: string;
  userPrincipalName?: string;
}

/**
 * Verifies a real Microsoft OAuth2 accessToken directly against Microsoft Graph API
 */
async function verifyTokenWithMicrosoftGraph(accessToken: string) {
  const response = await fetch('https://graph.microsoft.com/v1.0/me', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw createDbHttpError(
      'Microsoft Graph rechazó el token de acceso. Autenticación no válida.',
      401
    );
  }

  const profile = (await response.json()) as MicrosoftGraphProfile;
  return {
    microsoftOid: profile.id || '',
    name: profile.displayName || profile.givenName || '',
    email: (profile.mail || profile.userPrincipalName || '').toLowerCase(),
  };
}

/**
 * Authenticates or auto-provisions a Microsoft Entra ID (Office 365) user
 */
export async function authenticateMicrosoftUser(payload: {
  name: string;
  email: string;
  microsoftOid?: string;
  idToken?: string;
  accessToken?: string;
  requestedRole?: 'student' | 'teacher';
  teacherPin?: string;
  cohort?: string;
}): Promise<DbUserRow | undefined> {
  await ensureDbReady();
  if (isProdAuthEnforced() && !payload.accessToken) {
    throw createDbHttpError(
      'Se requiere un token de acceso OAuth válido.',
      401,
      'TOKEN_REQUIRED'
    );
  }

  let verifiedEmail = (payload.email || '').trim().toLowerCase();
  let verifiedName = (payload.name || '').trim();
  let verifiedOid = payload.microsoftOid || '';

  if (payload.accessToken) {
    const graphProfile = await verifyTokenWithMicrosoftGraph(payload.accessToken);
    verifiedEmail = graphProfile.email || verifiedEmail;
    verifiedName = graphProfile.name || verifiedName;
    verifiedOid = graphProfile.microsoftOid || verifiedOid;
  } else if (payload.idToken) {
    const claims = decodeJwtPayload(payload.idToken);
    if (!claims) {
      throw createDbHttpError('El token devuelto por Microsoft Entra ID es inválido.', 401);
    }
    if (claims.exp && Date.now() >= claims.exp * 1000) {
      throw createDbHttpError('La sesión de Microsoft ha expirado. Vuelve a intentarlo.', 401);
    }
    verifiedEmail = (
      claims.preferred_username ||
      claims.email ||
      claims.upn ||
      verifiedEmail
    )
      .trim()
      .toLowerCase();
    verifiedName = (claims.name || verifiedName).trim();
    verifiedOid = claims.oid || claims.sub || verifiedOid;
  }

  if (!verifiedEmail || !verifiedEmail.includes('@')) {
    throw createDbHttpError('Microsoft no devolvió un correo institucional válido.', 400);
  }

  if (!verifiedName) {
    verifiedName = verifiedEmail.split('@')[0].replace(/[._]/g, ' ');
  }

  const domainCheck = isEmailDomainAllowed(verifiedEmail);
  if (!domainCheck.allowed) {
    throw createDbHttpError(
      `El correo ${verifiedEmail} no pertenece a los dominios institucionales autorizados (${domainCheck.allowedList
        .map((d) => `@${d}`)
        .join(', ')}).`,
      403
    );
  }

  const existingUser = await dbGet<DbUserRow>(
    `SELECT
       id, name, email, role, cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE LOWER(email) = ?`,
    [verifiedEmail]
  );

  // Automatic role detection:
  // Microsoft login with @keyinstitute.edu.sv -> teacher
  // Any other Microsoft account -> student
  const teacherDomainCheck = isTeacherInstitutionalDomain(verifiedEmail);
  const isTeacher = teacherDomainCheck.allowed;

  const requirePin =
    (process.env.ALWAYS_REQUIRE_TEACHER_PIN || 'false').trim().toLowerCase() === 'true';
  if (isTeacher && requirePin && !verifyTeacherPinConstantTime(payload.teacherPin)) {
    throw createDbHttpError('Código de cátedra docente inválido.', 403, 'INVALID_TEACHER_PIN');
  }

  if (isTeacher) {
    if (existingUser) {
      const updatedCohort =
        existingUser.role === 'teacher'
          ? existingUser.cohort
          : 'Cátedra Key Institute · Microsoft 365';

      await dbRun(
        `UPDATE users
         SET role = 'teacher',
             name = ?,
             cohort = ?,
             microsoft_oid = COALESCE(NULLIF(?, ''), microsoft_oid),
             auth_provider = CASE WHEN auth_provider = 'google' THEN 'hybrid' ELSE 'microsoft' END
         WHERE id = ?`,
        [verifiedName, updatedCohort, verifiedOid, existingUser.id]
      );
    } else {
      const id = `tch-${crypto.randomUUID().slice(0, 8)}`;
      const createdAt = new Date().toISOString();
      const cohort = 'Cátedra Key Institute · Microsoft 365';

      await dbRun(
        `INSERT INTO users (id, name, email, password, role, cohort, microsoft_oid, auth_provider, created_at)
         VALUES (?, ?, ?, '', 'teacher', ?, ?, 'microsoft', ?)`,
        [id, verifiedName, verifiedEmail, cohort, verifiedOid || `ms-${id}`, createdAt]
      );
    }
  } else {
    // Non-institutional Microsoft accounts are students
    if (existingUser) {
      const updatedCohort =
        existingUser.cohort || payload.cohort?.trim() || '';

      await dbRun(
        `UPDATE users
         SET role = 'student',
             name = ?,
             cohort = ?,
             microsoft_oid = COALESCE(NULLIF(?, ''), microsoft_oid),
             auth_provider = CASE WHEN auth_provider = 'google' THEN 'hybrid' ELSE 'microsoft' END
         WHERE id = ?`,
        [verifiedName, updatedCohort, verifiedOid, existingUser.id]
      );
    } else {
      const id = `stu-${crypto.randomUUID().slice(0, 8)}`;
      const createdAt = new Date().toISOString();
      const cohort = payload.cohort?.trim() || '';

      await dbRun(
        `INSERT INTO users (id, name, email, password, role, cohort, microsoft_oid, auth_provider, created_at)
         VALUES (?, ?, ?, '', 'student', ?, ?, 'microsoft', ?)`,
        [id, verifiedName, verifiedEmail, cohort, verifiedOid || `ms-${id}`, createdAt]
      );
    }
  }

  return dbGet<DbUserRow>(
    `SELECT
       id, name, email, role, cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE LOWER(email) = ?`,
    [verifiedEmail]
  );
}

interface GoogleUserInfoProfile {
  sub?: string;
  name?: string;
  given_name?: string;
  email?: string;
}

/**
 * Verifies a Google access_token against Google's OAuth2 v3 userinfo endpoint
 */
async function verifyGoogleAccessToken(accessToken: string) {
  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw createDbHttpError(
      'Google rechazó el token de acceso. Autenticación no válida.',
      401
    );
  }

  const profile = (await response.json()) as GoogleUserInfoProfile;
  return {
    googleId: profile.sub || '',
    name: profile.name || profile.given_name || '',
    email: (profile.email || '').toLowerCase(),
  };
}

/**
 * Authenticates or auto-provisions a Google Identity user
 */
export async function authenticateGoogleUser(payload: {
  name: string;
  email: string;
  googleId?: string;
  idToken?: string;
  accessToken?: string;
  requestedRole?: 'student' | 'teacher';
  teacherPin?: string;
  cohort?: string;
}): Promise<DbUserRow | undefined> {
  await ensureDbReady();
  const enforceProd = isProdAuthEnforced();
  if (enforceProd && !payload.accessToken) {
    throw createDbHttpError(
      'Se requiere un token de acceso OAuth válido.',
      401,
      'TOKEN_REQUIRED'
    );
  }

  let verifiedEmail = (payload.email || '').trim().toLowerCase();
  let verifiedName = (payload.name || '').trim();
  let verifiedGoogleId = payload.googleId || '';

  if (payload.accessToken) {
    try {
      const gProfile = await verifyGoogleAccessToken(payload.accessToken);
      verifiedEmail = gProfile.email || verifiedEmail;
      verifiedName = gProfile.name || verifiedName;
      verifiedGoogleId = gProfile.googleId || verifiedGoogleId;
    } catch (e: unknown) {
      if (enforceProd || !verifiedEmail) throw e;
    }
  } else if (payload.idToken) {
    const claims = decodeJwtPayload(payload.idToken);
    if (claims) {
      verifiedEmail = (claims.email || verifiedEmail).trim().toLowerCase();
      verifiedName = (claims.name || verifiedName).trim();
      verifiedGoogleId = claims.sub || verifiedGoogleId;
    }
  }

  if (!verifiedEmail || !verifiedEmail.includes('@')) {
    throw createDbHttpError('Google no devolvió un correo válido.', 400);
  }

  if (!verifiedName) {
    verifiedName = verifiedEmail.split('@')[0].replace(/[._]/g, ' ');
  }

  const domainCheck = isEmailDomainAllowed(verifiedEmail);
  if (!domainCheck.allowed) {
    throw createDbHttpError(
      `El correo ${verifiedEmail} no pertenece a los dominios autorizados (${domainCheck.allowedList
        .map((d) => `@${d}`)
        .join(', ')}).`,
      403
    );
  }

  const existingUser = await dbGet<DbUserRow>(
    `SELECT
       id, name, email, role, cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE LOWER(email) = ?`,
    [verifiedEmail]
  );

  // Google logins are always students
  if (existingUser) {
    const updatedCohort =
      existingUser.cohort || payload.cohort?.trim() || '';

    await dbRun(
      `UPDATE users
       SET role = 'student',
           name = ?,
           cohort = ?,
           google_id = COALESCE(NULLIF(?, ''), google_id),
           auth_provider = CASE WHEN auth_provider = 'microsoft' THEN 'hybrid' ELSE 'google' END
       WHERE id = ?`,
      [verifiedName, updatedCohort, verifiedGoogleId, existingUser.id]
    );
  } else {
    const id = `stu-${crypto.randomUUID().slice(0, 8)}`;
    const createdAt = new Date().toISOString();
    const cohort = payload.cohort?.trim() || '';

    await dbRun(
      `INSERT INTO users (id, name, email, password, role, cohort, google_id, auth_provider, created_at)
       VALUES (?, ?, ?, '', 'student', ?, ?, 'google', ?)`,
      [id, verifiedName, verifiedEmail, cohort, verifiedGoogleId || `goog-${id}`, createdAt]
    );
  }

  return dbGet<DbUserRow>(
    `SELECT
       id, name, email, role, cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE LOWER(email) = ?`,
    [verifiedEmail]
  );
}

export async function getAllStudyMaterials(): Promise<DbStudyMaterialRow[]> {
  await ensureDbReady();
  return dbAll<DbStudyMaterialRow>(
    `SELECT
       id,
       title,
       section,
       category,
       summary,
       content,
       reading_time_minutes as readingTimeMinutes,
       author_id as authorId,
       author_name as authorName,
       attachment_name as attachmentName,
       attachment_mime as attachmentMime,
       attachment_size as attachmentSize,
       attachment_url as attachmentUrl,
       youtube_url as youtubeUrl,
       created_at as createdAt
     FROM study_materials
     ORDER BY datetime(created_at) DESC`
  );
}

export async function getUploadedFileFromDb(filename: string): Promise<{
  mimeType: string;
  size: number;
  buffer: Buffer;
} | null> {
  await ensureDbReady();
  const row = await dbGet<{ mimeType?: string; size?: number; dataBase64?: string }>(
    `SELECT mime_type as mimeType, size, data_base64 as dataBase64
     FROM uploaded_files
     WHERE filename = ?`,
    [filename]
  );
  if (!row || !row.dataBase64) return null;
  const buffer = Buffer.from(row.dataBase64, 'base64');
  return {
    mimeType: row.mimeType || 'application/octet-stream',
    size: Number(row.size) || buffer.length,
    buffer,
  };
}

async function removeStoredAttachmentByUrl(attachmentUrl?: string | null): Promise<void> {
  if (!attachmentUrl || !attachmentUrl.startsWith('/api/uploads/')) return;
  const raw = attachmentUrl.replace('/api/uploads/', '').trim();
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  const filename = path.basename(decoded).trim();
  if (!filename || filename === '.' || filename === '..') return;

  await dbRun('DELETE FROM uploaded_files WHERE filename = ?', [filename]);
  try {
    const filePath = path.join(UPLOADS_DIR, filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore on read-only serverless disk
  }
}

async function saveBase64AttachmentIfPresent(payload: {
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  attachmentDataBase64?: string | null;
  attachmentUrl?: string | null;
}) {
  if (payload.attachmentDataBase64 && payload.attachmentName) {
    const safeName = payload.attachmentName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueFileName = `${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${safeName}`;

    const base64Clean = payload.attachmentDataBase64.includes('base64,')
      ? payload.attachmentDataBase64.split('base64,')[1]
      : payload.attachmentDataBase64;

    const buffer = Buffer.from(base64Clean, 'base64');
    const mimeType = payload.attachmentMime || 'application/octet-stream';
    const byteSize = payload.attachmentSize || buffer.length;

    // 1. Save to local disk cache if writable
    try {
      const filePath = path.join(UPLOADS_DIR, uniqueFileName);
      fs.writeFileSync(filePath, buffer);
    } catch {
      // Ignore on read-only serverless disk
    }

    // 2. Persist in SQLite / Turso Cloud table so Vercel Serverless serves it 24/7
    await dbRun(
      `INSERT OR REPLACE INTO uploaded_files (filename, mime_type, size, data_base64, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [uniqueFileName, mimeType, byteSize, base64Clean, new Date().toISOString()]
    );

    return {
      attachmentName: payload.attachmentName,
      attachmentMime: mimeType,
      attachmentSize: byteSize,
      attachmentUrl: `/api/uploads/${encodeURIComponent(uniqueFileName)}`,
    };
  }

  return {
    attachmentName: payload.attachmentName ?? null,
    attachmentMime: payload.attachmentMime ?? null,
    attachmentSize: payload.attachmentSize ?? null,
    attachmentUrl: payload.attachmentUrl ?? null,
  };
}

export async function createStudyMaterial(payload: {
  title: string;
  section: 'reading' | 'math';
  category: string;
  summary: string;
  content: string;
  readingTimeMinutes: number;
  authorId: string;
  authorName: string;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  attachmentDataBase64?: string | null;
  youtubeUrl?: string | null;
}): Promise<DbStudyMaterialRow | undefined> {
  await ensureDbReady();
  const id = `mat-${crypto.randomUUID().slice(0, 8)}`;
  const createdAt = new Date().toISOString();
  const att = await saveBase64AttachmentIfPresent(payload);
  const youtubeUrl = payload.youtubeUrl ? normalizarUrlYoutube(payload.youtubeUrl) : null;

  await dbRun(
    `INSERT INTO study_materials (
       id, title, section, category, summary, content,
       reading_time_minutes, author_id, author_name,
       attachment_name, attachment_mime, attachment_size, attachment_url, youtube_url,
       created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      payload.title.trim(),
      payload.section,
      payload.category.trim(),
      payload.summary.trim(),
      payload.content.trim(),
      Number(payload.readingTimeMinutes) || 5,
      payload.authorId,
      payload.authorName,
      att.attachmentName,
      att.attachmentMime,
      att.attachmentSize,
      att.attachmentUrl,
      youtubeUrl,
      createdAt,
    ]
  );

  const all = await getAllStudyMaterials();
  return all.find((m) => m.id === id);
}

export async function updateStudyMaterial(
  id: string,
  payload: {
    title: string;
    section: 'reading' | 'math';
    category: string;
    summary: string;
    content: string;
    readingTimeMinutes: number;
    attachmentName?: string | null;
    attachmentMime?: string | null;
    attachmentSize?: number | null;
    attachmentDataBase64?: string | null;
    attachmentUrl?: string | null;
    removeAttachment?: boolean;
    youtubeUrl?: string | null;
  }
): Promise<DbStudyMaterialRow | undefined> {
  await ensureDbReady();
  const allBefore = await getAllStudyMaterials();
  const existing = allBefore.find((m) => m.id === id);

  let att = {
    attachmentName: existing?.attachmentName ?? null,
    attachmentMime: existing?.attachmentMime ?? null,
    attachmentSize: existing?.attachmentSize ?? null,
    attachmentUrl: existing?.attachmentUrl ?? null,
  };

  if (payload.removeAttachment) {
    await removeStoredAttachmentByUrl(existing?.attachmentUrl);
    att = {
      attachmentName: null,
      attachmentMime: null,
      attachmentSize: null,
      attachmentUrl: null,
    };
  } else if (payload.attachmentDataBase64 && payload.attachmentName) {
    att = await saveBase64AttachmentIfPresent(payload);
    if (existing?.attachmentUrl && existing.attachmentUrl !== att.attachmentUrl) {
      await removeStoredAttachmentByUrl(existing.attachmentUrl);
    }
  }

  let youtubeUrl = existing?.youtubeUrl ?? null;
  if (payload.youtubeUrl !== undefined) {
    youtubeUrl = payload.youtubeUrl ? normalizarUrlYoutube(payload.youtubeUrl) : null;
  }

  await dbRun(
    `UPDATE study_materials
     SET title = ?,
         section = ?,
         category = ?,
         summary = ?,
         content = ?,
         reading_time_minutes = ?,
         attachment_name = ?,
         attachment_mime = ?,
         attachment_size = ?,
         attachment_url = ?,
         youtube_url = ?
     WHERE id = ?`,
    [
      payload.title.trim(),
      payload.section,
      payload.category.trim(),
      payload.summary.trim(),
      payload.content.trim(),
      Number(payload.readingTimeMinutes) || 5,
      att.attachmentName,
      att.attachmentMime,
      att.attachmentSize,
      att.attachmentUrl,
      youtubeUrl,
      id,
    ]
  );

  const allAfter = await getAllStudyMaterials();
  return allAfter.find((m) => m.id === id);
}

export async function deleteStudyMaterial(id: string): Promise<{ deletedId: string }> {
  await ensureDbReady();
  const existing = await dbGet<{ attachmentUrl?: string | null }>(
    'SELECT attachment_url as attachmentUrl FROM study_materials WHERE id = ?',
    [id]
  );
  await removeStoredAttachmentByUrl(existing?.attachmentUrl);
  await dbRun('DELETE FROM study_materials WHERE id = ?', [id]);
  return { deletedId: id };
}

const ATTEMPT_SELECT_SQL = `
  SELECT
    t.id,
    t.user_id as userId,
    u.name as userName,
    u.email as userEmail,
    u.cohort as userCohort,
    t.mode,
    t.mode_title as modeTitle,
    t.reading_correct as readingCorrect,
    t.reading_total as readingTotal,
    t.math_correct as mathCorrect,
    t.math_total as mathTotal,
    t.total_correct as totalCorrect,
    t.total_questions as totalQuestions,
    t.percentage,
    t.scaled_score as scaledScore,
    t.duration_seconds as durationSeconds,
    t.answers_json as answersJson,
    t.completed_at as completedAt
  FROM test_attempts t
  JOIN users u ON u.id = t.user_id
`;

function mapAttemptRow(row: DbAttemptQueryRow): DbTestAttemptRecord {
  const { answersJson, ...rest } = row;
  let answers: Record<string, string> = {};
  try {
    answers = JSON.parse(answersJson || '{}') as Record<string, string>;
  } catch {
    answers = {};
  }
  return {
    ...rest,
    answers,
  };
}

export async function getAllTestAttempts(userId?: string): Promise<DbTestAttemptRecord[]> {
  await ensureDbReady();
  const rows = userId
    ? await dbAll<DbAttemptQueryRow>(
        `${ATTEMPT_SELECT_SQL} WHERE t.user_id = ? ORDER BY datetime(t.completed_at) DESC`,
        [userId]
      )
    : await dbAll<DbAttemptQueryRow>(`${ATTEMPT_SELECT_SQL} ORDER BY datetime(t.completed_at) DESC`);

  return rows.map(mapAttemptRow);
}

export async function getTestAttemptById(attemptId: string): Promise<DbTestAttemptRecord | null> {
  await ensureDbReady();
  const row = await dbGet<DbAttemptQueryRow>(
    `${ATTEMPT_SELECT_SQL} WHERE t.id = ? LIMIT 1`,
    [attemptId]
  );
  return row ? mapAttemptRow(row) : null;
}

interface ServerQuestionDef {
  id: string;
  parte: 'lectura' | 'redaccion' | 'matematicas';
  tipo: 'opcion' | 'abierta';
  clave: string;
  aceptadas?: string[];
}

const serverQuestionsMap = (
  simulacroRaw as unknown as { preguntas: Record<string, ServerQuestionDef> }
).preguntas;

function normalizeOpenAnswer(text: string): string {
  return text.trim().replace(/\s+/g, '').replace(',', '.');
}

function parseOpenNumericValue(text: string): number | null {
  const t = normalizeOpenAnswer(text);
  if (!t || t.length > 4 || t.startsWith('/') || t.startsWith('-')) return null;
  if (!/^[0-9./]+$/.test(t)) return null;
  const fraction = t.match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    return denominator === 0 ? null : Number(fraction[1]) / denominator;
  }
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}

function isServerAnswerCorrect(q: ServerQuestionDef, answer: string | undefined): boolean {
  if (!answer) return false;
  if (q.tipo === 'opcion') return answer === q.clave;
  const accepted = q.aceptadas?.length ? q.aceptadas : [q.clave];
  const r = normalizeOpenAnswer(answer);
  if (accepted.some((a) => normalizeOpenAnswer(a) === r)) return true;
  const v = parseOpenNumericValue(answer);
  return (
    v !== null &&
    accepted.some((a) => {
      const va = parseOpenNumericValue(a);
      return va !== null && Math.abs(va - v) < 0.001;
    })
  );
}

function scaleAreaScore(correct: number, total: number): number {
  if (total <= 0) return 200;
  return Math.round(200 + (correct / total) * 600);
}

function gradeAttemptAuthoritatively(payload: {
  mode: 'simulacro' | 'sprint_reading' | 'sprint_math';
  modeTitle: string;
  readingCorrect: number;
  readingTotal: number;
  mathCorrect: number;
  mathTotal: number;
  totalCorrect: number;
  totalQuestions: number;
  percentage: number;
  scaledScore: number;
  answers: Record<string, string>;
}) {
  const answers = payload.answers ?? {};
  let questionIds: string[] | null = null;

  if (payload.mode === 'simulacro') {
    questionIds = Object.keys(serverQuestionsMap);
  } else {
    const codeMatch = payload.modeTitle.match(/^Sprint ([A-Z]-\d{2}):/);
    const sprint = codeMatch
      ? SPRINTS_CATALOG.find((s) => s.code === codeMatch[1])
      : undefined;
    if (sprint) {
      questionIds = sprint.questionIds;
    }
  }

  if (!questionIds) {
    return {
      readingCorrect: payload.readingCorrect,
      readingTotal: payload.readingTotal,
      mathCorrect: payload.mathCorrect,
      mathTotal: payload.mathTotal,
      totalCorrect: payload.totalCorrect,
      totalQuestions: payload.totalQuestions,
      percentage: payload.percentage,
      scaledScore: payload.scaledScore,
    };
  }

  const questions = questionIds
    .map((id) => serverQuestionsMap[id])
    .filter((q): q is ServerQuestionDef => Boolean(q));
  const lectura = questions.filter((q) => q.parte !== 'matematicas');
  const mate = questions.filter((q) => q.parte === 'matematicas');

  const readingCorrect = lectura.filter((q) => isServerAnswerCorrect(q, answers[q.id])).length;
  const mathCorrect = mate.filter((q) => isServerAnswerCorrect(q, answers[q.id])).length;
  const readingTotal = lectura.length;
  const mathTotal = mate.length;
  const totalCorrect = readingCorrect + mathCorrect;
  const totalQuestions = questions.length;
  const percentage = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
  const lecturaEscala = readingTotal ? scaleAreaScore(readingCorrect, readingTotal) : 0;
  const mateEscala = mathTotal ? scaleAreaScore(mathCorrect, mathTotal) : 0;
  const scaledScore =
    payload.mode === 'simulacro' ? lecturaEscala + mateEscala : lecturaEscala || mateEscala;

  return {
    readingCorrect,
    readingTotal,
    mathCorrect,
    mathTotal,
    totalCorrect,
    totalQuestions,
    percentage,
    scaledScore,
  };
}

export async function createTestAttempt(payload: {
  userId: string;
  mode: 'simulacro' | 'sprint_reading' | 'sprint_math';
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
  answers: Record<string, string>;
}): Promise<DbTestAttemptRecord | undefined> {
  await ensureDbReady();
  const id = `att-${crypto.randomUUID().slice(0, 8)}`;
  const completedAt = new Date().toISOString();
  const graded = gradeAttemptAuthoritatively(payload);

  await dbRun(
    `INSERT INTO test_attempts (
       id, user_id, mode, mode_title,
       reading_correct, reading_total, math_correct, math_total,
       total_correct, total_questions, percentage, scaled_score,
       duration_seconds, answers_json, completed_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      payload.userId,
      payload.mode,
      payload.modeTitle,
      graded.readingCorrect,
      graded.readingTotal,
      graded.mathCorrect,
      graded.mathTotal,
      graded.totalCorrect,
      graded.totalQuestions,
      graded.percentage,
      graded.scaledScore,
      payload.durationSeconds,
      JSON.stringify(payload.answers ?? {}),
      completedAt,
    ]
  );

  const all = await getAllTestAttempts(payload.userId);
  return all.find((item) => item.id === id);
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  retryAfterSeconds: number;
}

export async function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  await ensureDbReady();
  const now = Date.now();
  const nextReset = now + windowMs;

  const row = await dbGet<{ count: number; resetAt: number }>(
    `INSERT INTO rate_limits (key, count, reset_at)
     VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
       reset_at = CASE WHEN rate_limits.reset_at <= ? THEN ? ELSE rate_limits.reset_at END
     RETURNING count, reset_at as resetAt`,
    [key, nextReset, now, now, nextReset]
  );

  const count = Number(row?.count ?? 1);
  const resetAt = Number(row?.resetAt ?? nextReset);
  const allowed = count <= limit;
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));

  if (Math.random() < 0.05) {
    void dbRun(`DELETE FROM rate_limits WHERE reset_at <= ?`, [now]).catch(() => {});
  }

  return { allowed, count, retryAfterSeconds };
}

/** Borra a un estudiante y sus intentos. Devuelve false si no existe o no es estudiante. */
export async function deleteStudentAccount(userId: string): Promise<boolean> {
  await ensureDbReady();
  const user = await getUserById(userId);
  if (!user || user.role !== 'student') return false;
  await dbBatch([
    { sql: `DELETE FROM test_attempts WHERE user_id = ?`, args: [userId] },
    { sql: `DELETE FROM users WHERE id = ? AND role = 'student'`, args: [userId] },
  ]);
  return true;
}

/** Todo lo que K-Test guarda de un usuario, para que se lo pueda llevar. */
export async function exportUserData(userId: string) {
  await ensureDbReady();
  const usuario = await getUserById(userId);
  if (!usuario) return null;
  const aceptacion = await dbGet<{ fecha: string | null; edad: string | null }>(
    `SELECT terms_accepted_at as fecha, terms_age as edad FROM users WHERE id = ?`,
    [userId]
  );
  return {
    generado: new Date().toISOString(),
    usuario,
    terminos: {
      version: usuario.termsVersion ?? null,
      aceptadosEl: aceptacion?.fecha ?? null,
      edadDeclarada: aceptacion?.edad ?? null,
    },
    intentos: await getAllTestAttempts(userId),
  };
}

/** Días que se guarda una cuenta que entró pero nunca aceptó los términos. */
const DIAS_SIN_ACEPTAR = 7;

/**
 * Borra las cuentas de estudiantes (y sus intentos) creadas hace más de 4 meses, y las que
 * entraron hace más de 7 días sin aceptar nunca los términos (ADR general/0013).
 */
export async function purgeExpiredStudents(ahora: Date = new Date()): Promise<number> {
  await ensureDbReady();
  const limite = new Date(ahora);
  limite.setUTCMonth(limite.getUTCMonth() - MESES_DE_CONSERVACION);
  const sinAceptar = new Date(ahora.getTime() - DIAS_SIN_ACEPTAR * 86_400_000);
  const vencidos = await dbAll<{ id: string }>(
    `SELECT id FROM users WHERE role = 'student' AND (
       datetime(created_at) < datetime(?)
       OR (terms_version IS NULL AND datetime(created_at) < datetime(?) AND datetime(created_at) >= datetime(?))
     )`,
    [limite.toISOString(), sinAceptar.toISOString(), INICIO_DEL_CONSENTIMIENTO]
  );
  if (vencidos.length === 0) return 0;
  const CHUNK_SIZE = 100;
  for (let i = 0; i < vencidos.length; i += CHUNK_SIZE) {
    const ids = vencidos.slice(i, i + CHUNK_SIZE).map((v) => v.id);
    const placeholders = ids.map(() => '?').join(',');
    await dbBatch([
      { sql: `DELETE FROM test_attempts WHERE user_id IN (${placeholders})`, args: ids },
      { sql: `DELETE FROM users WHERE id IN (${placeholders}) AND role = 'student'`, args: ids },
    ]);
  }
  return vencidos.length;
}

