import { test as base, expect } from '@playwright/test';

/**
 * `test` con vigilancia: una prueba falla si la página lanza una excepción,
 * escribe un error en la consola o la API responde 5xx.
 * Úsalo en lugar de `@playwright/test` en todas las pruebas de e2e/.
 */
export const test = base.extend<{ vigilancia: void }>({
  vigilancia: [
    async ({ page }, use) => {
      const problemas: string[] = [];

      page.on('pageerror', (error) => problemas.push(`Excepción: ${error.message}`));
      page.on('console', (mensaje) => {
        if (mensaje.type() === 'error') problemas.push(`Consola: ${mensaje.text()}`);
      });
      page.on('response', (respuesta) => {
        if (respuesta.url().includes('/api/') && respuesta.status() >= 500) {
          problemas.push(`API ${respuesta.status()}: ${respuesta.url()}`);
        }
      });

      await use();

      expect(problemas, 'La página no debe tener errores').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Pasa la pantalla de instrucciones de la parte (o del sprint) y espera la primera pregunta. */
export async function empezarParte(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: /^Empezar (sprint|Lectura|Redacción|Matemáticas)$/ }).click();
  await expect(page.getByRole('button', { name: /Siguiente/ })).toBeVisible();
}

/** «Terminar examen» con su confirmación: entrega ya, aunque falten preguntas. */
export async function terminarAhora(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: /^Terminar( examen)?$/ }).click();
  await page.getByRole('button', { name: /Terminar y ver resultados/ }).click();
}

/**
 * Espera a que la transición de pantalla haya terminado: ninguna pantalla entrando ni saliendo
 * y la activa marcada como lista (`data-transicion-estado` en `PantallaAnimada`).
 */
export async function esperarPantallaLista(page: import('@playwright/test').Page, zona?: string) {
  const pantalla = zona ? `[data-pantalla="${zona}"]` : '[data-pantalla]';
  await expect(page.locator('[data-pantalla][data-transicion-estado="entrando"], [data-pantalla][data-transicion-estado="saliendo"]')).toHaveCount(0);
  await expect(page.locator(`${pantalla}[data-transicion-estado="listo"]`).first()).toBeAttached();
}

/** Espera a que el aviso de salida tenga su entrada centinela en el historial (botón Atrás interceptado). */
export async function esperarAvisoSalidaListo(page: import('@playwright/test').Page) {
  await expect(page.locator('html[data-aviso-salida-listo]')).toHaveCount(1);
  await page.waitForFunction(() => (history.state as { avisoSalida?: boolean } | null)?.avisoSalida === true);
}
