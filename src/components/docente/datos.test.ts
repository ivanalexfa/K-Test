import { describe, expect, it } from 'vitest';
import { desglosarPorTema } from './datos';
import type { TestAttemptRecord } from '../../types/exam';

describe('desglosarPorTema', () => {
  it('agrupa preguntas respondidas por bloque temático de SPRINTS_CATALOG y lectura literaria', () => {
    const intentos: TestAttemptRecord[] = [
      {
        id: 'att-test-1',
        userId: 'stu-1',
        userName: 'Sofía Martínez',
        userEmail: 'sofia@keyinstitute.edu.sv',
        userCohort: '2027',
        mode: 'simulacro',
        modeTitle: 'Simulacro PAA',
        readingCorrect: 1,
        readingTotal: 70,
        mathCorrect: 2,
        mathTotal: 55,
        totalCorrect: 3,
        totalQuestions: 125,
        percentage: 2,
        scaledScore: 430,
        durationSeconds: 300,
        answers: {
          'matematicas-1': 'D', // M-01 correcta
          'matematicas-2': 'A', // M-01 incorrecta (clave es B)
          'matematicas-46': '6', // M-01 abierta correcta
          'lectura-1': 'A', // Lectura: narrativa y ensayo
          'redaccion-1': 'B', // R-01
        },
        completedAt: '2026-11-18T10:00:00Z',
      },
    ];

    const desglose = desglosarPorTema(intentos);
    const m1 = desglose.find((d) => d.clave === 'sprint-m1');
    const literaria = desglose.find((d) => d.clave === 'lectura-literaria');
    const r1 = desglose.find((d) => d.clave === 'sprint-r1');

    expect(m1).toMatchObject({
      tema: 'Números y operaciones',
      area: 'Matemáticas',
      respondidas: 3,
      correctas: 2,
      porcentaje: 67,
    });
    expect(literaria).toBeDefined();
    expect(r1).toBeDefined();
  });
});
