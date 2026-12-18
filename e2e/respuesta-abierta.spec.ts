import { test, expect, empezarParte } from './ayudantes';

test.describe('Respuesta abierta simplificada y guía visual', () => {
  test('acepta formato con botones de ayuda, guía visual interactiva y cabe a 320 px', async ({
    page,
  }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
    await page.goto('/examen/sprint-m2');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);

    await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
    await page.getByRole('button', { name: /^48/ }).click();

    const campo = page.getByLabel('Tu respuesta a la pregunta 48');
    await campo.fill('2');
    await page.getByRole('button', { name: 'Insertar barra de fracción' }).click();
    await campo.pressSequentially('3');

    await expect(campo).toHaveValue('2/3');
    await expect(page.getByText(/Fracción válida · 2\/3/)).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/oscurecer círculos/i);

    const resumen = page.getByText('Cómo escribir tu respuesta (ejemplos visuales)');
    await resumen.click();

    await page.getByRole('button', { name: '2. Decimal' }).click();
    await expect(
      page.getByText('En decimales periódicos como 2/3, usa tres cifras después del punto.'),
    ).toBeVisible();

    await page.getByRole('button', { name: '3. Fracción' }).click();
    await expect(
      page.getByText('Convierte números mixtos (como 2½) a fracción impropia o decimal.'),
    ).toBeVisible();

    await page.getByRole('button', { name: '4. Reglas' }).click();
    await expect(page.getByText('Se acepta', { exact: true })).toBeVisible();
    await expect(page.getByText('No se acepta', { exact: true })).toBeVisible();

    await page.setViewportSize({ width: 320, height: 800 });
    const desborde = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(desborde).toBeLessThanOrEqual(0);
  });
});
