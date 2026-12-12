import type { Page } from '@playwright/test';
import { test, expect } from './ayudantes';

/** Modo oscuro: preferencia Claro, Oscuro o Automático (ADR general/0010). */
const temaActual = (page: Page) => page.evaluate(() => document.documentElement.getAttribute('data-tema'));
const barra = (page: Page) =>
  page.evaluate(() => document.querySelector('meta[name="theme-color"]')?.getAttribute('content'));

async function abrirApariencia(page: Page) {
  // La landing también lo tiene al pie (y solo ahí en 320 px): el primero visible es el del encabezado.
  await page.getByRole('button', { name: /^Apariencia/ }).first().click();
  await expect(page.getByRole('radiogroup', { name: 'Apariencia' })).toBeVisible();
}

test.describe('Tema', () => {
  test('automático sigue al sistema y cambia en vivo', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    expect(await temaActual(page)).toBe('oscuro');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(11, 11, 12)');

    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => temaActual(page)).toBe('claro');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(255, 255, 255)');
  });

  test('Oscuro se guarda y vuelve sin parpadeo al recargar; la barra cambia de color', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.addInitScript(() => {
      const w = window as unknown as { __primera?: { valor: string | null; sinBody: boolean } };
      new MutationObserver(() => {
        if (!w.__primera) {
          w.__primera = { valor: document.documentElement.getAttribute('data-tema'), sinBody: !document.body };
        }
      }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-tema'] });
    });
    await page.goto('/');
    expect(await temaActual(page)).toBe('claro');
    expect(await barra(page)).toBe('#ffffff');

    await abrirApariencia(page);
    await page.getByRole('radio', { name: 'Oscuro' }).click();
    await expect.poll(() => temaActual(page)).toBe('oscuro');
    expect(await barra(page)).toBe('#0b0b0c');
    expect(await page.evaluate(() => localStorage.getItem('ktest_tema'))).toBe('oscuro');

    // Al recargar, data-tema ya está puesto antes de que exista el <body>: primer pintado en oscuro.
    await page.reload();
    const primera = await page.evaluate(
      () => (window as unknown as { __primera?: { valor: string; sinBody: boolean } }).__primera,
    );
    expect(primera).toEqual({ valor: 'oscuro', sinBody: true });
    expect(await barra(page)).toBe('#0b0b0c');

    // Automático borra la elección y vuelve a seguir al sistema (claro aquí).
    await abrirApariencia(page);
    await page.getByRole('radio', { name: 'Automático' }).click();
    await expect.poll(() => temaActual(page)).toBe('claro');
    expect(await page.evaluate(() => localStorage.getItem('ktest_tema'))).toBeNull();
  });

  test('Claro gana sobre un sistema oscuro', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript(() => localStorage.setItem('ktest_tema', 'claro'));
    await page.goto('/');
    expect(await temaActual(page)).toBe('claro');
  });

  test('el selector es un grupo de radios que se maneja con las flechas', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await abrirApariencia(page);

    const grupo = page.getByRole('radiogroup', { name: 'Apariencia' });
    await expect(grupo.getByRole('radio')).toHaveText(['Claro', 'Oscuro', 'Automático']);
    await expect(grupo.getByRole('radio', { name: 'Automático' })).toBeChecked();
    await expect(grupo.getByRole('radio', { name: 'Automático' })).toBeFocused();

    await page.keyboard.press('ArrowLeft');
    await expect(grupo.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
    await expect(grupo.getByRole('radio', { name: 'Oscuro' })).toBeFocused();
    await expect.poll(() => temaActual(page)).toBe('oscuro');

    await page.keyboard.press('ArrowLeft');
    await expect(grupo.getByRole('radio', { name: 'Claro' })).toBeChecked();
    await page.keyboard.press('ArrowLeft'); // da la vuelta
    await expect(grupo.getByRole('radio', { name: 'Automático' })).toBeChecked();

    // Cada opción mide al menos 44 px de alto (objetivo táctil).
    for (const radio of await grupo.getByRole('radio').all()) {
      expect((await radio.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test('con «reducir movimiento» el cambio es instantáneo, sin View Transition', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __vt: number };
      w.__vt = 0;
      const original = document.startViewTransition?.bind(document);
      if (original) {
        document.startViewTransition = ((cb: () => void) => {
          w.__vt++;
          return original(cb);
        }) as typeof document.startViewTransition;
      }
    });
    const conteo = () => page.evaluate(() => (window as unknown as { __vt: number }).__vt);

    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.goto('/');
    await abrirApariencia(page);
    await page.getByRole('radio', { name: 'Oscuro' }).click();
    await expect.poll(() => temaActual(page)).toBe('oscuro');
    expect(await conteo()).toBe(0);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.getByRole('radio', { name: 'Claro' }).click();
    await expect.poll(() => temaActual(page)).toBe('claro');
    const hay = await page.evaluate(() => typeof document.startViewTransition === 'function');
    if (hay) expect(await conteo()).toBe(1);
  });

  test('en el portal el selector está junto a «Salir»', async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
    await page.goto('/inicio');
    await expect(page.getByRole('button', { name: 'Salir' })).toBeVisible();
    await abrirApariencia(page);
    await page.getByRole('radio', { name: 'Oscuro' }).click();
    await expect.poll(() => temaActual(page)).toBe('oscuro');
  });
});
