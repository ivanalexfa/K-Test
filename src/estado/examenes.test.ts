import { describe, expect, it } from 'vitest';
import { claveDeExamen, examenDeClave, tituloDeExamen } from './examenes';
import { SPRINTS_CATALOG } from '../data/sprintsCatalog';
import { esCorrecta, preguntasDeParte, respuestaAbiertaValida, simulacro } from './banco';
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

  it('los ocho sprints duran 15 minutos y usan preguntas que existen', () => {
    expect(SPRINTS_CATALOG).toHaveLength(8);
    for (const s of SPRINTS_CATALOG) {
      expect(s.durationMinutes).toBe(15);
      for (const id of s.questionIds) expect(simulacro.preguntas[id], id).toBeDefined();
    }
  });

  it('acepta respuestas abiertas equivalentes', () => {
    const q48 = simulacro.preguntas['matematicas-48'];
    expect(esCorrecta(q48, '1/9')).toBe(true);
    expect(esCorrecta(q48, '.111')).toBe(true);
    expect(esCorrecta(q48, '0.11')).toBe(false);
    const q50 = simulacro.preguntas['matematicas-50'];
    expect(esCorrecta(q50, '1,55')).toBe(true);
    expect(esCorrecta(simulacro.preguntas['matematicas-47'], '4')).toBe(true);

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
