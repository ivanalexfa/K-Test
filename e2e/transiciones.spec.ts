import type { Page } from '@playwright/test';
import { test, expect } from './ayudantes';

/** Transiciones entre pantallas (src/movimiento/): sin errores, con foco al final, sin desborde y con «reducir movimiento». */
async function entrarComoEstudiante(page: Page) {
  await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
}

/** Mide en cada cuadro de animación lo que pasa mientras dura el cambio de pantalla. */
async function empezarAMedir(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __medidas: { ancho: number; transforms: string[] }[]; __midiendo: boolean };
    w.__medidas = [];
    w.__midiendo = true;
    const tomar = () => {
      const raiz = document.documentElement;
      w.__medidas.push({
        ancho: raiz.scrollWidth - raiz.clientWidth,
        transforms: [...document.querySelectorAll('[data-pantalla]')].map((el) => getComputedStyle(el).transform),
      });
      if (w.__midiendo) requestAnimationFrame(tomar);
    };
    requestAnimationFrame(tomar);
  });
}

async function terminarDeMedir(page: Page) {
  return page.evaluate(() => {
    const w = window as unknown as { __medidas: { ancho: number; transforms: string[] }[]; __midiendo: boolean };
    w.__midiendo = false;
    return w.__medidas;
  });
}

const sinTransform = (t: string) => t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)';

test.describe('Transiciones entre pantallas', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComoEstudiante(page);
  });

  test('entre pestañas del portal y hasta el examen termina en la pantalla nueva, con el foco en el contenido', async ({ page }) => {
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    const menu = page.getByRole('navigation', { name: 'Portal del estudiante' });

    for (const [nombre, url] of [
      ['Pruebas', /\/inicio\/pruebas$/],
      ['Material', /\/inicio\/material$/],
      ['Resultados', /\/inicio\/resultados$/],
      ['Inicio', /\/inicio$/],
    ] as const) {
      await menu.getByRole('link', { name: nombre }).click();
      await expect(page).toHaveURL(url);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // Solo queda una pantalla: la que salió ya no está en el árbol.
      await expect(page.locator('main [data-pantalla]')).toHaveCount(1);
      await expect(page.locator('#contenido')).toBeFocused();
    }

    await page.getByRole('button', { name: /Números y operaciones/ }).first().click();
    await expect(page).toHaveURL(/\/examen\//);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('[data-pantalla="examen"]')).toHaveCount(1);
  });

  test('«Atrás» del navegador vuelve a la pestaña anterior', async ({ page }) => {
    await page.goto('/inicio');
    await page.getByRole('navigation', { name: 'Portal del estudiante' }).getByRole('link', { name: 'Pruebas' }).click();
    await expect(page).toHaveURL(/\/inicio\/pruebas$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/inicio$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    await expect(page.locator('main [data-pantalla]')).toHaveCount(1);
  });

  test('el encabezado se queda quieto y la página no se desborda a los lados en un cambio lateral', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    const encabezado = page.locator('header[data-encabezado-fijo]');
    const antes = await encabezado.boundingBox();

    await empezarAMedir(page);
    await page.getByRole('navigation', { name: 'Portal del estudiante' }).getByRole('link', { name: 'Resultados' }).click();
    await expect(page).toHaveURL(/\/inicio\/resultados$/);
    await expect(page.locator('#contenido')).toBeFocused();
    const medidas = await terminarDeMedir(page);

    expect(medidas.length).toBeGreaterThan(3);
    expect(medidas.every((m) => m.ancho <= 0)).toBe(true);
    // Hubo desplazamiento de verdad en algún cuadro (la animación corrió).
    expect(medidas.some((m) => m.transforms.some((t) => !sinTransform(t)))).toBe(true);
    expect(await encabezado.boundingBox()).toEqual(antes);
  });

  test('con «reducir movimiento» ninguna pantalla se desplaza durante el cambio', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');

    await empezarAMedir(page);
    await page.getByRole('navigation', { name: 'Portal del estudiante' }).getByRole('link', { name: 'Material' }).click();
    await expect(page).toHaveURL(/\/inicio\/material$/);
    await expect(page.locator('#contenido')).toBeFocused();
    const medidas = await terminarDeMedir(page);

    expect(medidas.length).toBeGreaterThan(0);
    for (const m of medidas) {
      expect(m.transforms.every(sinTransform)).toBe(true);
      expect(m.ancho).toBeLessThanOrEqual(0);
    }
  });

  test('en el portal del docente las pestañas también cambian sin errores', async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
    await page.goto('/docente');
    const menu = page.getByRole('navigation', { name: 'Portal del docente' });
    for (const [nombre, url] of [
      ['Intentos', /\/docente\/intentos$/],
      ['Material', /\/docente\/material$/],
      ['Estudiantes', /\/docente$/],
    ] as const) {
      await menu.getByRole('link', { name: nombre }).click();
      await expect(page).toHaveURL(url);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('main [data-pantalla]')).toHaveCount(1);
    }
  });
});
