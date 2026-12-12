import type { Page } from '@playwright/test';
import { test, expect } from './ayudantes';

/** Descargar y borrar los datos (ADR general/0013). Cada prueba usa una cuenta nueva. */
async function crearEstudiante(page: Page, sufijo: string) {
  const correo = `datos.${sufijo}@gmail.com`;
  const respuesta = await page.request.post('/api/auth/google', { data: { email: correo, name: 'Aspirante Datos' } });
  const { user } = (await respuesta.json()) as { user: { id: string } };
  await page.request.post('/api/consent', {
    data: { version: '2026-12-12', acepta: true, mayorOConPermiso: true },
  });
  return user.id;
}

const entrarComo = (page: Page, id: string) =>
  page.addInitScript((u) => {
    // Solo la primera vez: después de borrar la cuenta no se vuelve a entrar.
    if (!window.localStorage.getItem('prueba_entro')) {
      window.localStorage.setItem('prueba_entro', '1');
      window.sessionStorage.setItem('ktest_usuario', u);
    }
  }, id);

test.describe('Tus datos', () => {
  test('el estudiante descarga sus datos y borra su cuenta', async ({ page }, info) => {
    const id = await crearEstudiante(page, `${info.project.name}-${Date.now()}`);
    await entrarComo(page, id);
    await page.goto('/inicio/perfil');

    const descarga = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar mis datos' }).click();
    expect((await descarga).suggestedFilename()).toBe('mis-datos-k-test.json');

    await page.getByRole('button', { name: 'Borrar mi cuenta' }).click();
    const dialogo = page.getByRole('dialog', { name: '¿Borrar tu cuenta?' });
    await expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialogo).toBeHidden();

    await page.getByRole('button', { name: 'Borrar mi cuenta' }).click();
    await dialogo.getByRole('button', { name: 'Borrar para siempre' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1, name: /Practica y prepárate/ })).toBeVisible();
    await page.goto('/inicio/perfil');
    await expect(page).toHaveURL(/\/entrar$/);
  });

  test('el docente elimina a un estudiante desde su ficha', async ({ page }, info) => {
    const id = await crearEstudiante(page, `doc-${info.project.name}-${Date.now()}`);
    await page.context().clearCookies();
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
    await page.goto(`/docente/estudiantes/${id}`);
    await page.getByRole('button', { name: 'Eliminar estudiante' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Eliminar para siempre' }).click();
    await expect(page).toHaveURL(/\/docente$/);
    await page.goto(`/docente/estudiantes/${id}`);
    await expect(page).toHaveURL(/\/docente$/);
  });
});
