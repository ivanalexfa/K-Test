import { test, expect, empezarParte } from './ayudantes';

/** Atajos de teclado del examen y panel «?». Solo en escritorio: en el celular no hay teclado. */
test.describe('Atajos de teclado', () => {
  test.skip(({ isMobile }) => isMobile, 'Los atajos son de computadora');

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
  });

  async function empezar(page: import('@playwright/test').Page) {
    await page.goto('/examen/simulacro');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
  }

  test('flechas, letras, números y R en el examen', async ({ page }) => {
    await empezar(page);
    // Sin avance automático, para leer la respuesta sin que cambie de pregunta.
    await page.evaluate(() => localStorage.setItem('ktest_avance', 'no'));
    await page.reload();
    await page.getByRole('button', { name: 'Continuar intento guardado' }).click();

    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('button', { name: /Marcar para revisar|Marcada/ })).toBeVisible();
    await page.keyboard.press('ArrowLeft');

    await page.keyboard.press('b');
    await expect(page.getByRole('radio', { name: /^B/ })).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('3');
    await expect(page.getByRole('radio', { name: /^C/ })).toHaveAttribute('aria-checked', 'true');

    await page.keyboard.press('r');
    await expect(page.getByRole('button', { name: 'Marcada para revisar' })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('r');
    await expect(page.getByRole('button', { name: 'Marcar para revisar' })).toHaveAttribute('aria-pressed', 'false');
  });

  test('Ctrl + Enter abre la confirmación de terminar y los botones muestran su atajo', async ({ page }) => {
    await empezar(page);
    await expect(page.getByRole('button', { name: /Marcar para revisar/ })).toHaveAttribute('aria-keyshortcuts', 'R');
    await expect(page.getByRole('button', { name: /Siguiente/ })).toHaveAttribute('title', /→/);
    await expect(page.getByRole('button', { name: /^Terminar$/ })).toHaveAttribute('title', /Enter/);
    await page.keyboard.press('Control+Enter');
    await expect(page.getByRole('heading', { name: '¿Terminar el examen ahora?' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: '¿Terminar el examen ahora?' })).toBeHidden();
  });

  test('«?» abre el panel con las teclas y Escape lo cierra; no se activa al escribir', async ({ page }) => {
    await page.goto('/inicio');
    await page.keyboard.press('?');
    const panel = page.getByRole('dialog', { name: 'Atajos de teclado' });
    await expect(panel).toBeVisible();
    await expect(panel.locator('kbd', { hasText: 'Enter' })).toBeVisible();
    await expect(panel.locator('kbd', { hasText: /^(⌘|Ctrl)$/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

  });

  test('en un campo de texto el atajo no se activa', async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
    await page.goto('/docente/material/nuevo');
    await page.getByLabel('Título').click();
    await page.keyboard.type('¿Qué es?');
    await expect(page.getByRole('dialog', { name: 'Atajos de teclado' })).toBeHidden();
    await expect(page.getByLabel('Título')).toHaveValue('¿Qué es?');
  });
});
