import { test as sinVigilancia, expect as esperar, type Page } from '@playwright/test';
import { test, expect, empezarParte, terminarAhora, esperarPantallaLista, esperarAvisoSalidaListo } from './ayudantes';

/**
 * Calidad (inventario de las otras skills de diseño): fallos que antes eran silenciosos ahora se
 * ven, el solucionario no depende solo del color, el examen tiene su h1 y los botones se tocan bien.
 * Las pruebas de fallo simulan al servidor con page.route y usan `test` sin vigilancia: esa
 * vigilancia, a propósito, falla ante un 5xx.
 */
const entrarComo = (page: Page, id: string) =>
  page.addInitScript((u) => window.sessionStorage.setItem('ktest_usuario', u), id);

sinVigilancia.describe('Fallos del servidor se ven', () => {
  sinVigilancia('si falla guardar el intento, el resultado avisa que no se guardó', async ({ page }) => {
    await entrarComo(page, 'stu-1');
    await page.route('**/api/attempts', (ruta) =>
      ruta.request().method() === 'POST'
        ? ruta.fulfill({ status: 500, json: { error: 'falla simulada' } })
        : ruta.continue(),
    );
    await page.goto('/examen/sprint-m1');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    await page.getByRole('radio').first().click();
    await terminarAhora(page);

    await esperar(page).toHaveURL(/\/resultados\/ultimo$/);
    await esperar(page.getByText('No pudimos guardar este resultado.')).toBeVisible();
    await esperar(page.getByRole('heading', { level: 2, name: 'Solucionario' })).toBeVisible();
  });

  sinVigilancia('si falla la carga de la sesión, se avisa y no se manda al acceso', async ({ page }) => {
    await entrarComo(page, 'stu-1');
    await page.route('**/api/bootstrap**', (ruta) => ruta.fulfill({ status: 500, json: { error: 'falla simulada' } }));
    await page.goto('/inicio');

    await esperar(page.getByRole('heading', { level: 1, name: 'No pudimos cargar K-Test' })).toBeVisible();
    await esperar(page.getByRole('alert')).toContainText('Revisa tu conexión');
    await esperar(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    await esperar(page).toHaveURL(/\/inicio$/);
  });

  sinVigilancia('si falla publicar material, se avisa y se conserva lo escrito', async ({ page }) => {
    await entrarComo(page, 'tch-1');
    await page.route('**/api/materials', (ruta) =>
      ruta.request().method() === 'POST'
        ? ruta.fulfill({ status: 500, json: { error: 'falla simulada' } })
        : ruta.continue(),
    );
    await page.goto('/docente/material/nuevo');
    await page.getByLabel('Título').fill('Guía que no se publica');
    await page.getByLabel('Tema').fill('Geometría');
    await page.getByLabel('Resumen').fill('Áreas básicas');
    await page.getByLabel('Guía para el estudiante').fill('El área es $A = \\pi r^2$');
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();

    await esperar(page.getByRole('alert')).toContainText('No se pudo publicar');
    await esperar(page).toHaveURL(/\/docente\/material\/nuevo$/);
    await esperar(page.getByLabel('Título')).toHaveValue('Guía que no se publica');
    await esperar(page.getByRole('button', { name: 'Publicar', exact: true })).toBeEnabled();
  });
});

test.describe('Salir del formulario con cambios sin guardar', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComo(page, 'tch-1');
    await page.goto('/docente/material/nuevo');
    await esperarPantallaLista(page);
    await page.getByLabel('Título').fill('Borrador sin guardar');
    await esperarAvisoSalidaListo(page);
  });

  test('un enlace del menú pregunta; «Seguir editando» se queda y «Salir sin guardar» navega', async ({ page }) => {
    await page.getByRole('navigation').getByRole('link', { name: 'Estudiantes' }).first().click({ force: true });
    const dialogo = page.getByRole('dialog');
    await expect(dialogo.getByRole('button', { name: 'Salir sin guardar' })).toBeVisible();
    await dialogo.getByRole('button', { name: 'Seguir editando' }).click();
    await expect(page).toHaveURL(/\/docente\/material\/nuevo$/);
    await expect(page.getByLabel('Título')).toHaveValue('Borrador sin guardar');
    // El diálogo termina de cerrarse y la protección se vuelve a armar antes del segundo intento.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await esperarAvisoSalidaListo(page);

    await page.getByRole('navigation').getByRole('link', { name: 'Estudiantes' }).first().click({ force: true });
    await page.getByRole('dialog').getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page).not.toHaveURL(/\/material\/nuevo/);
  });

  test('el botón Atrás del navegador también pregunta', async ({ page }) => {
    // Se llega al formulario desde la lista, para que Atrás tenga a dónde volver dentro de la app.
    await page.goto('/docente/material');
    await page.getByRole('link', { name: 'Publicar material' }).first().click();
    await esperarPantallaLista(page);
    await page.getByLabel('Título').fill('Borrador sin guardar');
    await esperarAvisoSalidaListo(page);
    await page.goBack();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Seguir editando' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Seguir editando' }).click();
    await expect(page).toHaveURL(/\/docente\/material\/nuevo$/);
    await esperarAvisoSalidaListo(page);
    await page.goBack();
    await page.getByRole('dialog').getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page).toHaveURL(/\/docente\/material$/);
  });

  test('«Salir» de la sesión también pregunta', async ({ page }) => {
    await page.getByRole('button', { name: 'Salir', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Salir sin guardar' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page).toHaveURL(/\/entrar/);
  });
});

test.describe('Solucionario y examen', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComo(page, 'stu-1');
  });

  test('el solucionario marca «Correcta» y «Tu respuesta» con texto, no solo con color', async ({ page }) => {
    await page.goto('/examen/sprint-m1');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    await page.getByRole('radio').first().click();
    await terminarAhora(page);

    await expect(page).toHaveURL(/\/resultados\//);
    const primera = page.locator('article').first();
    await expect(primera.getByText('Tu respuesta')).toHaveCount(1);
    await expect(primera.locator('.grid').getByText(/Correcta/)).toHaveCount(1);
  });

  test('la pantalla del examen tiene un h1 con el número de la pregunta', async ({ page }) => {
    await page.goto('/examen/sprint-m1');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveCount(1);
    await expect(h1).toContainText(/Pregunta \d+/);
  });
});

test.describe('Áreas táctiles de 44 px en celular', () => {
  const alto = async (loc: import('@playwright/test').Locator) => (await loc.first().boundingBox())?.height ?? 0;

  const soloCelular = (info: import('@playwright/test').TestInfo) =>
    test.skip(info.project.name !== 'movil', 'Solo se mide en celular');

  test('Salir, Volver al inicio y Ocultar reloj', async ({ page }, info) => {
    soloCelular(info);
    await page.goto('/entrar');
    expect(await alto(page.getByRole('link', { name: 'Volver al inicio' }))).toBeGreaterThanOrEqual(44);

    await entrarComo(page, 'stu-1');
    await page.goto('/inicio');
    expect(await alto(page.getByRole('button', { name: 'Salir' }))).toBeGreaterThanOrEqual(44);

    await page.goto('/examen/sprint-m1');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    const reloj = page.getByRole('button', { name: 'Ocultar reloj' });
    expect(await alto(reloj)).toBeGreaterThanOrEqual(44);
    expect((await reloj.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(await alto(page.getByRole('button', { name: 'Terminar', exact: true }))).toBeGreaterThanOrEqual(44);
  });

  test('Ver solucionario, Ver ficha, Todos los estudiantes, Editar información y Material', async ({ page }, info) => {
    soloCelular(info);
    await entrarComo(page, 'tch-1');
    await page.goto('/docente');
    const verFicha = page.getByRole('link', { name: /^Ver ficha de/ });
    if ((await verFicha.count()) > 0) {
      expect(await alto(verFicha)).toBeGreaterThanOrEqual(44);
      await verFicha.first().click();
      await esperarPantallaLista(page);
      expect(await alto(page.getByRole('link', { name: 'Todos los estudiantes' }))).toBeGreaterThanOrEqual(44);
      expect(await alto(page.getByRole('button', { name: 'Editar información' }))).toBeGreaterThanOrEqual(44);
      const solucionario = page.getByRole('link', { name: 'Ver solucionario' });
      if ((await solucionario.count()) > 0) expect(await alto(solucionario)).toBeGreaterThanOrEqual(44);
    }

    await page.goto('/docente/material/nuevo');
    expect(await alto(page.getByRole('link', { name: 'Material', exact: true }))).toBeGreaterThanOrEqual(44);
  });
});
