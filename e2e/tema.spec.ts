import type { Page } from '@playwright/test';
import { test, expect } from './ayudantes';

/**
 * Modo oscuro: preferencia Claro, Oscuro o Automático (ADR general/0010). El selector vive solo en
 * el perfil (/inicio/perfil); la landing, la entrada y la 404 siempre van en claro.
 */
const temaActual = (page: Page) => page.evaluate(() => document.documentElement.getAttribute('data-tema'));
const barra = (page: Page) =>
  page.evaluate(() => document.querySelector('meta[name="theme-color"]')?.getAttribute('content'));

async function entrarComoEstudiante(page: Page) {
  await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
}

async function irAlPerfil(page: Page) {
  await page.goto('/inicio/perfil');
  await expect(page.getByRole('radiogroup', { name: 'Apariencia' })).toBeVisible();
}

test.describe('Tema', () => {
  test('la landing, la entrada y la 404 son claras aunque el sistema sea oscuro o esté guardado Oscuro', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript(() => localStorage.setItem('ktest_tema', 'oscuro'));
    for (const ruta of ['/', '/entrar', '/no-existe']) {
      await page.goto(ruta);
      expect(await temaActual(page), ruta).toBe('claro');
      expect(await barra(page), ruta).toBe('#ffffff');
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), ruta).toBe('rgb(255, 255, 255)');
      await expect(page.getByRole('button', { name: /^Apariencia/ }), ruta).toHaveCount(0);
    }
  });

  test('el selector solo está en el perfil: no en el inicio, el examen ni las pantallas públicas', async ({ page }) => {
    await entrarComoEstudiante(page);
    await page.goto('/inicio');
    await expect(page.getByRole('button', { name: 'Salir' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Apariencia/ })).toHaveCount(0);
    await expect(page.getByRole('radiogroup', { name: 'Apariencia' })).toHaveCount(0);

    await irAlPerfil(page);
    await expect(page.getByRole('heading', { level: 2, name: 'Apariencia' })).toBeVisible();

    await page.goto('/examen/sprint-m1');
    await expect(page.getByRole('button', { name: /^Apariencia/ })).toHaveCount(0);
  });

  test('automático sigue al sistema dentro del portal y cambia en vivo', async ({ page }) => {
    await entrarComoEstudiante(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/inicio/perfil');
    expect(await temaActual(page)).toBe('oscuro');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(11, 11, 12)');

    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => temaActual(page)).toBe('claro');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(255, 255, 255)');
  });

  test('Oscuro se guarda, vuelve sin parpadeo al recargar y sale a claro al ir a la landing', async ({ page }) => {
    await entrarComoEstudiante(page);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.addInitScript(() => {
      const w = window as unknown as { __primera?: { valor: string | null; sinBody: boolean } };
      new MutationObserver(() => {
        if (!w.__primera) {
          w.__primera = { valor: document.documentElement.getAttribute('data-tema'), sinBody: !document.body };
        }
      }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-tema'] });
    });
    await irAlPerfil(page);
    expect(await temaActual(page)).toBe('claro');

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

    // Salir lleva a la landing dentro de la app: vuelve a claro (y la barra con él) sin recargar.
    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page).toHaveURL(/\/(entrar)?$/);
    await expect.poll(() => temaActual(page)).toBe('claro');
    expect(await barra(page)).toBe('#ffffff');
    // La preferencia sigue guardada: al volver al portal, oscuro otra vez.
    expect(await page.evaluate(() => localStorage.getItem('ktest_tema'))).toBe('oscuro');
  });

  test('Automático borra la elección y vuelve a seguir al sistema', async ({ page }) => {
    await entrarComoEstudiante(page);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.addInitScript(() => localStorage.setItem('ktest_tema', 'oscuro'));
    await irAlPerfil(page);
    expect(await temaActual(page)).toBe('oscuro');
    await page.getByRole('radio', { name: 'Automático' }).click();
    await expect.poll(() => temaActual(page)).toBe('claro');
    expect(await page.evaluate(() => localStorage.getItem('ktest_tema'))).toBeNull();
  });

  test('Claro gana sobre un sistema oscuro dentro del portal', async ({ page }) => {
    await entrarComoEstudiante(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript(() => localStorage.setItem('ktest_tema', 'claro'));
    await page.goto('/inicio');
    expect(await temaActual(page)).toBe('claro');
  });

  test('el selector es un grupo de radios que se maneja con las flechas', async ({ page }) => {
    await entrarComoEstudiante(page);
    await page.emulateMedia({ colorScheme: 'light' });
    await irAlPerfil(page);

    const grupo = page.getByRole('radiogroup', { name: 'Apariencia' });
    await expect(grupo.getByRole('radio')).toHaveText(['Claro', 'Oscuro', 'Automático']);
    await expect(grupo.getByRole('radio', { name: 'Automático' })).toBeChecked();
    await grupo.getByRole('radio', { name: 'Automático' }).focus();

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

  test('el fundido es solo de quien elige: con «reducir movimiento» es instantáneo y al cambiar de ruta nunca hay fundido', async ({ page }) => {
    await entrarComoEstudiante(page);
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
    await irAlPerfil(page);
    await page.getByRole('radio', { name: 'Oscuro' }).click();
    await expect.poll(() => temaActual(page)).toBe('oscuro');
    expect(await conteo()).toBe(0);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.getByRole('radio', { name: 'Claro' }).click();
    await expect.poll(() => temaActual(page)).toBe('claro');
    const hay = await page.evaluate(() => typeof document.startViewTransition === 'function');
    if (hay) expect(await conteo()).toBe(1);

    // Oscuro y luego salir: el cambio de claro por la ruta no usa View Transition.
    await page.getByRole('radio', { name: 'Oscuro' }).click();
    await expect.poll(() => temaActual(page)).toBe('oscuro');
    const antes = await conteo();
    await page.getByRole('button', { name: 'Salir' }).click();
    await expect.poll(() => temaActual(page)).toBe('claro');
    expect(await conteo()).toBe(antes);
  });

  test('el portal del docente conserva el botón compacto de apariencia', async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
    await page.goto('/docente');
    await page.getByRole('button', { name: /^Apariencia/ }).click();
    await expect(page.getByRole('radiogroup', { name: 'Apariencia' })).toBeVisible();
    await page.getByRole('radio', { name: 'Oscuro' }).click();
    await expect.poll(() => temaActual(page)).toBe('oscuro');
  });
});
