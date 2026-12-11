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

  test.describe('Pestañas con ícono', () => {
    const NOMBRES = ['Inicio', 'Pruebas', 'Material', 'Resultados'];

    test('cada pestaña tiene nombre accesible, la activa muestra su nombre y la inactiva lo muestra al enfocarla', async ({ page }) => {
      await page.goto('/inicio');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
      const menu = page.getByRole('navigation', { name: 'Portal del estudiante' });
      for (const nombre of NOMBRES) await expect(menu.getByRole('link', { name: nombre })).toBeVisible();

      const activa = menu.getByRole('link', { name: 'Inicio' });
      await expect(activa).toHaveAttribute('aria-current', 'page');
      await expect(activa.locator('span', { hasText: 'Inicio' })).toBeVisible();
      // Las inactivas no muestran su nombre ni tienen etiqueta flotante todavía.
      await expect(menu.getByRole('link', { name: 'Pruebas' }).locator('span', { hasText: 'Pruebas' })).toHaveCount(0);
      await expect(menu.locator('[aria-hidden="true"]', { hasText: 'Pruebas' })).toHaveCount(0);

      await page.keyboard.press('Tab'); // enlace «Saltar al contenido»
      await menu.getByRole('link', { name: 'Pruebas' }).focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(menu.getByRole('link', { name: 'Pruebas' })).toBeFocused();
      const etiqueta = menu.locator('[aria-hidden="true"]', { hasText: 'Pruebas' });
      await expect(etiqueta).toBeVisible();
      await page.keyboard.press('Tab');
      await expect(etiqueta).toHaveCount(0);
      await expect(menu.locator('[aria-hidden="true"]', { hasText: 'Material' })).toBeVisible();
    });

    test('al cambiar de pestaña la nueva activa muestra su nombre', async ({ page }) => {
      await page.goto('/inicio');
      const menu = page.getByRole('navigation', { name: 'Portal del estudiante' });
      await menu.getByRole('link', { name: 'Material' }).click();
      await expect(page).toHaveURL(/\/inicio\/material$/);
      const nueva = menu.getByRole('link', { name: 'Material' });
      await expect(nueva).toHaveAttribute('aria-current', 'page');
      await expect(nueva.locator('span', { hasText: 'Material' })).toBeVisible();
      await expect(menu.getByRole('link', { name: 'Inicio' }).locator('span', { hasText: 'Inicio' })).toHaveCount(0);
    });

    for (const [vista, ancho] of [['320 px', 320], ['390 px', 390], ['1280 px', 1280]] as const) {
      test(`a ${vista} el encabezado no se desborda y las pestañas miden 44 px o más`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: 800 });
        await page.goto('/inicio');
        await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
        for (const ruta of ['Inicio', 'Resultados', 'Pruebas']) {
          const menu = page.getByRole('navigation', { name: 'Portal del estudiante' });
          await menu.getByRole('link', { name: ruta }).click();
          await expect(menu.getByRole('link', { name: ruta })).toHaveAttribute('aria-current', 'page');
          await page.waitForTimeout(700); // deja que termine el resorte del ancho
          const sobra = await page.evaluate(() => {
            const raiz = document.documentElement;
            const h = document.querySelector('header[data-encabezado-fijo]') as HTMLElement;
            const nav = [...h.querySelectorAll('nav')].find((n) => n.offsetParent !== null) as HTMLElement;
            return { pagina: raiz.scrollWidth - raiz.clientWidth, encabezado: h.scrollWidth - h.clientWidth, nav: nav.scrollWidth - nav.clientWidth };
          });
          expect(sobra.pagina).toBeLessThanOrEqual(0);
          expect(sobra.encabezado).toBeLessThanOrEqual(0);
          expect(sobra.nav).toBeLessThanOrEqual(0);
          for (const nombre of NOMBRES) {
            const caja = await page.getByRole('navigation', { name: 'Portal del estudiante' }).getByRole('link', { name: nombre }).boundingBox();
            expect(caja!.height).toBeGreaterThanOrEqual(44);
            expect(caja!.width).toBeGreaterThanOrEqual(44);
          }
        }
      });
    }

    test('el portal del docente también tiene pestañas con nombre accesible', async ({ page }) => {
      await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
      await page.goto('/docente');
      const menu = page.getByRole('navigation', { name: 'Portal del docente' });
      for (const nombre of ['Estudiantes', 'Intentos', 'Material']) await expect(menu.getByRole('link', { name: nombre })).toBeVisible();
      await expect(menu.getByRole('link', { name: 'Estudiantes' })).toHaveAttribute('aria-current', 'page');
    });
  });
});
