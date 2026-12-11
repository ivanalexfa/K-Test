import { test, expect, empezarParte } from './ayudantes';

/** Movimiento (lote A de la auditoría Emil): los modales abren y cierran con teclado, y respetan «reducir movimiento». */
test.describe('Movimiento de los modales', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
    await page.goto('/examen/simulacro');
    await page.getByRole('button', { name: 'Empezar examen' }).click();
    await empezarParte(page);
  });

  test('el mapa y las fórmulas abren y cierran con Escape y el foco vuelve al botón', async ({ page }) => {
    for (const [nombre, titulo] of [
      [/Mapa de preguntas/, /Mapa de preguntas/],
      [/^Fórmulas$/, /Fórmulas/],
    ] as const) {
      const disparador = page.getByRole('button', { name: nombre });
      if ((await disparador.count()) === 0) continue; // Fórmulas solo existe en Matemáticas
      await disparador.focus();
      await page.keyboard.press('Enter');
      const dialogo = page.getByRole('dialog', { name: titulo });
      await expect(dialogo).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialogo).toBeHidden();
      await expect(disparador).toBeFocused();
    }
  });

  test('con «reducir movimiento» el modal abre sin desplazamiento ni escala', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
    const dialogo = page.getByRole('dialog', { name: /Mapa de preguntas/ });
    await expect(dialogo).toBeVisible();
    const { transform, animaciones } = await dialogo.evaluate((el) => ({
      transform: getComputedStyle(el).transform,
      animaciones: el
        .getAnimations()
        .map((a) => (a as CSSTransition).transitionProperty)
        .filter(Boolean),
    }));
    expect(transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);
    expect(animaciones).not.toContain('transform');
  });

  test('sin «reducir movimiento» el modal anima su transform al abrir', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
    const dialogo = page.getByRole('dialog', { name: /Mapa de preguntas/ });
    await expect(dialogo).toBeVisible();
    const props = await dialogo.evaluate((el) =>
      el.getAnimations().map((a) => (a as CSSTransition).transitionProperty),
    );
    expect(props).toContain('transform');
  });
});
