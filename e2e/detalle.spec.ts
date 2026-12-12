import type { CDPSession, Locator, Page } from '@playwright/test';
import { test, expect } from './ayudantes';

/**
 * Detalle progresivo de las filas (DESIGN §9, Tanda F). Escritorio: el detalle se despliega en la
 * fila al pasar el cursor o con el foco, sin mover la lista. Celular: un toque hace la acción;
 * mantener presionado abre la vista previa. Mantener presionado se simula con CDP porque
 * `page.touchscreen` solo sabe tocar.
 */
async function entrarComoEstudiante(page: Page) {
  await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
}

const filaSprint = (page: Page, nombre: RegExp): Locator =>
  page.locator('li[data-fila-detalle]').filter({ has: page.getByRole('button', { name: nombre }) });

async function centro(el: Locator) {
  const caja = await el.boundingBox();
  if (!caja) throw new Error('Sin caja');
  return { x: caja.x + caja.width / 2, y: caja.y + caja.height / 2 };
}

async function tocar(cdp: CDPSession, tipo: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) {
  await cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: p ? [p] : [] });
}

async function mantener(page: Page, el: Locator, ms = 520) {
  const cdp = await page.context().newCDPSession(page);
  await el.scrollIntoViewIfNeeded();
  const p = await centro(el);
  await tocar(cdp, 'touchStart', p);
  await page.waitForTimeout(ms);
  await tocar(cdp, 'touchEnd');
  return cdp;
}

test.describe('Detalle de las filas en escritorio', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'El cursor solo existe en escritorio');
    await entrarComoEstudiante(page);
  });

  test('pasar el cursor sube el bloque y muestra la descripción sin cambiar el tamaño de la tarjeta', async ({ page }) => {
    await page.goto('/inicio');
    const fila = filaSprint(page, /Números y operaciones/);
    const lista = fila.locator('xpath=..');
    const boton = fila.getByRole('button', { name: /Números y operaciones/ });
    const descripcion = boton.locator('span[aria-hidden="true"]').filter({ hasText: 'Recta numérica' });
    const bloque = boton.locator(':scope > span').first();
    await page.waitForTimeout(900); // termina la entrada escalonada de la lista
    await expect(descripcion).toHaveCSS('opacity', '0');
    const antes = { tarjeta: await fila.boundingBox(), lista: await lista.boundingBox(), bloque: await bloque.boundingBox() };

    await fila.hover();
    await expect(fila).toHaveAttribute('data-abierto', 'true');
    await expect(descripcion).toHaveCSS('opacity', '1');
    await expect.poll(async () => (await bloque.boundingBox())!.y).toBeLessThan(antes.bloque!.y - 20);
    const despues = { tarjeta: await fila.boundingBox(), lista: await lista.boundingBox() };
    expect(despues.tarjeta?.height).toBe(antes.tarjeta?.height);
    expect(despues.tarjeta?.width).toBe(antes.tarjeta?.width);
    expect(despues.lista?.height).toBe(antes.lista?.height);
    expect(despues.lista?.y).toBe(antes.lista?.y);

    await page.mouse.move(2, 2);
    await expect(fila).toHaveAttribute('data-abierto', 'false');
    await expect.poll(async () => (await bloque.boundingBox())!.y).toBeCloseTo(antes.bloque!.y, 0);
  });

  test('entre filas el detalle pasa al instante, sin la espera inicial', async ({ page }) => {
    await page.goto('/inicio');
    const filas = page.locator('li[data-fila-detalle]');
    await filas.nth(0).hover();
    await expect(filas.nth(0)).toHaveAttribute('data-abierto', 'true');
    await filas.nth(1).hover();
    // Con la espera de 150 ms de la primera vez, esto fallaría a los 60 ms.
    await expect(filas.nth(1)).toHaveAttribute('data-abierto', 'true', { timeout: 60 });
    await expect(filas.nth(0)).toHaveAttribute('data-abierto', 'false');
  });

  test('el foco del teclado despliega el detalle y «Ver detalle» abre la vista previa', async ({ page }) => {
    await page.goto('/inicio');
    const fila = filaSprint(page, /Números y operaciones/);
    const boton = fila.getByRole('button', { name: /Números y operaciones/ });
    await page.keyboard.press('Tab'); // pone el teclado como último dispositivo
    await boton.focus();
    await expect(fila).toHaveAttribute('data-abierto', 'true');
    await expect(boton).toHaveAccessibleDescription(/Matemáticas · 15 min/);

    await page.keyboard.press('Tab');
    const ver = fila.getByRole('button', { name: 'Ver detalle' });
    await expect(ver).toBeFocused();
    await page.keyboard.press('Enter');
    const dialogo = page.getByRole('dialog', { name: /Números y operaciones/ });
    await expect(dialogo).toBeVisible();
    await expect(dialogo).toBeFocused();
    await expect(dialogo.getByRole('button', { name: 'Empezar' })).toBeVisible();

    // El foco se queda dentro de la tarjeta.
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null)).toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
    await expect(ver).toBeFocused();
  });

  test('el detalle sigue en la descripción accesible de cada lista', async ({ page }) => {
    await page.goto('/inicio/pruebas');
    const boton = page.getByRole('button', { name: /Números y operaciones/ });
    await expect(boton).toHaveAccessibleDescription(/Matemáticas · 15 min · \d+ preguntas/);
    await page.goto('/inicio/material');
    const material = page.getByRole('list', { name: 'Materiales' }).getByRole('button').first();
    await expect(material).toHaveAccessibleDescription(/min de lectura/);
  });
});

test.describe('Detalle de las filas en celular', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Mantener presionado es del celular');
    await entrarComoEstudiante(page);
  });

  test('un toque normal sigue haciendo la acción', async ({ page }) => {
    await page.goto('/inicio');
    await page.getByRole('button', { name: /Números y operaciones/ }).tap();
    await expect(page).toHaveURL(/\/examen\/sprint-m1$/);
  });

  test('mantener presionado abre la vista previa; Escape la cierra y el foco vuelve', async ({ page }) => {
    await page.goto('/inicio');
    const fila = filaSprint(page, /Números y operaciones/);
    const boton = fila.getByRole('button', { name: /Números y operaciones/ });
    await mantener(page, boton);

    const dialogo = page.getByRole('dialog', { name: /Números y operaciones/ });
    await expect(dialogo).toBeVisible();
    await expect(dialogo).toContainText('15 min');
    await expect(dialogo.getByRole('button', { name: 'Empezar' })).toBeVisible();
    // El clic que sigue al soltar no ejecuta la acción de la fila.
    await expect(page).toHaveURL(/\/inicio$/);

    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
    await expect(boton).toBeFocused();
    await expect(page).toHaveURL(/\/inicio$/);
  });

  test('tocar afuera y deslizar hacia abajo cierran; «Empezar» de la vista previa empieza', async ({ page }) => {
    await page.goto('/inicio');
    const boton = page.getByRole('button', { name: /Números y operaciones/ });
    const dialogo = page.getByRole('dialog', { name: /Números y operaciones/ });

    await mantener(page, boton);
    await expect(dialogo).toBeVisible();
    await page.waitForTimeout(400);
    await page.touchscreen.tap(8, 8);
    await expect(dialogo).toBeHidden();

    // Deslizar hacia abajo 1:1 y soltar pasada la distancia.
    const cdp = await mantener(page, boton);
    await expect(dialogo).toBeVisible();
    await page.waitForTimeout(700);
    const t = await centro(dialogo);
    await tocar(cdp, 'touchStart', t);
    for (let dy = 20; dy <= 200; dy += 20) await tocar(cdp, 'touchMove', { x: t.x, y: t.y + dy });
    await tocar(cdp, 'touchEnd');
    await expect(dialogo).toBeHidden();
    await expect(page).toHaveURL(/\/inicio$/);

    await mantener(page, boton);
    await dialogo.getByRole('button', { name: 'Empezar' }).tap();
    await expect(page).toHaveURL(/\/examen\/sprint-m1$/);
  });

  test('un arrastre corto devuelve la vista previa a su sitio', async ({ page }) => {
    await page.goto('/inicio');
    const boton = page.getByRole('button', { name: /Números y operaciones/ });
    const dialogo = page.getByRole('dialog', { name: /Números y operaciones/ });
    const cdp = await mantener(page, boton);
    await expect(dialogo).toBeVisible();
    await page.waitForTimeout(700);
    const t = await centro(dialogo);
    await tocar(cdp, 'touchStart', t);
    for (let dy = 10; dy <= 40; dy += 10) await tocar(cdp, 'touchMove', { x: t.x, y: t.y + dy });
    await page.waitForTimeout(250); // sin velocidad al soltar
    await tocar(cdp, 'touchEnd');
    await page.waitForTimeout(600);
    await expect(dialogo).toBeVisible();
  });

  test('las filas de resultados abren su vista previa con «Ver resultado»', async ({ page }) => {
    await page.goto('/inicio/perfil');
    const fila = page.locator('tr[data-fila-detalle]').first();
    await mantener(page, fila.getByRole('link', { name: 'Ver solucionario' }));
    const dialogo = page.getByRole('dialog');
    await expect(dialogo.getByRole('link', { name: 'Ver resultado' })).toBeVisible();
    await expect(dialogo).toContainText('Tiempo');
    await dialogo.getByRole('button', { name: 'Cerrar' }).click();
    await expect(dialogo).toBeHidden();
  });
});

test.describe('Movimiento reducido', () => {
  test('la vista previa solo se funde y sigue funcionando', async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await entrarComoEstudiante(page);
    await page.goto('/inicio');
    const fila = filaSprint(page, /Números y operaciones/);
    const dialogo = page.getByRole('dialog', { name: /Números y operaciones/ });
    if (isMobile) {
      await mantener(page, fila.getByRole('button', { name: /Números y operaciones/ }));
    } else {
      await fila.hover();
      const descripcion = fila.locator('span[aria-hidden="true"]').filter({ hasText: 'Recta numérica' });
      await expect(descripcion).toHaveCSS('opacity', '1');
      // Con «reducir movimiento» el bloque no sube: solo se funde la descripción.
      const bloque = fila.getByRole('button', { name: /Números y operaciones/ }).locator(':scope > span').first();
      expect(await bloque.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
      await page.keyboard.press('Tab');
      await fila.getByRole('button', { name: 'Ver detalle' }).focus();
      await page.keyboard.press('Enter');
    }
    await expect(dialogo).toBeVisible();
    // Sin desplazamiento ni escala: la tarjeta queda en su sitio, solo cambia la opacidad.
    await expect(dialogo).toHaveCSS('opacity', '1');
    expect(await dialogo.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
  });
});

test.describe('Tarjetas centradas de sprints y material', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComoEstudiante(page);
  });

  test('en reposo van centradas, sin línea en blanco, y en una cuadrícula de 2 a 4 columnas', async ({ page }) => {
    await page.goto('/inicio/pruebas');
    await page.waitForTimeout(900);
    const celdas = page.locator('li[data-fila-detalle]');
    const n = await celdas.count();
    expect(n).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < n; i++) {
      const caja = (await celdas.nth(i).boundingBox())!;
      const boton = celdas.nth(i).locator(':scope > button, :scope > a').first();
      const bloque = (await boton.locator(':scope > span').first().boundingBox())!;
      // El bloque central queda centrado en la celda (±3 px) y mide menos que ella.
      expect(Math.abs(bloque.y + bloque.height / 2 - (caja.y + caja.height / 2)), `celda ${i}`).toBeLessThan(3);
      expect(caja.height).toBeGreaterThanOrEqual(150);
      expect(caja.width).toBeGreaterThanOrEqual(120);
    }
  });

  test('en el material, el ratón sube el bloque y muestra el resumen sin cambiar el alto', async ({ page, isMobile }) => {
    test.skip(isMobile, 'El cursor solo existe en escritorio');
    await page.goto('/inicio/material');
    await page.waitForTimeout(900);
    const celda = page.locator('li[data-fila-detalle]').first();
    const alto = (await celda.boundingBox())!.height;
    await celda.hover();
    await expect(celda).toHaveAttribute('data-abierto', 'true');
    await expect(celda.locator(':scope > button > span:nth-child(2), :scope > a > span:nth-child(2)')).toHaveCSS('opacity', '1');
    expect((await celda.boundingBox())!.height).toBe(alto);
  });
});
