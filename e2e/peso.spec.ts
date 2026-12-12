import type { Page } from '@playwright/test';
import { test, expect, empezarParte } from './ayudantes';

/** Pulsación con peso (src/movimiento/peso.ts) y selección con peso (indicadores con layoutId). */
async function entrarComoEstudiante(page: Page) {
  await page.addInitScript(() => {
    window.sessionStorage.setItem('ktest_usuario', 'stu-1');
    window.localStorage.setItem('ktest_avance', 'no');
  });
}

const escalaDe = (el: import('@playwright/test').Locator) =>
  el.evaluate((n) => ({ propia: (n as HTMLElement).style.scale, calculada: getComputedStyle(n).scale, filtro: (n as HTMLElement).style.filter }));

test.describe('Pulsación con peso', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComoEstudiante(page);
  });

  test('al pulsar una fila de sprint se hunde antes de soltar y al soltar vuelve a 1', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/inicio');
    const fila = page.getByRole('button', { name: /Números y operaciones/ }).first();
    await expect(fila).toBeVisible();
    const caja = (await fila.boundingBox())!;
    await page.mouse.move(caja.x + 40, caja.y + caja.height / 2);
    await page.mouse.down();
    await expect.poll(async () => parseFloat((await escalaDe(fila)).calculada)).toBeLessThan(0.995);
    expect((await escalaDe(fila)).filtro).toContain('brightness');
    await expect(fila).toHaveAttribute('data-presionado', '');
    // Soltar fuera de la fila (con histéresis superada) cancela sin abrir nada.
    await page.mouse.move(caja.x + 40, caja.y + caja.height + 80, { steps: 4 });
    await expect(fila).not.toHaveAttribute('data-presionado', '');
    await page.mouse.up();
    await expect.poll(async () => (await escalaDe(fila)).propia, { timeout: 4000 }).toBe('');
    await expect(page).toHaveURL(/\/inicio$/);
  });

  test('un botón se encoge con Espacio y vuelve al soltar la tecla', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/inicio/material');
    const boton = page.getByRole('group', { name: 'Filtrar por materia' }).getByRole('button').nth(1);
    await boton.focus();
    await page.keyboard.down('Space');
    await expect.poll(async () => parseFloat((await escalaDe(boton)).calculada)).toBeLessThan(0.97);
    await page.keyboard.up('Space');
    await expect.poll(async () => (await escalaDe(boton)).propia, { timeout: 4000 }).toBe('');
  });

  test('con «reducir movimiento» no hay escala: solo cambia el tono', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/inicio');
    const fila = page.getByRole('button', { name: /Números y operaciones/ }).first();
    const caja = (await fila.boundingBox())!;
    await page.mouse.move(caja.x + 40, caja.y + caja.height / 2);
    await page.mouse.down();
    await expect(fila).toHaveAttribute('data-presionado', '');
    await expect.poll(async () => (await escalaDe(fila)).filtro).toContain('brightness');
    expect((await escalaDe(fila)).propia).toBe('');
    await page.mouse.up();
  });

  test('en el examen el indicador de la opción elegida es uno solo y se mueve al elegir otra', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/inicio');
    await page.getByRole('button', { name: /Números y operaciones/ }).first().click();
    await expect(page).toHaveURL(/\/examen\//);
    await empezarParte(page);

    const opcion = (letra: string) => page.getByRole('radio', { name: new RegExp(`^${letra}`) }).first();
    const indicador = page.locator('[data-indicador="opcion-elegida"]');
    const filaDe = (letra: string) => page.locator('[role="radiogroup"] > div').filter({ has: opcion(letra) });

    await expect(indicador).toHaveCount(0);
    await opcion('A').click();
    await expect(indicador).toHaveCount(1);
    await expect(filaDe('A').locator('[data-indicador="opcion-elegida"]')).toHaveCount(1);
    await expect(opcion('A')).toHaveAttribute('aria-checked', 'true');

    await opcion('C').click();
    // Al terminar el resorte hay un solo indicador y está en C.
    await expect(filaDe('C').locator('[data-indicador="opcion-elegida"]')).toHaveCount(1);
    await expect(indicador).toHaveCount(1);
    await expect(opcion('A')).toHaveAttribute('aria-checked', 'false');

    await opcion('B').click();
    await expect(filaDe('B').locator('[data-indicador="opcion-elegida"]')).toHaveCount(1);
    await expect(indicador).toHaveCount(1);

    // La bandera conserva aria-pressed.
    const marcar = page.getByRole('button', { name: /Marcar para revisar/ });
    await marcar.click();
    await expect(page.getByRole('button', { name: /Marcada para revisar/ })).toHaveAttribute('aria-pressed', 'true');
  });

  test('en un filtro segmentado el fondo activo es uno solo y se desliza a la opción tocada', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/inicio/material');
    const grupo = page.getByRole('group', { name: 'Filtrar por materia' });
    const botones = grupo.getByRole('button');
    await expect(botones.first()).toHaveAttribute('aria-pressed', 'true');
    const fondo = grupo.locator('[data-indicador="fondo-filtro-material"]');
    await expect(fondo).toHaveCount(1);
    const antes = (await fondo.boundingBox())!;

    await botones.nth(2).click();
    await expect(botones.nth(2)).toHaveAttribute('aria-pressed', 'true');
    await expect(botones.nth(2).locator('[data-indicador="fondo-filtro-material"]')).toHaveCount(1);
    await expect(fondo).toHaveCount(1);
    // En celular los filtros pueden pasar a otra línea: cuenta cualquier desplazamiento.
    await expect
      .poll(async () => {
        const caja = (await fondo.boundingBox())!;
        return Math.abs(caja.x - antes.x) + Math.abs(caja.y - antes.y);
      })
      .toBeGreaterThan(20);
  });
});
