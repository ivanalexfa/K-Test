import type { Page } from '@playwright/test';
import { test, expect, empezarParte, terminarAhora } from './ayudantes';

/**
 * Rutas de K-test (ADR general/0005). La sesión se simula con los usuarios demo de la
 * base temporal de e2e (stu-1, estudiante con cohorte; tch-1, docente), guardando su id
 * en sessionStorage como hace SesionProvider al entrar con Google o Microsoft.
 */
async function entrarComo(page: Page, usuarioId: string) {
  await page.addInitScript((id) => {
    window.sessionStorage.setItem('ktest_usuario', id);
  }, usuarioId);
}

test.describe('Rutas sin sesión', () => {
  test('cada pantalla pública tiene su título', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('K-Test · Práctica PAA · Key Institute');
    await page.goto('/entrar');
    await expect(page).toHaveTitle('Entrar · K-Test');
  });

  test('una ruta interna manda al acceso', async ({ page }) => {
    await page.goto('/inicio/material');
    await expect(page).toHaveURL(/\/entrar$/);
    await expect(page.getByText('Continuar con Google')).toBeVisible();
  });

  test('una ruta que no existe muestra la 404 y lleva al inicio', async ({ page }) => {
    await page.goto('/no-existe');
    await expect(page).toHaveURL(/\/no-existe$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Esta página no existe' })).toBeVisible();
    await expect(page).toHaveTitle('Página no encontrada · K-Test');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await page.getByRole('link', { name: 'Ir al inicio' }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe('Estudiante', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComo(page, 'stu-1');
  });

  test('cada pantalla del portal tiene su título', async ({ page }) => {
    await page.goto('/inicio');
    await expect(page).toHaveTitle('Inicio · K-Test');
    await page.goto('/inicio/resultados');
    await expect(page).toHaveTitle('Mis resultados · K-Test');
  });

  test('el acceso con sesión lleva a su inicio', async ({ page }) => {
    await page.goto('/entrar');
    await expect(page).toHaveURL(/\/inicio$/);
  });

  test('cada pestaña tiene su URL y «Atrás» vuelve a la anterior', async ({ page }) => {
    await page.goto('/inicio/pruebas');
    const menu = page.getByRole('navigation', { name: 'Portal del estudiante' });
    await menu.getByRole('link', { name: 'Material' }).click();
    await expect(page).toHaveURL(/\/inicio\/material$/);

    await menu.getByRole('link', { name: 'Resultados' }).click();
    await expect(page).toHaveURL(/\/inicio\/resultados$/);

    await page.goBack();
    await expect(page).toHaveURL(/\/inicio\/material$/);
  });

  test('recargar no cierra la sesión', async ({ page }) => {
    await page.goto('/inicio/material');
    await page.reload();
    await expect(page).toHaveURL(/\/inicio\/material$/);
  });

  test('el simulacro abre /examen/simulacro y al recargar pide empezarlo de nuevo', async ({ page }) => {
    await page.goto('/inicio/pruebas');
    await page.getByRole('button', { name: 'Empezar simulacro' }).click();
    await expect(page).toHaveURL(/\/examen\/simulacro$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Lectura' })).toBeVisible();
    await empezarParte(page);

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Simulacro completo PAA' })).toBeVisible();
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
  });

  test('al recargar durante un examen permite continuar el intento guardado con sus respuestas', async ({ page }) => {
    await page.goto('/examen/sprint-r1');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    await page.getByRole('radio').first().click();
    await expect
      .poll(() => page.locator('[data-numero-pregunta]').getAttribute('data-numero-pregunta'))
      .toBe('redaccion-2');

    await page.reload();
    await expect(page.getByText(/1 pregunta respondida/)).toBeVisible();
    await page.getByRole('button', { name: 'Continuar intento guardado' }).click();

    await expect(page.getByRole('button', { name: /Siguiente/ })).toBeVisible();
    await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
    await expect(page.getByText(/1 de \d+ respondidas/)).toBeVisible();
  });

  test('al entregar un sprint abre /resultados/<id> y vuelve a sus resultados', async ({ page }) => {
    await page.goto('/examen/sprint-r1');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    await page.getByRole('radio').first().click();
    await page.getByRole('button', { name: /Siguiente/ }).click();
    await page.getByRole('radio').first().click();
    await terminarAhora(page);

    await expect(page).toHaveURL(/\/resultados\/att-[\w-]+$/);
    await page.getByRole('button', { name: 'Volver a mis resultados' }).click();
    await expect(page).toHaveURL(/\/inicio\/resultados$/);
  });

  test('la 404 con sesión lleva a su inicio', async ({ page }) => {
    await page.goto('/no-existe');
    await page.getByRole('link', { name: 'Volver a mi inicio' }).click();
    await expect(page).toHaveURL(/\/inicio$/);
  });

  test('no puede entrar al portal del docente', async ({ page }) => {
    await page.goto('/docente');
    await expect(page).toHaveURL(/\/inicio$/);
  });
});

test.describe('Docente', () => {
  test('entra a /docente y no al portal del estudiante', async ({ page }) => {
    await entrarComo(page, 'tch-1');
    await page.goto('/inicio/pruebas');
    await expect(page).toHaveURL(/\/docente$/);
    await expect(page).toHaveTitle('Estudiantes · K-Test');
  });
});
