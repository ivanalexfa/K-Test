import fs from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { test, expect } from './ayudantes';

function extraerHojaXlsx(buffer: Buffer): string {
  let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const metodo = buffer.readUInt16LE(offset + 8);
    const compSize = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const nombre = buffer.subarray(offset + 30, offset + 30 + nameLen).toString('utf-8');
    const inicio = offset + 30 + nameLen + extraLen;
    if (nombre === 'xl/worksheets/sheet1.xml') {
      const datos = buffer.subarray(inicio, inicio + compSize);
      return metodo === 8 ? inflateRawSync(datos).toString('utf-8') : datos.toString('utf-8');
    }
    offset = inicio + compSize;
  }
  throw new Error('No se encontró xl/worksheets/sheet1.xml dentro del archivo .xlsx');
}

test.describe('Exportación a Excel del docente', () => {
  test('solo los docentes pueden consultar /api/export/*', async ({ request }) => {
    const sinSesion = await request.get('/api/export/students');
    expect(sinSesion.status()).toBe(401);

    const estudiante = await request.get('/api/export/attempts', {
      headers: { 'X-KTest-Dev-User': 'stu-1' },
    });
    expect(estudiante.status()).toBe(403);

    const logout = await request.post('/api/auth/logout');
    expect(logout.status()).toBe(200);

    const docente = await request.get('/api/export/students', {
      headers: { 'X-KTest-Dev-User': 'tch-1' },
    });
    expect(docente.status()).toBe(200);
    expect(docente.headers()['content-type']).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  });

  test('descarga un .xlsx con los estudiantes filtrados desde /docente', async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
    await page.goto('/docente');

    await page.getByLabel('Buscar', { exact: true }).fill('Sofía');
    await expect(page).toHaveURL(/q=Sof/);

    const esperaDescarga = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar en Excel' }).click();
    const descarga = await esperaDescarga;

    expect(descarga.suggestedFilename()).toMatch(/^ktest-estudiantes-\d{4}-\d{2}-\d{2}\.xlsx$/);
    const rutaArchivo = await descarga.path();
    expect(rutaArchivo).toBeTruthy();

    const xml = extraerHojaXlsx(fs.readFileSync(rutaArchivo!));
    expect(xml).toContain('Sofía Martínez');
    expect(xml).not.toContain('Diego');
  });

  test('descarga un .xlsx con los intentos filtrados desde /docente/intentos y cabe a 320 px', async ({
    page,
  }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
    await page.setViewportSize({ width: 320, height: 800 });

    await page.goto('/docente');
    await expect(page.getByRole('button', { name: 'Descargar en Excel' })).toBeVisible();
    const desbordeEstudiantes = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(desbordeEstudiantes).toBe(0);

    await page.goto('/docente/intentos');
    await page.getByLabel('Prueba', { exact: true }).selectOption('simulacro');
    await expect(page).toHaveURL(/prueba=simulacro/);

    const desbordeIntentos = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(desbordeIntentos).toBe(0);

    const esperaDescarga = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar en Excel' }).click();
    const descarga = await esperaDescarga;

    expect(descarga.suggestedFilename()).toMatch(/^ktest-intentos-\d{4}-\d{2}-\d{2}\.xlsx$/);
    const rutaArchivo = await descarga.path();
    expect(rutaArchivo).toBeTruthy();

    const xml = extraerHojaXlsx(fs.readFileSync(rutaArchivo!));
    expect(xml).toContain('Simulacro completo');
    expect(xml).not.toContain('Solo en simulacro');
    expect(xml).not.toContain('Sprint M-01');
  });
});
