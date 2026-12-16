import { describe, expect, it } from 'vitest';
import { claveDeExamen, examenDeClave, tituloDeExamen } from './examenes';
import { SPRINTS_CATALOG } from '../data/sprintsCatalog';
import { esCorrecta, parteDe, preguntasDeIntento, preguntasDeParte, respuestaAbiertaValida, simulacro } from './banco';
import { escalaArea, nivelDe, puntajeDeIntento, siguienteNivel } from './puntaje';
import { rutaDeRol, rutas } from '../rutas';
import type { TestAttemptRecord } from '../types/exam';

describe('claves de examen en la URL', () => {
  it('el simulacro y cada sprint tienen su clave', () => {
    expect(claveDeExamen('simulacro')).toBe('simulacro');
    expect(examenDeClave('simulacro')).toEqual({ modo: 'simulacro', sprint: null });
    const sprint = SPRINTS_CATALOG[0];
    expect(claveDeExamen(sprint.mode, sprint)).toBe(sprint.id);
    expect(examenDeClave(sprint.id)).toEqual({ modo: sprint.mode, sprint });
    expect(tituloDeExamen(sprint.id)).toContain(sprint.code);
  });

  it('una clave desconocida no es un examen', () => {
    expect(examenDeClave('no-existe')).toBeNull();
  });
});

describe('banco del simulacro', () => {
  it('tiene las tres partes de la prueba con sus tiempos y cantidades', () => {
    expect(simulacro.partes.map((p) => [p.id, p.minutos, preguntasDeParte(p.id).length])).toEqual([
      ['lectura', 50, 45],
      ['redaccion', 30, 25],
      ['matematicas', 60, 55],
    ]);
  });

  it('cada pregunta tiene clave, y las de opción múltiple sus cuatro opciones', () => {
    for (const q of Object.values(simulacro.preguntas)) {
      expect(q.clave, q.id).toBeTruthy();
      if (q.tipo === 'opcion') expect(q.opciones.map((o) => o.id), q.id).toEqual(['A', 'B', 'C', 'D']);
    }
  });

  it('las tres partes son las pruebas de Key y cada pregunta trae su retroalimentación', () => {
    for (const parte of ['lectura', 'redaccion', 'matematicas'] as const) {
      for (const q of preguntasDeParte(parte)) {
        expect(q.id, q.id).toMatch(new RegExp(`^${parte}-key2-\\d+$`));
        expect(q.retroalimentacion?.length ?? 0, q.id).toBeGreaterThan(100);
        if (q.tipo === 'opcion') expect(q.retroalimentacion, q.id).toMatch(new RegExp(`(\\(${q.clave}\\)|la ${q.clave}\\.)`));
      }
    }
  });

  it('Matemáticas tiene 45 de selección múltiple y 10 abiertas, con la figura compartida del 16 y 17', () => {
    const mat = preguntasDeParte('matematicas');
    expect(mat).toHaveLength(55);
    expect(mat.filter((q) => q.tipo === 'abierta').map((q) => q.numero)).toEqual([46, 47, 48, 49, 50, 51, 52, 53, 54, 55]);
    expect(parteDe('matematicas').grupos.map((g) => g.preguntas.length)).toEqual([15, 2, 28, 10]);
    expect(parteDe('matematicas').grupos[1].figura).toBe('/simulacro/figuras/matematicas-key2-g2.webp');
    for (const q of mat) if (q.figura) expect(q.descripcionFigura?.length ?? 0, q.id).toBeGreaterThan(30);
  });

  it('hay un sprint por área de Matemáticas, con sus preguntas abiertas', () => {
    const sprints = SPRINTS_CATALOG.filter((s) => s.parte === 'matematicas');
    expect(sprints.map((s) => `${s.code} ${s.title} ${s.questionIds.length}`)).toEqual([
      'M-01 Aritmética 13',
      'M-02 Análisis de datos y probabilidad 11',
      'M-03 Álgebra 16',
      'M-04 Geometría 15',
    ]);
    expect(sprints.flatMap((s) => s.questionIds).sort()).toEqual(preguntasDeParte('matematicas').map((q) => q.id).sort());
  });

  it('hay un sprint por lectura y por segmento, con todas sus preguntas', () => {
    for (const [parte, letra] of [['lectura', 'L'], ['redaccion', 'R']] as const) {
      const sprints = SPRINTS_CATALOG.filter((s) => s.parte === parte);
      const grupos = parteDe(parte).grupos;
      expect(sprints.map((s) => s.code)).toEqual(grupos.map((_, i) => `${letra}-0${i + 1}`));
      sprints.forEach((s, i) => expect(s.questionIds).toEqual(grupos[i].preguntas));
    }
  });

  it('los intentos con preguntas de la versión anterior no tienen solucionario', () => {
    const base = { mode: 'simulacro', modeTitle: 'Simulacro PAA' } as TestAttemptRecord;
    expect(preguntasDeIntento({ ...base, answers: { 'lectura-1': 'B', 'matematicas-1': 'D' } })).toBeNull();
    expect(preguntasDeIntento({ ...base, answers: { 'lectura-key1-1': 'B' } })).toBeNull();
    expect(preguntasDeIntento({ ...base, answers: { 'lectura-key2-1': 'B', 'matematicas-key2-1': 'C' } })).toHaveLength(125);
    const sprint = { mode: 'sprint_reading', modeTitle: 'Sprint R-01: Redacción: segmentos I y II' } as TestAttemptRecord;
    expect(preguntasDeIntento({ ...sprint, answers: { 'redaccion-1': 'B' } })).toBeNull();
    expect(preguntasDeIntento({ ...sprint, answers: { 'redaccion-key1-2': 'C' } })).toBeNull();
    expect(preguntasDeIntento({ ...sprint, answers: { 'redaccion-key2-14': 'B' } })).toBeNull();
    expect(preguntasDeIntento({ ...sprint, answers: { 'redaccion-key2-2': 'C' } })).toHaveLength(9);
  });

  it('los trece sprints duran 15 minutos y usan preguntas que existen', () => {
    expect(SPRINTS_CATALOG).toHaveLength(13);
    for (const s of SPRINTS_CATALOG) {
      expect(s.durationMinutes).toBe(15);
      for (const id of s.questionIds) expect(simulacro.preguntas[id], id).toBeDefined();
    }
  });

  it('acepta respuestas abiertas equivalentes', () => {
    const q48 = simulacro.preguntas['matematicas-key2-48'];
    expect(esCorrecta(q48, '1/12')).toBe(true);
    expect(esCorrecta(q48, '.083')).toBe(true);
    expect(esCorrecta(q48, '3/36')).toBe(true);
    expect(esCorrecta(q48, '.08')).toBe(false);
    const q50 = simulacro.preguntas['matematicas-key2-50'];
    expect(esCorrecta(q50, '0,9')).toBe(true);
    expect(esCorrecta(q50, '.9')).toBe(true);
    expect(esCorrecta(q50, '9/10')).toBe(true);
    for (const k of ['2', '5', '8']) expect(esCorrecta(simulacro.preguntas['matematicas-key2-47'], k)).toBe(true);
    expect(esCorrecta(simulacro.preguntas['matematicas-key2-47'], '4')).toBe(false);

    expect(respuestaAbiertaValida('1/9')).toBe(true);
    expect(respuestaAbiertaValida('.111')).toBe(true);
    expect(respuestaAbiertaValida('/5')).toBe(false);
    expect(respuestaAbiertaValida('-3')).toBe(false);
    expect(respuestaAbiertaValida('12345')).toBe(false);
  });
});

describe('puntaje y niveles', () => {
  it('convierte aciertos a la escala de 200 a 800', () => {
    expect(escalaArea(0, 70)).toBe(200);
    expect(escalaArea(70, 70)).toBe(800);
    expect(escalaArea(35, 70)).toBe(500);
  });

  it('ubica cada puntaje en su nivel', () => {
    expect(nivelDe(400).nombre).toBe('Emergente');
    expect(nivelDe(799).nombre).toBe('Emergente');
    expect(nivelDe(800).nombre).toBe('En desarrollo');
    expect(nivelDe(1100).nombre).toBe('Satisfactorio');
    expect(nivelDe(1300).nombre).toBe('Competente');
    expect(siguienteNivel(1020)).toEqual({ nivel: expect.objectContaining({ nombre: 'Satisfactorio' }), faltan: 80 });
    expect(siguienteNivel(1450)).toBeNull();
  });

  it('un sprint da un puntaje estimado del tema', () => {
    const sprint = { mode: 'sprint_math', scaledScore: 650 } as TestAttemptRecord;
    expect(puntajeDeIntento(sprint)).toEqual({ puntaje: 1300, estimado: true });
  });
});

describe('rutas', () => {
  it('cada rol tiene su pantalla de inicio', () => {
    expect(rutaDeRol('student')).toBe('/inicio');
    expect(rutaDeRol('teacher')).toBe('/docente');
  });

  it('codifica los ids en la URL', () => {
    expect(rutas.resultados('att 1')).toBe('/resultados/att%201');
  });
});
