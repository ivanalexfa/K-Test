import type { Page } from '@playwright/test';
import { test, expect, empezarParte, terminarAhora } from './ayudantes';

/** Simulacro con las pruebas de Key (ADR examen/0003, 0004 y 0007). */
async function entrarComoEstudiante(page: Page) {
  await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
}

/** Pasa una parte completa hasta su última pregunta y la cierra. */
async function cerrarParte(page: Page, titulo: string, siguiente: string) {
  await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
  await page.getByRole('button', { name: 'Terminar esta parte' }).click();
  await expect(page.getByRole('heading', { name: `¿Terminar ${titulo}?` })).toBeVisible();
  await page.getByRole('button', { name: `Pasar a ${siguiente}` }).click();
}

test.describe('Simulacro de la PAA', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComoEstudiante(page);
  });

  test('tiene las tres partes de la prueba, en orden, con su tiempo y sus ejercicios', async ({ page }) => {
    await page.goto('/examen/simulacro');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();

    for (const [titulo, minutos, ejercicios, siguiente] of [
      ['Lectura', '50 min', '45', 'Redacción'],
      ['Redacción', '30 min', '25', 'Matemáticas'],
    ] as const) {
      await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
      await expect(page.getByText(minutos, { exact: true })).toBeVisible();
      await expect(page.getByText(ejercicios, { exact: true })).toBeVisible();
      await empezarParte(page);
      await cerrarParte(page, titulo, siguiente);
    }
    await expect(page.getByRole('heading', { level: 1, name: 'Matemáticas' })).toBeVisible();
    await expect(page.getByText('60 min', { exact: true })).toBeVisible();
    await expect(page.getByText('55', { exact: true })).toBeVisible();
  });

  test('Matemáticas no hace scroll de la página y «Marcar» siempre está a la vista', async ({ page }) => {
    await page.goto('/examen/sprint-m4');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);

    for (let i = 0; i < 4; i++) {
      const alto = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      expect(alto, `pregunta ${i + 1}`).toBeLessThanOrEqual(0);
      await expect(page.getByRole('button', { name: 'Marcar para revisar' })).toBeInViewport();
      await page.getByRole('button', { name: /Siguiente/ }).click();
    }

    await page.getByRole('button', { name: 'Marcar para revisar' }).click();
    await expect(page.getByRole('button', { name: 'Marcada para revisar' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
    await expect(page.getByText(/1 marcada para revisar/)).toBeVisible();
  });

  test('la respuesta abierta acepta fracciones y se califica', async ({ page }) => {
    await page.goto('/examen/sprint-m2');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    // La pregunta 48 (dos dados que suman 4) es la décima del sprint de datos y probabilidad.
    await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
    await page.getByRole('button', { name: /^48/ }).click();
    const campo = page.getByLabel('Tu respuesta a la pregunta 48');
    await campo.fill('1/12');
    await expect(campo).toHaveValue('1/12');
    await terminarAhora(page);

    await expect(page).toHaveURL(/\/resultados\//);
    await expect(page.getByText('Correcta (1/12)')).toBeVisible();
    await expect(page.getByText('Nivel estimado del tema')).toBeVisible();
  });

  test('«Terminar examen» pide confirmación aunque falten preguntas y muestra el nivel', async ({ page }) => {
    await page.goto('/examen/simulacro');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    await page.getByRole('radio').nth(1).click();

    await page.getByRole('button', { name: /^Terminar( examen)?$/ }).click();
    await expect(page.getByRole('heading', { name: '¿Terminar el examen ahora?' })).toBeVisible();
    await expect(page.getByText('1 de 125')).toBeVisible();
    await page.getByRole('button', { name: 'Volver al examen' }).click();
    await expect(page.getByRole('button', { name: /Siguiente/ })).toBeVisible();

    await terminarAhora(page);
    await expect(page).toHaveURL(/\/resultados\//);
    await expect(page.getByText('Tu puntaje', { exact: true })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Niveles de la PAA' }).locator('[aria-current="step"]')).toContainText(
      'Emergente',
    );
  });
});

test.describe('Menos clics al responder (ADR examen/0005)', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComoEstudiante(page);
    await page.goto('/examen/sprint-m1');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
  });

  const numero = (page: Page) => page.locator('[data-numero-pregunta]').getAttribute('data-numero-pregunta');

  test('al responder pasa sola a la siguiente; al cambiar una respuesta se queda', async ({ page }) => {
    await page.getByRole('radio').nth(1).click();
    await expect.poll(() => numero(page)).toBe('matematicas-key2-2');

    await page.getByRole('button', { name: /Anterior/ }).click();
    await expect.poll(() => numero(page)).toBe('matematicas-key2-1');
    await expect(page.getByRole('radio').nth(1)).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('radio').nth(2).click();
    await page.waitForTimeout(600);
    expect(await numero(page)).toBe('matematicas-key2-1');
  });

  test('con el teclado: A–D responde y las flechas cambian de pregunta', async ({ page, isMobile }) => {
    test.skip(isMobile, 'El teclado se prueba en escritorio');
    await page.keyboard.press('c');
    await expect.poll(() => numero(page)).toBe('matematicas-key2-2');
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => numero(page)).toBe('matematicas-key2-1');
    await expect(page.getByRole('radio').nth(2)).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => numero(page)).toBe('matematicas-key2-2');
  });

  test('el avance automático se puede apagar desde el mapa', async ({ page }) => {
    await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
    const interruptor = page.getByRole('switch', { name: 'Avanzar al responder' });
    await expect(interruptor).toHaveAttribute('aria-checked', 'true');
    await interruptor.click();
    await expect(interruptor).toHaveAttribute('aria-checked', 'false');
    await page.keyboard.press('Escape');

    await page.getByRole('radio').first().click();
    await page.waitForTimeout(600);
    expect(await numero(page)).toBe('matematicas-key2-1');
  });
});
