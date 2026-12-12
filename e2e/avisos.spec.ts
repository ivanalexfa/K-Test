import { test, expect } from './ayudantes';

/** Avisos que bajan desde arriba: se anuncian, se apilan, se quitan solos y se deslizan hacia arriba. */
async function publicar(page: import('@playwright/test').Page, titulo: string, _isMobile?: boolean) {
  await page.goto('/docente/material/nuevo');
  await page.getByLabel('Título').fill(titulo);
  await page.getByLabel('Tema').fill('Geometría');
  await page.getByLabel('Resumen').fill('Áreas básicas');
  await page.getByLabel('Guía para el estudiante').fill('El área es $A = \\pi r^2$');
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(page).toHaveURL(/\/docente\/material$/);
}

test.describe('Avisos', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
  });

  test('«Material publicado» baja desde arriba, se anuncia y se quita solo a los 4 s', async ({ page, isMobile }, info) => {
    await publicar(page, `Aviso e2e ${info.project.name} ${Date.now()}`, isMobile);
    const region = page.getByRole('status');
    await expect(region).toHaveAttribute('aria-live', 'polite');
    await expect(region).toHaveText('Material publicado');
    const aviso = page.locator('[data-aviso]');
    const caja = await aviso.boundingBox();
    expect(caja?.y ?? 99).toBeLessThan(40);
    await expect(aviso).toBeHidden({ timeout: 7_000 });
  });

  test('con el cursor encima no se quita (solo escritorio)', async ({ page, isMobile }, info) => {
    test.skip(isMobile, 'El cursor solo existe en escritorio');
    await publicar(page, `Pausa e2e ${info.project.name} ${Date.now()}`, isMobile);
    const aviso = page.locator('[data-aviso]');
    await aviso.hover();
    await page.waitForTimeout(4800);
    await expect(aviso).toBeVisible();
    await page.mouse.move(5, 600);
    await expect(aviso).toBeHidden({ timeout: 7_000 });
  });

  test('se desliza hacia arriba para quitarlo', async ({ page, isMobile }, info) => {
    await publicar(page, `Deslizar e2e ${info.project.name} ${Date.now()}`, isMobile);
    const aviso = page.locator('[data-aviso]');
    // Espera a que termine de bajar con su resorte: en CI, medir a medio camino arrastra desde otro punto.
    await expect(aviso).toBeVisible();
    await expect
      .poll(async () => {
        const a = (await aviso.boundingBox())!.y;
        await page.waitForTimeout(100);
        return Math.abs((await aviso.boundingBox())!.y - a);
      })
      .toBeLessThan(0.5);
    const caja = (await aviso.boundingBox())!;
    const x = caja.x + caja.width / 2;
    const y = caja.y + caja.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 30, { steps: 5 });
    await page.mouse.move(x, y - 90, { steps: 5 });
    await page.mouse.up();
    await expect(aviso).toBeHidden({ timeout: 2_000 });
  });

  test('el botón Cerrar quita el aviso', async ({ page, isMobile }, info) => {
    await publicar(page, `Cerrar e2e ${info.project.name} ${Date.now()}`, isMobile);
    await page.getByRole('button', { name: 'Cerrar aviso' }).click();
    await expect(page.locator('[data-aviso]')).toBeHidden();
  });
});
