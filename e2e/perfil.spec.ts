import type { Page } from '@playwright/test';
import { test, expect } from './ayudantes';

/** Perfil del estudiante (/inicio/perfil). ADR estudiante/0002. */
async function entrarComo(page: Page, id: string) {
  await page.addInitScript((u) => window.sessionStorage.setItem('ktest_usuario', u), id);
}

test.describe('Perfil', () => {
  test('el menú dice «Perfil» y /inicio/resultados redirige al perfil', async ({ page }) => {
    await entrarComo(page, 'stu-1');
    await page.goto('/inicio/resultados');
    await expect(page).toHaveURL(/\/inicio\/perfil$/);
    await expect(page).toHaveTitle('Perfil · K-Test');
    await expect(page.getByRole('heading', { level: 1, name: 'Perfil' })).toBeVisible();
    const perfil = page.getByRole('navigation', { name: 'Portal del estudiante' }).getByRole('link', { name: 'Perfil' }).first();
    await expect(perfil).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('link', { name: 'Resultados', exact: true })).toHaveCount(0);
  });

  test('con datos: cabecera, cuatro cifras, ruta de niveles e historial', async ({ page }) => {
    await entrarComo(page, 'stu-1');
    await page.goto('/inicio/perfil');
    await expect(page.getByRole('main').getByText('Sofía Martínez')).toBeVisible();
    await expect(page.locator('[data-nivel-perfil]')).toHaveText(/^(Emergente|En desarrollo|Satisfactorio|Competente) · \d+ puntos$/);

    const datos = page.getByRole('list', { name: 'Tus datos' }).or(page.locator('dl[aria-label="Tus datos"]'));
    for (const etiqueta of ['Puntaje máximo', 'Último puntaje', 'Nivel máximo', 'Pruebas hechas']) {
      await expect(datos.getByText(etiqueta, { exact: true })).toBeVisible();
    }
    // Las cifras ruedan hasta su valor: al terminar, ninguna queda en 0.
    await expect(datos.locator('dd').nth(0)).not.toHaveText('0');
    await expect(datos.locator('dd').nth(3)).not.toHaveText('0');

    const ruta = page.getByRole('list', { name: 'Ruta de niveles' });
    await expect(ruta.getByRole('listitem')).toHaveCount(4);
    await expect(ruta.locator('[aria-current="step"]')).toHaveCount(1);
    await expect(page.getByText(/^(Te faltan \d+ puntos? para|Llegaste a la meta)/)).toBeVisible();

    await expect(page.getByRole('table', { name: 'Historial de intentos' })).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Apariencia' })).toBeVisible();
  });

  test('sin intentos: «Aún sin nivel», rayas en las cifras y la ruta sin nivel actual', async ({ page }) => {
    await entrarComo(page, 'stu-4');
    await page.goto('/inicio/perfil');
    await expect(page.locator('[data-nivel-perfil]')).toHaveText('Aún sin nivel');
    await expect(page.getByText('Haz un simulacro para ver tu nivel.')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Ruta de niveles' }).locator('[aria-current="step"]')).toHaveCount(0);
    await expect(page.getByText('Haz un simulacro para empezar tu línea de puntajes.')).toBeVisible();
    await expect(page.getByText('Todavía no tienes resultados.')).toBeVisible();
  });

  test('con «reducir movimiento» la ruta aparece ya llena, sin animar', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await entrarComo(page, 'stu-1');
    await page.goto('/inicio/perfil');
    const relleno = page.locator('ol[aria-label="Ruta de niveles"]').locator('xpath=preceding-sibling::span[1]/span');
    const items = page.getByRole('list', { name: 'Ruta de niveles' }).getByRole('listitem');
    const indice = await items.evaluateAll((els) => els.findIndex((e) => e.getAttribute('aria-current') === 'step'));
    // El relleno ya está en su sitio (nivel / 3), sin pasar por scaleX(0) ni valores intermedios.
    // En Competente el relleno llega a scaleX(1), que se escribe «none». Se espera a que Motion termine de cargar.
    const esperado = indice === 3 ? 'none' : `scaleX(${indice <= 0 ? 0 : indice / 3})`;
    await expect
      .poll(() => relleno.evaluate((el) => (el as HTMLElement).style.transform))
      .toContain(esperado);
  });

  test('el inicio muestra solo tu nivel y el enlace «Ver perfil», sin los cuatro rangos', async ({ page }) => {
    await entrarComo(page, 'stu-1');
    await page.goto('/inicio');
    await expect(page.locator('[data-nivel-inicio]')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Niveles de la PAA' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Ver perfil' }).click();
    await expect(page).toHaveURL(/\/inicio\/perfil$/);
  });

  test('a 320 px nada se sale', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await entrarComo(page, 'stu-1');
    await page.goto('/inicio/perfil');
    await expect(page.getByRole('heading', { level: 1, name: 'Perfil' })).toBeVisible();
    const problemas = await page.evaluate(() => ({
      desborde: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      fuera: [...document.querySelectorAll('main a, main button, main li, main p, main dt, main dd, main svg, main th, main td')].filter((e) => {
        if (e.closest('.sr-only')) return false;
        const r = e.getBoundingClientRect();
        return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
      }).length,
    }));
    expect(problemas).toEqual({ desborde: 0, fuera: 0 });
  });
});
