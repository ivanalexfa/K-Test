import { test, expect } from './ayudantes';

test.describe('SEO', () => {
  test('robots.txt oculta las zonas con sesión y la API', async ({ request }) => {
    const respuesta = await request.get('/robots.txt');
    expect(respuesta.ok()).toBe(true);
    const texto = await respuesta.text();
    expect(texto).toContain('Disallow: /docente');
    expect(texto).toContain('Disallow: /api');
    expect(texto).toContain('Allow: /entrar');
  });

  test('el index.html servido trae la imagen para compartir con dirección absoluta', async ({ request }) => {
    const html = await (await request.get('/')).text();
    expect(html).not.toContain('%VITE_SITIO_URL%');
    const imagen = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/)?.[1];
    expect(imagen).toMatch(/^http.*\/og\/k-test\.jpg$/);
    expect(html).toMatch(/<link\s+rel="canonical"\s+href="http[^"]+\/"/);
  });
});
