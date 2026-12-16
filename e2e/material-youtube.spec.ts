import type { Page } from '@playwright/test';
import { test, expect } from './ayudantes';

const MINIATURA_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#111111"/></svg>';

async function simularYoutube(page: Page) {
  await page.route('https://i.ytimg.com/**', (ruta) =>
    ruta.fulfill({ status: 200, contentType: 'image/svg+xml', body: MINIATURA_SVG }),
  );
  await page.route('https://www.youtube-nocookie.com/**', (ruta) =>
    ruta.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><html><body><main>Video simulado</main></body></html>',
    }),
  );
}

test.describe('Videos de YouTube en Materiales (#23)', () => {
  test('el docente publica un enlace de YouTube sin guía escrita y el estudiante lo reproduce en Material', async ({
    page,
    isMobile,
  }, info) => {
    await simularYoutube(page);
    const titulo = `Video YouTube ${info.project.name} ${Date.now()}`;
    let creadoId: string | null = null;

    try {
      await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
      await page.goto('/docente/material/nuevo');

      await page.getByLabel('Título').fill(titulo);
      await page.getByLabel('Tema').fill('Álgebra');
      await page.getByLabel('Resumen').fill('Repaso en video de ecuaciones');
      await page.getByLabel('Enlace de YouTube').fill('https://vimeo.com/123456');
      await page.getByRole('button', { name: 'Publicar' }).click();
      await expect(page.getByText('Pega un enlace válido de YouTube')).toBeVisible();

      await page.getByLabel('Enlace de YouTube').fill('https://youtu.be/dQw4w9WgXcQ?t=30');
      if (isMobile) await page.getByRole('button', { name: 'Vista previa' }).click();
      const previa = page.getByRole('complementary', { name: 'Vista previa' });
      await expect(previa.getByRole('button', { name: `Reproducir video: ${titulo}` })).toBeVisible();

      const esperaCrear = page.waitForResponse(
        (res) => res.url().includes('/api/materials') && res.request().method() === 'POST',
      );
      await page.getByRole('button', { name: 'Publicar' }).click();
      const respuestaCrear = await esperaCrear;
      expect(respuestaCrear.status()).toBe(201);
      creadoId = ((await respuestaCrear.json()) as { material?: { id?: string } }).material?.id ?? null;
      expect(creadoId).toBeTruthy();

      await expect(page).toHaveURL(/\/docente\/material$/);
      const filaDocente = page.getByRole('list', { name: 'Material publicado' }).locator('li', { hasText: titulo });
      await expect(filaDocente).toBeVisible();
      await expect(filaDocente).toContainText('Video de YouTube');

      // Cambiar a estudiante para verificar el lector de Material y la reproducción embebida.
      await page.context().clearCookies();
      await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
      await page.goto(`/inicio/material?m=${encodeURIComponent(creadoId!)}`);

      const lector = page.locator('#lector');
      await expect(lector.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
      const enlaceYoutube = lector.getByRole('link', { name: /Abrir en YouTube/ });
      await expect(enlaceYoutube).toHaveAttribute('href', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');

      await lector.getByRole('button', { name: `Reproducir video: ${titulo}` }).click();
      const iframe = lector.locator('iframe[src^="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"]');
      await expect(iframe).toBeVisible();
    } finally {
      if (creadoId) {
        await page.request.post('/api/auth/logout').catch(() => {});
        await page.request
          .delete(`/api/materials/${encodeURIComponent(creadoId)}`, {
            headers: { 'X-KTest-Dev-User': 'tch-1' },
          })
          .catch(() => {});
      }
    }
  });
});
