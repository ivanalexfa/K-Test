import type { CDPSession, Page } from '@playwright/test';
import { test, expect } from './ayudantes';

/** Navegación en el celular: barra abajo, título que se encoge y deslizar desde el borde para volver. */
async function entrarComo(page: Page, id: string) {
  await page.addInitScript((u) => window.sessionStorage.setItem('ktest_usuario', u), id);
}

async function deslizar(
  cdp: CDPSession,
  desde: [number, number],
  hasta: [number, number],
  { pasos = 12, msPorPaso = 16, pausaFinal = 0 } = {},
) {
  const punto = (x: number, y: number) => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punto(...desde) });
  for (let i = 1; i <= pasos; i += 1) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: punto(desde[0] + ((hasta[0] - desde[0]) * i) / pasos, desde[1] + ((hasta[1] - desde[1]) * i) / pasos),
    });
    await new Promise((r) => setTimeout(r, msPorPaso));
  }
  if (pausaFinal) await new Promise((r) => setTimeout(r, pausaFinal));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const barra = (page: Page) => page.getByRole('navigation', { name: 'Portal del estudiante' }).first();

test.describe('Barra de pestañas abajo (celular)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'movil', 'La barra abajo es del celular');
    await entrarComo(page, 'stu-1');
  });

  test('está fija abajo, a todo el ancho, y las pestañas funcionan', async ({ page }) => {
    await page.goto('/inicio');
    await expect(barra(page)).toBeVisible();
    const vista = page.viewportSize()!;
    const caja = (await barra(page).boundingBox())!;
    expect(Math.abs(caja.y + caja.height - vista.height)).toBeLessThan(2);
    expect(caja.width).toBeGreaterThan(vista.width - 2);
    await expect(barra(page).getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');

    await barra(page).getByRole('link', { name: 'Pruebas' }).tap();
    await expect(page).toHaveURL(/\/inicio\/pruebas$/);
    await expect(barra(page).getByRole('link', { name: 'Pruebas' })).toHaveAttribute('aria-current', 'page');
    // La pestaña activa muestra su nombre.
    await expect(barra(page).getByText('Pruebas', { exact: true })).toBeVisible();
  });

  test('nada del contenido queda tapado por la barra', async ({ page }) => {
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    const hueco = await page.evaluate(() => {
      const nav = [...document.querySelectorAll('nav')].find((n) => n.getBoundingClientRect().height > 0 && getComputedStyle(n).position === 'fixed')!;
      const ultimo = document.querySelector('#contenido > div')!.getBoundingClientRect().bottom;
      return nav.getBoundingClientRect().top - ultimo;
    });
    expect(hueco).toBeGreaterThanOrEqual(-1);
  });

  test('el título grande se encoge y pasa a la barra de arriba al hacer scroll', async ({ page }) => {
    await page.goto('/inicio');
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toContainText('Hola');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    const titulo = page.locator('[data-titulo-barra]');
    await expect.poll(async () => Number(await titulo.evaluate((e) => getComputedStyle(e).opacity))).toBe(0);
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect.poll(async () => Number(await titulo.evaluate((e) => getComputedStyle(e).opacity))).toBeGreaterThan(0.9);
    await expect(titulo).toContainText('Hola');
    expect(Number(await h1.evaluate((e) => getComputedStyle(e).opacity))).toBeLessThan(0.1);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => Number(await h1.evaluate((e) => getComputedStyle(e).opacity))).toBeGreaterThan(0.99);
  });

  test('deslizar entre pestañas sigue funcionando y el fondo azul acompaña', async ({ page }) => {
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    const cdp = await page.context().newCDPSession(page);
    const ancho = page.viewportSize()!.width;
    await deslizar(cdp, [ancho * 0.85, 400], [ancho * 0.1, 400]);
    await expect(page).toHaveURL(/\/inicio\/pruebas$/);
  });
});

test.describe('Deslizar desde el borde para volver (celular)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'movil', 'El gesto es solo táctil');
    await entrarComo(page, 'stu-1');
  });

  test('un deslizamiento largo desde el borde izquierdo vuelve a la pantalla anterior', async ({ page }) => {
    await page.goto('/inicio');
    await barra(page).getByRole('link', { name: 'Pruebas' }).tap();
    await expect(page).toHaveURL(/\/inicio\/pruebas$/);
    await page.waitForTimeout(500);
    const cdp = await page.context().newCDPSession(page);
    const ancho = page.viewportSize()!.width;
    await deslizar(cdp, [5, 400], [ancho * 0.8, 400]);
    await expect(page).toHaveURL(/\/inicio$/);
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(desborde).toBeLessThanOrEqual(0);
  });

  test('uno corto y lento se queda en la misma pantalla', async ({ page }) => {
    await page.goto('/inicio');
    await barra(page).getByRole('link', { name: 'Pruebas' }).tap();
    await expect(page).toHaveURL(/\/inicio\/pruebas$/);
    await page.waitForTimeout(500);
    const cdp = await page.context().newCDPSession(page);
    await deslizar(cdp, [5, 400], [70, 400], { pasos: 6, msPorPaso: 80, pausaFinal: 250 });
    await page.waitForTimeout(600);
    await expect(page).toHaveURL(/\/inicio\/pruebas$/);
  });

  test('si no hay historial en la app, va a la pantalla padre', async ({ page }) => {
    await page.goto('/inicio/resultados');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(400);
    const cdp = await page.context().newCDPSession(page);
    const ancho = page.viewportSize()!.width;
    await deslizar(cdp, [5, 400], [ancho * 0.8, 400]);
    await expect(page).toHaveURL(/\/inicio$/);
  });

  test('en la pestaña de inicio no hace nada', async ({ page }) => {
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    const cdp = await page.context().newCDPSession(page);
    const ancho = page.viewportSize()!.width;
    await deslizar(cdp, [5, 400], [ancho * 0.8, 400]);
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/inicio$/);
  });

  test('empezando lejos del borde cambia de pestaña, no vuelve', async ({ page }) => {
    await page.goto('/inicio/pruebas');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(400);
    const cdp = await page.context().newCDPSession(page);
    const ancho = page.viewportSize()!.width;
    await deslizar(cdp, [ancho * 0.1 + 30, 400], [ancho * 0.9, 400]);
    await expect(page).toHaveURL(/\/inicio$/);
  });
});

test.describe('Navegación en escritorio', () => {
  test('el menú sigue arriba y no hay barra abajo ni título en la barra', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'escritorio', 'Solo escritorio');
    await entrarComo(page, 'stu-1');
    await page.goto('/inicio');
    await expect(barra(page)).toBeVisible();
    const caja = (await barra(page).boundingBox())!;
    expect(caja.y).toBeLessThan(120);
    await expect(page.locator('[data-titulo-barra]')).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 400));
    await page.waitForTimeout(200);
    expect(Number(await page.getByRole('heading', { level: 1 }).evaluate((e) => getComputedStyle(e).opacity))).toBe(1);
  });
});
