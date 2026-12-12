import { test, expect, empezarParte, terminarAhora } from './ayudantes';

/** Pulido de diseño (auditoría 2026-12, lote A): desborde, áreas táctiles y Beneficios en táctil. */
test.describe('Pulido de diseño', () => {
  test('el inicio del estudiante no desborda en 1280, 768, 390 y 320', async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
    for (const width of [1280, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/inicio');
      await expect(page.getByRole('heading', { level: 2, name: 'Mis resultados' })).toBeVisible();
      await page.evaluate(() => document.fonts.ready); // con la fuente de respaldo el texto mide distinto
      const desbordados = await page.evaluate(() =>
        [...document.querySelectorAll('main *')]
          .filter((el) => {
            if (el.closest('.sr-only')) return false;
            const h = el as HTMLElement;
            // El texto recortado a propósito (line-clamp) se corta dentro de su caja: no se sale.
            if (getComputedStyle(h).webkitLineClamp !== 'none') return false;
            if (h.scrollWidth <= h.clientWidth + 1) return false;
            const overflow = getComputedStyle(h).overflowX;
            return overflow !== 'auto' && overflow !== 'scroll';
          })
          .map((el) => `${el.tagName}.${(el as HTMLElement).className}`.slice(0, 80)),
      );
      expect(desbordados, `Desborde a ${width}px`).toEqual([]);
    }
  });

  test('en móvil los enlaces «Ver …» tienen al menos 44 px de alto', async ({ page }, info) => {
    test.skip(info.project.name !== 'movil', 'Solo en el proyecto móvil');
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
    await page.goto('/inicio');
    for (const nombre of ['Ver todos', 'Ver perfil', 'Ver todo']) {
      const caja = await page.getByRole('link', { name: nombre, exact: true }).boundingBox();
      expect(caja?.height ?? 0, nombre).toBeGreaterThanOrEqual(44);
    }
  });

  test('en táctil los textos de Beneficios están visibles al cargar', async ({ page }, info) => {
    test.skip(info.project.name !== 'movil', 'Solo en el proyecto móvil (táctil)');
    await page.goto('/');
    await expect(page.getByText('Familiarízate con el formato')).toBeVisible();
    await expect(page.getByText('Accede a los simulacros')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Conoce la prueba' })).toHaveAttribute('aria-expanded', 'true');
  });
  test('un sprint sin respuestas dice «Aún sin nivel» y «Sin responder» no va en rojo', async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
    await page.goto('/examen/sprint-m2');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    await terminarAhora(page);
    await expect(page).toHaveURL(/\/resultados\//);
    await expect(page.getByText('Aún sin nivel')).toBeVisible();
    await expect(page.locator('ol[aria-label="Niveles de la PAA"] [aria-current="step"]')).toHaveCount(0);
    const pastilla = page.getByText(/^Sin responder · Correcta/).first();
    await expect(pastilla).toBeVisible();
    await expect(pastilla).not.toHaveClass(/estado-error/);
  });

  test('en el examen móvil el pie no repite «Pregunta N de M» a la vista, pero sí para lectores de pantalla', async ({ page }, info) => {
    test.skip(info.project.name !== 'movil', 'Solo en el proyecto móvil');
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
    await page.goto('/examen/sprint-m2');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    await expect(page.getByRole('button', { name: /Mapa de preguntas, 1\// })).toBeVisible();
    const caja = await page.locator('footer [aria-live="polite"]').boundingBox();
    expect((caja?.width ?? 0) <= 1).toBeTruthy();
  });

  test('los intentos del docente se muestran de 10 en 10 con «Ver más»', async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
    await page.goto('/docente/intentos');
    const conteo = page.getByText(/^\d+ intentos$/);
    await expect(conteo).toBeVisible();
    const total = Number((await conteo.textContent())?.match(/\d+/)?.[0] ?? 0);
    test.skip(total <= 10, 'La base de prueba tiene 10 intentos o menos');
    const filas = page.locator('tbody tr');
    await expect(filas).toHaveCount(10);
    await page.getByRole('button', { name: 'Ver más' }).click();
    await expect(filas).toHaveCount(Math.min(20, total));
  });

  test('el filtro de intentos distingue «Aún sin nivel» de Emergente y Limpiar reinicia la paginación', async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
    await page.route('**/api/bootstrap**', async (ruta) => {
      const respuesta = await ruta.fetch();
      const datos = await respuesta.json();
      const base = datos.attempts[0];
      const extras = Array.from({ length: 11 }, (_, i) => ({
        ...base,
        id: `extra-${i}`,
        userName: `Estudiante Prueba ${i + 1}`,
        scaledScore: 1150,
        answers: { 'read-1': 'B' },
        completedAt: `2026-12-0${(i % 9) + 1}T10:00:00Z`,
      }));
      const sinRespuestas = {
        ...base,
        id: 'att-sin-respuestas',
        userName: 'Intento Vacío',
        mode: 'simulacro',
        modeTitle: 'Simulacro completo PAA',
        readingCorrect: 0,
        mathCorrect: 0,
        totalCorrect: 0,
        percentage: 0,
        scaledScore: 400,
        answers: {},
        completedAt: '2026-12-10T10:00:00Z',
      };
      await ruta.fulfill({
        response: respuesta,
        json: { ...datos, attempts: [sinRespuestas, ...extras] },
      });
    });

    await page.goto('/docente/intentos');
    const filas = page.locator('tbody tr');
    await expect(filas).toHaveCount(10);
    await page.getByRole('button', { name: 'Ver más' }).click();
    await expect(filas).toHaveCount(12);

    await page.getByLabel('Desempeño').selectOption('emergente');
    await expect(page.getByText('Intento Vacío')).toHaveCount(0);

    await page.getByLabel('Desempeño').selectOption('sin');
    await expect(page.getByText('Intento Vacío')).toBeVisible();

    await page.getByRole('button', { name: 'Limpiar', exact: true }).click();
    await expect(filas).toHaveCount(10);
  });
});
