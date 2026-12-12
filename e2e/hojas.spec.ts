import type { CDPSession, Page } from '@playwright/test';
import { test, expect } from './ayudantes';

/** Hojas (src/components/Hoja.tsx): desde abajo y arrastrables en el celular, ventana centrada en escritorio. */
async function abrirHoja(page: Page) {
  await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
  await page.goto('/docente/material/nuevo');
  await page.getByLabel('Título').fill('Borrador sin guardar');
  const salir = page.getByRole('button', { name: 'Salir', exact: true });
  await salir.focus();
  await salir.click();
  const hoja = page.getByRole('dialog');
  await expect(hoja.getByRole('button', { name: 'Seguir editando' })).toBeVisible();
  await page.waitForTimeout(450); // termina de entrar
  return hoja;
}

async function arrastrarAsa(page: Page, cdp: CDPSession, dy: number, { pasos = 10, ms = 16, pausa = 0 } = {}) {
  const caja = (await page.locator('dialog[open] [data-hoja-asa]').boundingBox())!;
  const x = caja.x + caja.width / 2;
  const y0 = caja.y + 14;
  const punto = (y: number) => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punto(y0) });
  for (let i = 1; i <= pasos; i += 1) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: punto(y0 + (dy * i) / pasos) });
    await new Promise((r) => setTimeout(r, ms));
  }
  if (pausa) await new Promise((r) => setTimeout(r, pausa));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('Hojas (celular)', () => {
  test.beforeEach(async ({ page: _page }, testInfo) => {
    test.skip(testInfo.project.name !== 'movil', 'La hoja desde abajo es del celular');
  });

  test('sale desde abajo, pegada al borde, con su asa', async ({ page }) => {
    const hoja = await abrirHoja(page);
    const caja = (await hoja.boundingBox())!;
    const vista = page.viewportSize()!;
    expect(Math.abs(caja.y + caja.height - vista.height)).toBeLessThan(2);
    expect(caja.width).toBeGreaterThan(vista.width - 2);
    await expect(page.locator('dialog[open] [data-hoja-asa]')).toBeVisible();
  });

  test('arrastrarla hacia abajo la cierra y el foco vuelve al botón', async ({ page }) => {
    const hoja = await abrirHoja(page);
    const cdp = await page.context().newCDPSession(page);
    await arrastrarAsa(page, cdp, 260);
    await expect(hoja).toBeHidden();
    await expect(page.getByRole('button', { name: 'Salir', exact: true })).toBeFocused();
  });

  test('un arrastre corto y lento regresa a su lugar', async ({ page }) => {
    const hoja = await abrirHoja(page);
    const antes = (await hoja.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    await arrastrarAsa(page, cdp, 40, { pasos: 6, ms: 80, pausa: 250 });
    await page.waitForTimeout(500);
    await expect(hoja).toBeVisible();
    const despues = (await hoja.boundingBox())!;
    expect(Math.abs(despues.y - antes.y)).toBeLessThan(2);
  });

  test('sigue al dedo 1:1 mientras se arrastra', async ({ page }) => {
    await abrirHoja(page);
    const cuerpo = page.locator('dialog[open] .paa-hoja-cuerpo');
    const antes = (await cuerpo.boundingBox())!;
    const caja = (await page.locator('dialog[open] [data-hoja-asa]').boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const x = caja.x + caja.width / 2;
    const y0 = caja.y + 14;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0, id: 1 }] });
    for (let i = 1; i <= 8; i += 1) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + i * 10, id: 1 }] });
      await new Promise((r) => setTimeout(r, 16));
    }
    const durante = (await cuerpo.boundingBox())!;
    expect(durante.y - antes.y).toBeGreaterThan(55);
    expect(durante.y - antes.y).toBeLessThan(82);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  });

  test('Escape la cierra y el foco vuelve al botón', async ({ page }) => {
    const hoja = await abrirHoja(page);
    await page.keyboard.press('Escape');
    await expect(hoja).toBeHidden();
    await expect(page.getByRole('button', { name: 'Salir', exact: true })).toBeFocused();
  });

  test('el foco queda dentro de la hoja con Tab', async ({ page }) => {
    await abrirHoja(page);
    expect(await page.evaluate(() => document.activeElement?.closest('dialog') !== null)).toBe(true);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('dialog') !== null)).toBe(true);
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('dialog') !== null)).toBe(true);
  });
});

test.describe('Hojas (escritorio)', () => {
  test('sigue siendo una ventana centrada, sin asa', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'escritorio', 'Solo escritorio');
    const hoja = await abrirHoja(page);
    const caja = (await hoja.boundingBox())!;
    const vista = page.viewportSize()!;
    expect(Math.abs(caja.x + caja.width / 2 - vista.width / 2)).toBeLessThan(2);
    expect(Math.abs(caja.y + caja.height / 2 - vista.height / 2)).toBeLessThan(2);
    expect(caja.width).toBeLessThan(vista.width / 2);
    await expect(page.locator('dialog[open] [data-hoja-asa]')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(hoja).toBeHidden();
  });
});
