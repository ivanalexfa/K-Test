import type { Page } from '@playwright/test';
import { test, expect } from './ayudantes';

/** Términos, privacidad y aceptación al primer ingreso. ADR general/0012. */
async function entrarComoNuevo(page: Page, sufijo: string) {
  const respuesta = await page.request.post('/api/auth/google', {
    data: { email: `nuevo.${sufijo}@gmail.com`, name: 'Aspirante Nuevo' },
  });
  const { user } = (await respuesta.json()) as { user: { id: string } };
  await page.addInitScript((u) => window.sessionStorage.setItem('ktest_usuario', u), user.id);
}

test.describe('Aceptación al primer ingreso', () => {
  test('sin aceptar no se usa la plataforma, y solo se pide una vez', async ({ page }, info) => {
    await entrarComoNuevo(page, `${info.project.name}-${Date.now()}`);
    await page.goto('/inicio/pruebas');
    await expect(page.getByRole('heading', { level: 1, name: 'Antes de empezar' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Portal del estudiante' })).toHaveCount(0);

    const terminos = page.getByRole('checkbox', { name: /Acepto los/ });
    const edad = page.getByRole('radio', { name: 'Tengo 18 años o más.' });
    await expect(terminos).not.toBeChecked();
    await expect(edad).not.toBeChecked();
    await expect(page.getByRole('radio', { name: /Tengo menos de 18/ })).not.toBeChecked();

    await page.getByRole('button', { name: 'Aceptar y continuar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Marca la casilla y elige tu edad para continuar.');
    await terminos.check();
    await page.getByRole('button', { name: 'Aceptar y continuar' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Antes de empezar' })).toBeVisible();

    await edad.check();
    await page.getByRole('button', { name: 'Aceptar y continuar' }).click();
    await expect(page.getByRole('navigation', { name: 'Portal del estudiante' }).first()).toBeVisible();

    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Portal del estudiante' }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Antes de empezar' })).toHaveCount(0);
  });
});

test.describe('No aceptar', () => {
  test('«No acepto» borra la cuenta recién creada y vuelve a la página de inicio', async ({ page }, info) => {
    await entrarComoNuevo(page, `rechazo-${info.project.name}-${Date.now()}`);
    await page.goto('/inicio');
    await page.getByRole('button', { name: 'No acepto' }).click();
    await expect(page).toHaveURL(/\/$/);
    expect((await page.request.get('/api/me/export')).status()).toBe(401);
  });
});

test.describe('Documentos legales', () => {
  for (const [ruta, titulo] of [
    ['/privacidad', 'Política de privacidad'],
    ['/terminos', 'Términos del servicio'],
  ]) {
    test(`${ruta} es pública y cabe a 320 px`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
      await expect(page).toHaveTitle(`${titulo} · K-Test`);
      await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    });
  }

  test('se llega desde el pie de la página de inicio y desde la entrada', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Política de privacidad' }).click();
    await expect(page).toHaveURL(/\/privacidad$/);
    await page.goto('/entrar');
    await page.getByRole('link', { name: 'Términos del servicio' }).click();
    await expect(page).toHaveURL(/\/terminos$/);
  });
});
