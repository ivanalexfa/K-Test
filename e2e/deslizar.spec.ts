import type { CDPSession, Page } from '@playwright/test';
import { test, expect } from './ayudantes';

/** Deslizar entre pestañas del portal en el celular (src/movimiento/DeslizarPestanas.tsx). */
async function entrarComoEstudiante(page: Page) {
  await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
}

/** Un gesto táctil real (eventos de toque del navegador) de (x0,y0) a (x1,y1). */
async function deslizar(
  cdp: CDPSession,
  desde: [number, number],
  hasta: [number, number],
  { pasos = 12, msPorPaso = 16, pausaFinal = 0 } = {},
) {
  const punto = (x: number, y: number) => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punto(...desde) });
  for (let i = 1; i <= pasos; i += 1) {
    const x = desde[0] + ((hasta[0] - desde[0]) * i) / pasos;
    const y = desde[1] + ((hasta[1] - desde[1]) * i) / pasos;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: punto(x, y) });
    await new Promise((r) => setTimeout(r, msPorPaso));
  }
  if (pausaFinal) await new Promise((r) => setTimeout(r, pausaFinal));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('Deslizar entre pestañas (celular)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'movil', 'El gesto es solo táctil');
    await entrarComoEstudiante(page);
  });

  test('un deslizamiento largo a la izquierda pasa a la pestaña siguiente y «Atrás» regresa', async ({ page }) => {
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    const cdp = await page.context().newCDPSession(page);
    const ancho = page.viewportSize()!.width;
    await deslizar(cdp, [ancho * 0.85, 400], [ancho * 0.1, 400]);
    await expect(page).toHaveURL(/\/inicio\/pruebas$/);
    await expect(page.getByRole('navigation', { name: 'Portal del estudiante' }).first().getByRole('link', { name: 'Pruebas' })).toHaveAttribute('aria-current', 'page');
    // Sin desborde horizontal de la página.
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(desborde).toBeLessThanOrEqual(0);
    // Pasa por el historial: Atrás vuelve a /inicio.
    await page.goBack();
    await expect(page).toHaveURL(/\/inicio$/);
  });

  test('uno corto y lento regresa a la misma pestaña', async ({ page }) => {
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    const cdp = await page.context().newCDPSession(page);
    await deslizar(cdp, [300, 400], [240, 400], { pasos: 6, msPorPaso: 80, pausaFinal: 250 });
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/inicio$/);
    const transform = await page.evaluate(() => getComputedStyle(document.querySelector('[data-pantalla]')!.parentElement!.parentElement!).transform);
    expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(transform);
  });

  test('deslizar a la derecha en la primera pestaña se queda (banda elástica)', async ({ page }) => {
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    const cdp = await page.context().newCDPSession(page);
    const ancho = page.viewportSize()!.width;
    await deslizar(cdp, [ancho * 0.1, 400], [ancho * 0.9, 400]);
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/inicio$/);
  });

  test('un gesto vertical no se toma: la página hace scroll', async ({ page }) => {
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    const cdp = await page.context().newCDPSession(page);
    await deslizar(cdp, [200, 600], [215, 150]);
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/inicio$/);
    const alto = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    if (alto > 50) expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });

  test('en el portal del docente también cambia de pestaña', async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
    await page.goto('/docente');
    await expect(page.getByRole('navigation', { name: 'Portal del docente' }).first()).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    const ancho = page.viewportSize()!.width;
    await deslizar(cdp, [ancho * 0.85, 400], [ancho * 0.1, 400]);
    await expect(page).toHaveURL(/\/docente\/intentos$/);
  });
});

test.describe('Deslizar entre pestañas (escritorio)', () => {
  test('no hace nada con el ratón ni con eventos de dedo sin pantalla táctil', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'escritorio', 'Solo escritorio');
    await entrarComoEstudiante(page);
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    await page.mouse.move(900, 500);
    await page.mouse.down();
    await page.mouse.move(100, 500, { steps: 10 });
    await page.mouse.up();
    await page.evaluate(() => {
      const el = document.querySelector('main')!;
      const base = { pointerType: 'touch', isPrimary: true, pointerId: 7, bubbles: true } as const;
      el.dispatchEvent(new PointerEvent('pointerdown', { ...base, clientX: 900, clientY: 500 }));
      el.dispatchEvent(new PointerEvent('pointermove', { ...base, clientX: 200, clientY: 500 }));
      el.dispatchEvent(new PointerEvent('pointerup', { ...base, clientX: 200, clientY: 500 }));
    });
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/inicio$/);
  });
});
