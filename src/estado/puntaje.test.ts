import { describe, expect, it } from 'vitest';
import { NIVEL_NINGUNO, contestadas, nombreNivelDeIntento, ultimoSimulacro } from './puntaje';
import type { TestAttemptRecord } from '../types/exam';

function crearIntento(overrides: Partial<TestAttemptRecord> = {}): TestAttemptRecord {
  return {
    id: 'att-1',
    userId: 'stu-1',
    userName: 'Sofía Martínez',
    userEmail: 'sofia@keyinstitute.edu.sv',
    userCohort: '2027',
    mode: 'simulacro',
    modeTitle: 'Simulacro PAA',
    readingCorrect: 0,
    readingTotal: 70,
    mathCorrect: 0,
    mathTotal: 55,
    totalCorrect: 0,
    totalQuestions: 125,
    percentage: 0,
    scaledScore: 400,
    durationSeconds: 60,
    answers: {},
    completedAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

describe('puntaje sin respuestas', () => {
  it('contestadas ignora undefined, vacíos y espacios', () => {
    expect(contestadas(undefined)).toBe(0);
    expect(contestadas({})).toBe(0);
    expect(contestadas({ 'read-1': '', 'math-1': '   ' })).toBe(0);
    expect(contestadas({ 'read-1': 'A', 'math-1': '  ', 'math-2': '3' })).toBe(2);
  });

  it('nombreNivelDeIntento devuelve «Aún sin nivel» sin respuestas y el nivel real con respuestas', () => {
    expect(nombreNivelDeIntento(crearIntento({ answers: {} }))).toBe(NIVEL_NINGUNO);
    expect(
      nombreNivelDeIntento(
        crearIntento({
          scaledScore: 1150,
          answers: { 'read-1': 'A' },
        }),
      ),
    ).toBe('Satisfactorio');
  });

  it('ultimoSimulacro ignora simulacros sin respuestas y conserva el último contestado', () => {
    const contestado = crearIntento({
      id: 'att-real',
      scaledScore: 1200,
      answers: { 'read-1': 'B' },
      completedAt: '2026-12-01T10:00:00Z',
    });
    const vacioMasReciente = crearIntento({
      id: 'att-vacio',
      scaledScore: 400,
      answers: {},
      completedAt: '2026-12-02T10:00:00Z',
    });

    expect(ultimoSimulacro([vacioMasReciente])).toBeNull();
    expect(ultimoSimulacro([contestado, vacioMasReciente])?.id).toBe('att-real');
  });
});
