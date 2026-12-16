import { describe, expect, it } from 'vitest';
import { desglosarPorTema } from './datos';
import type { TestAttemptRecord } from '../../types/exam';

describe('desglosarPorTema', () => {
  it('agrupa preguntas respondidas por el sprint al que pertenecen', () => {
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
          'matematicas-key2-1': 'C', // M-01 correcta
          'matematicas-key2-2': 'A', // M-01 incorrecta (clave es B)
          'matematicas-key2-46': '24', // M-01 abierta correcta
          'lectura-key2-1': 'B', // L-01 correcta
          'redaccion-key2-1': 'B', // R-01 incorrecta (clave es A)
        },
        completedAt: '2026-11-18T10:00:00Z',
      },
    ];

    const desglose = desglosarPorTema(intentos);
    const m1 = desglose.find((d) => d.clave === 'sprint-m1');
    const l1 = desglose.find((d) => d.clave === 'sprint-l1');
    const r1 = desglose.find((d) => d.clave === 'sprint-r1');

    expect(m1).toMatchObject({
      tema: 'Aritmética',
      area: 'Matemáticas',
      respondidas: 3,
      correctas: 2,
      porcentaje: 67,
    });
    expect(l1).toMatchObject({ tema: 'Lectura 1 · Los inválidos', area: 'Lectura', respondidas: 1, correctas: 1 });
    expect(r1).toMatchObject({ tema: 'Segmento I · La barraca', area: 'Redacción', respondidas: 1, correctas: 0 });
  });
});
