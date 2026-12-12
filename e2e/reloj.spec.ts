import { test, expect, empezarParte } from './ayudantes';

/** Reloj del examen tipo isla: pastilla negra que se expande con el detalle del tiempo. */
test.describe('Reloj tipo isla', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
    await page.goto('/examen/simulacro');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
  });

  test('es un timer negro, se expande con Enter y se cierra con Escape', async ({ page }) => {
    const reloj = page.getByRole('timer', { name: 'Tiempo restante' });
    await expect(reloj).toBeVisible();
    await expect(reloj).toContainText(/\d\d:\d\d/);

    const boton = page.getByRole('button', { name: 'Detalle del tiempo' });
    await expect(boton).toHaveAttribute('aria-expanded', 'false');
    const fondo = await boton.evaluate((el) => getComputedStyle(el.parentElement!).backgroundColor);
    expect(fondo).toBe('rgb(0, 0, 0)');

    await boton.focus();
    await page.keyboard.press('Enter');
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
    const detalle = page.locator(`[id="${await boton.getAttribute('aria-controls')}"]`);
    await expect(detalle).toBeVisible();
    await expect(detalle).toContainText('Lectura');
    await expect(detalle).toContainText('Redacción');
    await expect(detalle).toContainText('Matemáticas');
    await expect(detalle.getByText('Por responder')).toBeVisible();
    await expect(detalle.getByText('Marcadas')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(boton).toHaveAttribute('aria-expanded', 'false');
    await expect(detalle).toBeHidden();
    await expect(boton).toBeFocused();
  });

  test('se cierra al tocar fuera y las marcadas se cuentan', async ({ page }) => {
    await page.getByRole('button', { name: 'Marcar para revisar' }).click();
    const boton = page.getByRole('button', { name: 'Detalle del tiempo' });
    await boton.click();
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
    const detalle = page.locator(`[id="${await boton.getAttribute('aria-controls')}"]`);
    await expect(detalle.getByText('Marcadas').locator('xpath=..')).toContainText('1');
    await page.getByRole('main').click({ position: { x: 5, y: 200 } });
    await expect(boton).toHaveAttribute('aria-expanded', 'false');
  });

  for (const reducido of [false, true]) {
    test(`en el último minuto ${reducido ? 'no late con «reducir movimiento»' : 'late'}`, async ({ page }, info) => {
      test.skip(info.project.name === 'movil', 'Basta con escritorio');
      if (reducido) await page.emulateMedia({ reducedMotion: 'reduce' });
      // El borrador autoguardado se lee al recargar: se fija a 50 s para llegar al último minuto.
      await page.addInitScript(() => {
        for (const k of Object.keys(localStorage)) {
          if (!k.startsWith('ktest_borrador_')) continue;
          const b = JSON.parse(localStorage.getItem(k)!);
          b.segundosRestantes = 50;
          localStorage.setItem(k, JSON.stringify(b));
        }
      });
      await page.reload();
      await page.getByRole('button', { name: 'Continuar intento guardado' }).click();
      await expect(page.getByRole('timer')).toContainText(/00:[0-5]\d/);
      await expect(page.locator('header span.border-estado-alerta')).toHaveCount(reducido ? 0 : 1);
    });
  }

  test('ocultar el reloj sigue a un toque de distancia', async ({ page }) => {
    const ocultar = page.getByRole('button', { name: 'Ocultar reloj' });
    expect((await ocultar.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44);
    await ocultar.click();
    await expect(page.getByRole('timer')).toContainText('Oculto');
  });
});
