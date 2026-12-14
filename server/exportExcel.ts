import type { DbTestAttemptRecord, DbUserRow } from './database.ts';
import {
  contestadas,
  escalaArea,
  nivelDe,
  nombreNivelDeIntento,
  puntajeDeIntento,
} from '../src/estado/puntaje.ts';
import { buildXlsxBuffer, type ExcelCellValue } from './xlsx.ts';

export interface StudentExportFilters {
  q?: string;
  ciclo?: string;
  nivel?: string;
}

export interface AttemptExportFilters {
  q?: string;
  prueba?: string;
  nivel?: string;
}

const SV_DATE_PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/El_Salvador',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function extractDateParts(date: Date): Record<string, string> {
  const parts: Record<string, string> = {};
  for (const part of SV_DATE_PARTS.formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  return parts;
}

function formatDateYmd(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const p = extractDateParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

function formatDateTimeYmdHm(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const p = extractDateParts(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

/**
 * Returns today's date (`YYYY-MM-DD`) in `America/El_Salvador` for export filenames.
 */
export function exportDateStamp(now = new Date()): string {
  const p = extractDateParts(now);
  return `${p.year}-${p.month}-${p.day}`;
}

function matchesLevelFilter(score: number | null, nivel: string): boolean {
  if (!nivel || nivel === 'all') return true;
  if (score === null) return nivel === 'sin';
  return nivelDe(score).id === nivel;
}

/**
 * Filters students and builds a native `.xlsx` workbook matching `PaginaEstudiantesDocente`.
 */
export function buildStudentsWorkbook(
  users: DbUserRow[],
  attempts: DbTestAttemptRecord[],
  filters: StudentExportFilters = {}
): Buffer {
  const texto = (filters.q ?? '').trim().toLowerCase();
  const ciclo = (filters.ciclo ?? 'all').trim() || 'all';
  const nivel = (filters.nivel ?? 'all').trim() || 'all';

  const attemptsByUser = new Map<string, DbTestAttemptRecord[]>();
  for (const attempt of attempts) {
    const list = attemptsByUser.get(attempt.userId) ?? [];
    list.push(attempt);
    attemptsByUser.set(attempt.userId, list);
  }

  const summaries = users
    .filter((u) => u.role === 'student')
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map((student) => {
      const studentAttempts = (attemptsByUser.get(student.id) ?? []).sort((a, b) =>
        b.completedAt.localeCompare(a.completedAt)
      );
      const simulacros = studentAttempts.filter(
        (a) => a.mode === 'simulacro' && contestadas(a.answers) > 0
      );
      const latestSimulacro = simulacros[0];
      const puntaje = latestSimulacro ? latestSimulacro.scaledScore : null;
      const lectura =
        latestSimulacro && latestSimulacro.readingTotal
          ? escalaArea(latestSimulacro.readingCorrect, latestSimulacro.readingTotal)
          : null;
      const matematicas =
        latestSimulacro && latestSimulacro.mathTotal
          ? escalaArea(latestSimulacro.mathCorrect, latestSimulacro.mathTotal)
          : null;

      return {
        student,
        attemptsCount: studentAttempts.length,
        puntaje,
        lectura,
        matematicas,
        lastAttemptAt: studentAttempts[0]?.completedAt ?? null,
      };
    });

  const filtered = summaries.filter(({ student, puntaje }) => {
    if (
      texto &&
      !student.name.toLowerCase().includes(texto) &&
      !student.email.toLowerCase().includes(texto)
    ) {
      return false;
    }
    if (ciclo !== 'all') {
      const hasCohort = Boolean(student.cohort && student.cohort.trim() !== '');
      if (ciclo === 'sin-ciclo') {
        if (hasCohort) return false;
      } else if (student.cohort !== ciclo) {
        return false;
      }
    }
    return matchesLevelFilter(puntaje, nivel);
  });

  const rows: ExcelCellValue[][] = filtered.map(
    ({ student, attemptsCount, puntaje, lectura, matematicas, lastAttemptAt }) => [
      student.name,
      student.email,
      student.cohort && student.cohort.trim() !== '' ? student.cohort : 'Sin ciclo',
      'Sin definir',
      puntaje !== null ? puntaje : 'Sin simulacro',
      puntaje !== null ? nivelDe(puntaje).nombre : 'Sin simulacro',
      attemptsCount,
      lectura !== null ? lectura : 'Sin dato',
      matematicas !== null ? matematicas : 'Sin dato',
      lastAttemptAt ? formatDateYmd(lastAttemptAt) : 'Sin pruebas',
    ]
  );

  return buildXlsxBuffer({
    sheetName: 'Estudiantes',
    columns: [
      { header: 'Nombre', width: 28 },
      { header: 'Correo', width: 34 },
      { header: 'Ciclo', width: 18 },
      { header: 'Carrera', width: 16 },
      { header: 'Último puntaje', width: 16 },
      { header: 'Nivel', width: 16 },
      { header: 'Número de intentos', width: 20 },
      { header: 'Lectura y Redacción', width: 20 },
      { header: 'Matemáticas', width: 15 },
      { header: 'Última actividad', width: 18 },
    ],
    rows,
  });
}

/**
 * Filters attempts and builds a native `.xlsx` workbook matching `PaginaIntentosDocente`.
 */
export function buildAttemptsWorkbook(
  attempts: DbTestAttemptRecord[],
  filters: AttemptExportFilters = {}
): Buffer {
  const texto = (filters.q ?? '').trim().toLowerCase();
  const prueba = (filters.prueba ?? 'all').trim() || 'all';
  const nivel = (filters.nivel ?? 'all').trim() || 'all';

  const ordered = [...attempts].sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt)
  );

  const filtered = ordered.filter((a) => {
    if (
      texto &&
      !a.userName.toLowerCase().includes(texto) &&
      !a.userEmail.toLowerCase().includes(texto)
    ) {
      return false;
    }
    if (prueba.startsWith('code:')) {
      if (!a.modeTitle.startsWith(prueba.slice(5))) return false;
    } else if (prueba !== 'all' && a.mode !== prueba) {
      return false;
    }
    const levelScore =
      contestadas(a.answers) === 0 ? null : puntajeDeIntento(a).puntaje;
    return matchesLevelFilter(levelScore, nivel);
  });

  const rows: ExcelCellValue[][] = filtered.map((a) => {
    const answered = contestadas(a.answers);
    const tipo = a.mode === 'simulacro' ? 'Simulacro completo' : 'Sprint';
    const scoreCell: ExcelCellValue =
      a.mode !== 'simulacro'
        ? 'Solo en simulacro'
        : answered > 0
          ? a.scaledScore
          : 'Sin respuestas';

    return [
      a.userName,
      a.userEmail,
      a.userCohort && a.userCohort.trim() !== '' ? a.userCohort : 'Sin ciclo',
      a.modeTitle,
      tipo,
      formatDateTimeYmdHm(a.completedAt),
      `${a.totalCorrect}/${a.totalQuestions}`,
      scoreCell,
      nombreNivelDeIntento(a),
      Math.round((a.durationSeconds / 60) * 10) / 10,
    ];
  });

  return buildXlsxBuffer({
    sheetName: 'Intentos',
    columns: [
      { header: 'Estudiante', width: 28 },
      { header: 'Correo', width: 34 },
      { header: 'Ciclo', width: 18 },
      { header: 'Prueba', width: 34 },
      { header: 'Tipo', width: 20 },
      { header: 'Fecha', width: 18 },
      { header: 'Correctas', width: 14 },
      { header: 'Puntaje', width: 18 },
      { header: 'Nivel', width: 18 },
      { header: 'Duración (min)', width: 16 },
    ],
    rows,
  });
}
