import { describe, expect, it } from 'vitest';
import { aplicarElasticidad, decidirCambio, velocidadDe } from './deslizar';

describe('deslizar entre pestañas', () => {
  it('cambia al pasar del 40 % del ancho', () => {
    expect(decidirCambio(-170, 400, 0)).toBe(true);
    expect(decidirCambio(-100, 400, 0)).toBe(false);
  });

  it('cambia con un gesto rápido en la misma dirección, pero no en contra', () => {
    expect(decidirCambio(-60, 400, -800)).toBe(true);
    expect(decidirCambio(-60, 400, 800)).toBe(false);
    expect(decidirCambio(-60, 400, -300)).toBe(false);
  });

  it('banda elástica sin vecino y tope con vecino', () => {
    expect(aplicarElasticidad(100, 400, false)).toBeCloseTo(20);
    expect(aplicarElasticidad(500, 400, true)).toBe(400);
  });

  it('calcula la velocidad de las últimas muestras', () => {
    expect(velocidadDe([{ t: 0, x: 0 }, { t: 50, x: -50 }, { t: 100, x: -100 }])).toBeCloseTo(-1000);
    expect(velocidadDe([])).toBe(0);
  });
});
