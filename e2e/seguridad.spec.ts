import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './ayudantes';

test.describe('Seguridad y fuentes locales', () => {
  test('la API devuelve los encabezados de seguridad básicos', async ({ request }) => {
    const respuesta = await request.get('/api/health');
    expect(respuesta.ok()).toBe(true);

    const headers = respuesta.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy']).toContain('camera=()');
    expect(headers['permissions-policy']).toContain('microphone=()');
    expect(headers['permissions-policy']).toContain('geolocation=()');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  test('el navegador no hace peticiones a Google Fonts en la landing ni en acceso', async ({
    page,
    request,
  }) => {
    const html = await (await request.get('/')).text();
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');

    const peticionesExternasFuentes: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) {
        peticionesExternasFuentes.push(url);
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await page.goto('/entrar');
    await expect(page.getByRole('button', { name: /Continuar con Google/ })).toBeVisible();

    expect(peticionesExternasFuentes).toEqual([]);
  });

  test('vercel.json configura CSP, HSTS, X-Content-Type-Options, Referrer-Policy y Permissions-Policy', async () => {
    const ruta = path.resolve(process.cwd(), 'vercel.json');
    const config = JSON.parse(fs.readFileSync(ruta, 'utf-8')) as {
      headers?: Array<{
        source: string;
        headers: Array<{ key: string; value: string }>;
      }>;
    };

    const reglaRaiz = config.headers?.find((item) => item.source === '/(.*)');
    expect(reglaRaiz).toBeDefined();

    const mapa = new Map((reglaRaiz?.headers ?? []).map((h) => [h.key, h.value]));
    expect(mapa.get('Strict-Transport-Security')).toBe('max-age=63072000; includeSubDomains');
    expect(mapa.get('X-Content-Type-Options')).toBe('nosniff');
    expect(mapa.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(mapa.get('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=()');
    expect(mapa.get('X-Frame-Options')).toBe('DENY');

    const csp = mapa.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('https://accounts.google.com');
    expect(csp).toContain('https://login.microsoftonline.com');
    expect(csp).toContain('https://www.youtube.com');
    expect(csp).toContain('https://www.youtube-nocookie.com');
    expect(csp).toContain("font-src 'self' data:");
    expect(csp).not.toContain('fonts.googleapis.com');
  });
});
