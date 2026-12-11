import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SUFIJO_TITULO, useTituloPagina } from './useTituloPagina';

describe('useTituloPagina', () => {
  it('pone el título con el sufijo y lo restaura al desmontar', () => {
    document.title = 'Antes';
    const { unmount } = renderHook(() => useTituloPagina('Inicio'));
    expect(document.title).toBe(`Inicio · ${SUFIJO_TITULO}`);
    unmount();
    expect(document.title).toBe('Antes');
  });

  it('cambia el título cuando cambia el argumento', () => {
    document.title = 'Antes';
    const { rerender, unmount } = renderHook(({ t }) => useTituloPagina(t), { initialProps: { t: 'Uno' } });
    rerender({ t: 'Dos' });
    expect(document.title).toBe('Dos · K-Test');
    unmount();
    expect(document.title).toBe('Antes');
  });

  it('no toca el título si no hay texto', () => {
    document.title = 'Antes';
    renderHook(() => useTituloPagina(null));
    renderHook(() => useTituloPagina(''));
    expect(document.title).toBe('Antes');
  });
});
