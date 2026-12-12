import { describe, expect, it } from 'vitest';
import { faltanParaSiguiente, indiceNivel, lineaNivel, resumenPerfil, textoRuta } from './perfil';
import type { TestAttemptRecord } from '../types/exam';

function intento(extra: Partial<TestAttemptRecord> = {}): TestAttemptRecord {
  return {
    id: 'att-1',
    userId: 'stu-1',
    userName: 'Sofía',
    userEmail: 's@keyinstitute.edu.sv',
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
    answers: { 'read-1': 'A' },
    completedAt: '2026-12-01T10:00:00Z',
    ...extra,
  };
}

describe('resumenPerfil', () => {
  it('sin intentos no hay datos', () => {
    const r = resumenPerfil([]);
    expect(r).toMatchObject({ maximo: null, ultimo: null, nivelActual: null, nivelMaximo: null, pruebas: 0 });
    expect(lineaNivel(r)).toBe('Aún sin nivel');
  });

  it('el máximo no es el último, y el nivel máximo sale del máximo', () => {
    const r = resumenPerfil([
      intento({ id: 'a', scaledScore: 1150, completedAt: '2026-11-01T10:00:00Z' }),
      intento({ id: 'b', scaledScore: 900, completedAt: '2026-12-01T10:00:00Z' }),
    ]);
    expect(r.maximo).toBe(1150);
    expect(r.ultimo).toBe(900);
    expect(r.nivelMaximo?.id).toBe('satisfactorio');
    expect(r.nivelActual?.id).toBe('desarrollo');
    expect(lineaNivel(r)).toBe('En desarrollo · 900 puntos');
    expect(r.simulacros.map((a) => a.id)).toEqual(['a', 'b']);
  });

  it('los sprints y los simulacros vacíos cuentan como pruebas, pero no dan puntaje', () => {
    const r = resumenPerfil([
      intento({ id: 'a', scaledScore: 1000 }),
      intento({ id: 's', mode: 'sprint_math', scaledScore: 780 }),
      intento({ id: 'v', scaledScore: 1500, answers: {}, completedAt: '2026-12-05T10:00:00Z' }),
    ]);
    expect(r.pruebas).toBe(3);
    expect(r.maximo).toBe(1000);
    expect(r.ultimo).toBe(1000);
  });
});

describe('ruta de niveles', () => {
  it('indiceNivel ubica el nivel en la ruta', () => {
    expect(indiceNivel(null)).toBeNull();
    expect(indiceNivel(resumenPerfil([intento({ scaledScore: 1350 })]).nivelActual)).toBe(3);
  });

  it('faltan para el siguiente nivel', () => {
    expect(faltanParaSiguiente(null)).toBeNull();
    expect(faltanParaSiguiente(1040)?.faltan).toBe(60);
    expect(faltanParaSiguiente(1040)?.nivel.nombre).toBe('Satisfactorio');
    expect(faltanParaSiguiente(1400)).toBeNull();
  });

  it('el texto cubre sin datos, en camino y meta', () => {
    expect(textoRuta(null)).toBe('Haz un simulacro para ver tu nivel.');
    expect(textoRuta(1040)).toBe('Te faltan 60 puntos para Satisfactorio.');
    expect(textoRuta(1099)).toBe('Te faltan 1 punto para Satisfactorio.');
    expect(textoRuta(1300)).toBe('Llegaste a la meta: Competente.');
  });
});
