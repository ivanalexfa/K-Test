import { describe, expect, it } from 'vitest';
import { interpretarTecla } from './teclas';

const e = (key: string, extra: Partial<Parameters<typeof interpretarTecla>[0]> = {}) => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...extra,
});

describe('interpretarTecla', () => {
  it('A a D y 1 a 4 responden', () => {
    expect(interpretarTecla(e('b'))).toEqual({ tipo: 'responder', letra: 'B' });
    expect(interpretarTecla(e('4'))).toEqual({ tipo: 'responder', letra: 'D' });
  });
  it('las flechas cambian de pregunta', () => {
    expect(interpretarTecla(e('ArrowRight'))).toEqual({ tipo: 'siguiente' });
    expect(interpretarTecla(e('ArrowLeft'))).toEqual({ tipo: 'anterior' });
  });
  it('R marca y no se repite al mantenerla', () => {
    expect(interpretarTecla(e('r'))).toEqual({ tipo: 'marcar' });
    expect(interpretarTecla(e('R', { repeat: true }))).toBeNull();
  });
  it('Cmd o Ctrl + Enter entrega; Ctrl + R no es nuestro', () => {
    expect(interpretarTecla(e('Enter', { metaKey: true }))).toEqual({ tipo: 'entregar' });
    expect(interpretarTecla(e('Enter', { ctrlKey: true }))).toEqual({ tipo: 'entregar' });
    expect(interpretarTecla(e('r', { ctrlKey: true }))).toBeNull();
  });
  it('? abre la ayuda y Alt lo anula todo', () => {
    expect(interpretarTecla(e('?'))).toEqual({ tipo: 'ayuda' });
    expect(interpretarTecla(e('a', { altKey: true }))).toBeNull();
  });
});
