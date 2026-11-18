import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  eliminarIntentoPendiente,
  encolarIntentoPendiente,
  guardarBorradorExamen,
  leerBorradorExamen,
  leerIntentosPendientes,
  limpiarBorradorExamen,
  type BorradorExamen,
  type PayloadIntento,
} from './persistenciaExamen';

describe('persistenciaExamen', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('guarda, lee y limpia un borrador de examen', () => {
    const borrador: BorradorExamen = {
      version: 1,
      userId: 'stu-1',
      clave: 'sprint-r1',
      modo: 'sprint_reading',
      sprintId: 'sprint-r1',
      partes: ['redaccion'],
      parteIdx: 0,
      enIntro: false,
      indice: 2,
      respuestas: { 'redaccion-1': 'A', 'redaccion-2': 'C' },
      marcadas: { 'redaccion-2': true },
      segundosRestantes: 720,
      inicioMs: Date.now() - 180_000,
      guardadoEnMs: Date.now(),
    };

    guardarBorradorExamen(borrador);

    const recuperado = leerBorradorExamen('stu-1', 'sprint-r1');
    expect(recuperado).toEqual(borrador);
    expect(leerBorradorExamen('stu-2', 'sprint-r1')).toBeNull();

    limpiarBorradorExamen('stu-1', 'sprint-r1');
    expect(leerBorradorExamen('stu-1', 'sprint-r1')).toBeNull();
  });

  it('expira borradores con más de 24 horas de antigüedad', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-18T12:00:00Z'));

    const viejo: BorradorExamen = {
      version: 1,
      userId: 'stu-1',
      clave: 'simulacro',
      modo: 'simulacro',
      sprintId: null,
      partes: ['lectura', 'redaccion', 'matematicas'],
      parteIdx: 0,
      enIntro: false,
      indice: 0,
      respuestas: { 'lectura-1': 'B' },
      marcadas: {},
      segundosRestantes: 2400,
      inicioMs: Date.now() - 25 * 60 * 60 * 1000,
      guardadoEnMs: Date.now() - 25 * 60 * 60 * 1000,
    };

    guardarBorradorExamen(viejo);
    expect(leerBorradorExamen('stu-1', 'simulacro')).toBeNull();
  });

  it('encola, lee y elimina intentos pendientes offline', () => {
    const payload: PayloadIntento = {
      userId: 'stu-1',
      mode: 'sprint_math',
      modeTitle: 'Sprint M-01: Números y operaciones',
      readingCorrect: 0,
      readingTotal: 0,
      mathCorrect: 5,
      mathTotal: 14,
      totalCorrect: 5,
      totalQuestions: 14,
      percentage: 36,
      scaledScore: 414,
      durationSeconds: 320,
      answers: { 'matematicas-1': 'D' },
    };

    const primero = encolarIntentoPendiente('stu-1', payload);
    const segundo = encolarIntentoPendiente('stu-1', { ...payload, durationSeconds: 410 });

    const cola = leerIntentosPendientes('stu-1');
    expect(cola).toHaveLength(2);
    expect(cola.map((i) => i.idLocal)).toEqual([primero.idLocal, segundo.idLocal]);

    eliminarIntentoPendiente('stu-1', primero.idLocal);
    const trasEliminar = leerIntentosPendientes('stu-1');
    expect(trasEliminar).toHaveLength(1);
    expect(trasEliminar[0].idLocal).toBe(segundo.idLocal);

    eliminarIntentoPendiente('stu-1', segundo.idLocal);
    expect(leerIntentosPendientes('stu-1')).toEqual([]);
  });
});
