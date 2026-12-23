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
    await page.evaluate(() => document.fonts.ready);
    const ajustePlaceholder = await campo.evaluate((el) => {
      const input = el as HTMLInputElement;
      const cs = getComputedStyle(input);
      const csPlaceholder = getComputedStyle(input, '::placeholder');
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return { textoAncho: 0, anchoDisponible: input.clientWidth };
      ctx.font = `${csPlaceholder.fontStyle} ${csPlaceholder.fontWeight} ${csPlaceholder.fontSize} ${csPlaceholder.fontFamily}`;
      const textoAncho = ctx.measureText(input.placeholder).width;
      const anchoDisponible =
        input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      return { textoAncho, anchoDisponible };
    });
    expect(ajustePlaceholder.textoAncho).toBeLessThanOrEqual(ajustePlaceholder.anchoDisponible);

    await campo.fill('2');
    await page.getByRole('button', { name: 'Insertar barra de fracción' }).click();
    await campo.pressSequentially('3');

    await expect(campo).toHaveValue('2/3');
    await expect(page.getByText('Fracción válida · 2/3', { exact: true })).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/oscurecer círculos|ejemplos visuales/i);

    const resumen = page.getByText('Cómo escribir tu respuesta');
    await resumen.click();

    await page.getByRole('button', { name: '2. Decimal' }).click();
    await expect(
      page.getByText('En decimales periódicos como 7/9, usa tres cifras después del punto.'),
    ).toBeVisible();

    await page.getByRole('button', { name: '3. Fracción' }).click();
    await expect(
      page.getByText('Convierte números mixtos (como 2½) a fracción impropia o decimal.'),
    ).toBeVisible();

    await page.getByRole('button', { name: '4. Reglas' }).click();
    await expect(page.getByText('Se acepta', { exact: true })).toBeVisible();
    await expect(page.getByText('No se acepta', { exact: true })).toBeVisible();

    await page.setViewportSize({ width: 320, height: 800 });
    const seccion = page.getByRole('region', { name: 'Área de respuesta a la pregunta 48' });
    for (const paso of ['1. Entero', '2. Decimal', '3. Fracción', '4. Reglas']) {
      await page.getByRole('button', { name: paso }).click();
      const desbordePagina = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(desbordePagina, `Desborde de página en ${paso}`).toBeLessThanOrEqual(0);

      const recortados = await seccion.evaluate((contenedor) =>
        [...contenedor.querySelectorAll('*')]
          .filter((el) => {
            if (el.closest('.sr-only')) return false;
            const h = el as HTMLElement;
            return h.scrollWidth > h.clientWidth + 1;
          })
          .map((el) => `${el.tagName}.${(el as HTMLElement).className}`.slice(0, 80)),
      );
      expect(recortados, `Texto cortado en ${paso}`).toEqual([]);
    }
  });
});
