import { test, expect } from './ayudantes';

test.describe('Landing', () => {
  test('presenta K-Test y «Empezar a practicar» lleva al acceso', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle(/K-Test/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Practica y prepárate para tu prueba de admisión' }),
    ).toBeVisible();
    await expect(page.getByRole('img', { name: 'Key Institute' }).first()).toBeVisible();

    await page.getByRole('link', { name: 'Empezar a practicar' }).last().click();
    await expect(page).toHaveURL(/\/entrar$/);
    await expect(page.getByText('Continuar con Google')).toBeVisible();
    await expect(page.getByText('Continuar con Microsoft')).toBeVisible();
  });

  test('tiene los tres beneficios, las fichas de Key y el enlace a admisiones', async ({ page }) => {
    await page.goto('/');

    for (const titulo of ['Conoce la prueba', 'Prepárate a tu ritmo', 'Sin costo']) {
      await expect(page.getByRole('heading', { level: 3, name: titulo })).toBeVisible();
    }
    await expect(page.getByRole('heading', { name: '¿Por qué estudiar en Key?' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Descubre nuestras carreras/ })).toHaveAttribute(
      'href',
      'https://www.keyinstitute.com/carreras',
    );
    await expect(page.getByRole('link', { name: /Admisiones 2027/ })).toHaveAttribute(
      'href',
      'https://admisiones.keyinstitute.com/login',
    );
  });

  test('ningún elemento se sale de la pantalla, de 1280 a 320 px', async ({ page }) => {
    test.setTimeout(60_000); // carga la landing en cinco anchos
    for (const ancho of [1280, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width: ancho, height: 800 });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const problemas = await page.evaluate(() => {
        const desborde = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const cortados = [...document.querySelectorAll('a, button, h1, h2, h3')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
          })
          .map((e) => e.textContent?.trim().slice(0, 30));
        return { desborde, cortados };
      });
      expect(problemas, `a ${ancho} px`).toEqual({ desborde: 0, cortados: [] });
    }
  });

  test('con todas las respuestas abiertas, nada se sale de su caja, de 1280 a 320 px', async ({
    page,
  }) => {
    test.setTimeout(90_000); // abre las nueve respuestas en nueve anchos
    for (const ancho of [1280, 1100, 1024, 900, 820, 768, 640, 390, 320]) {
      await page.setViewportSize({ width: ancho, height: 900 });
      await page.goto('/');
      const faq = page.getByRole('region', { name: 'Preguntas frecuentes' });
      const preguntas = faq.getByRole('button', { expanded: false });
      // Fija cada respuesta con un clic (el cursor queda fuera para no tapar nada).
      while ((await preguntas.count()) > 0) await preguntas.first().click();
      await page.mouse.move(0, 0);
      await page.waitForTimeout(400); // fin del despliegue

      const problemas = await page.evaluate(() => {
        const desborde = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        // Un elemento cuyo contenido es más ancho que él (con overflow visible u oculto) se
        // encima o se corta. Se excluyen los textos solo para lectores de pantalla y los
        // contenedores con scroll a propósito (la tabla en celular).
        const encimados = [...document.querySelectorAll('#contenido *')]
          .filter((e) => {
            if (!(e instanceof HTMLElement) || e.closest('.sr-only')) return false;
            const { overflowX } = getComputedStyle(e);
            if (overflowX === 'auto' || overflowX === 'scroll') return false;
            if (e.closest('[class*="overflow-x-auto"]')) return false;
            return e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1;
          })
          .map((e) => `${e.tagName.toLowerCase()}: ${e.textContent?.trim().slice(0, 30)}`);
        return { desborde, encimados };
      });
      expect(problemas, `a ${ancho} px`).toEqual({ desborde: 0, encimados: [] });
    }
  });

  test.describe('preguntas frecuentes', () => {
    const pregunta = '¿Cuántos puntos necesito?';

    test('al pasar el cursor se ve la respuesta y al salir se oculta', async ({ page, isMobile }) => {
      test.skip(isMobile, 'En pantallas táctiles no hay cursor: se abre al tocar');
      await page.goto('/');
      const boton = page.getByRole('button', { name: pregunta });
      const respuesta = page.getByRole('region', { name: pregunta });
      await boton.scrollIntoViewIfNeeded();
      await expect(respuesta).toBeHidden();

      await boton.hover();
      await expect(boton).toHaveAttribute('aria-expanded', 'true');
      await expect(respuesta).toBeVisible();
      await expect(respuesta).toContainText('1100 puntos');

      await page.getByRole('heading', { level: 1 }).hover();
      await expect(boton).toHaveAttribute('aria-expanded', 'false');
      await expect(respuesta).toBeHidden();
    });

    test('el clic fija la respuesta y otro clic la suelta', async ({ page }) => {
      await page.goto('/');
      const boton = page.getByRole('button', { name: pregunta });
      const respuesta = page.getByRole('region', { name: pregunta });
      await boton.scrollIntoViewIfNeeded();

      await boton.click();
      await page.getByRole('heading', { level: 1 }).hover();
      await expect(respuesta).toBeVisible();
      await expect(boton).toHaveAttribute('aria-expanded', 'true');

      await boton.click();
      await expect(boton).toHaveAttribute('aria-expanded', 'false');
      await expect(respuesta).toBeHidden();
    });

    test('con teclado, Enter abre y cierra la respuesta', async ({ page }) => {
      await page.goto('/');
      const boton = page.getByRole('button', { name: '¿Qué es la PAA?' });
      await boton.focus();
      await expect(boton).toHaveAttribute('aria-expanded', 'false');

      await page.keyboard.press('Enter');
      await expect(boton).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByRole('region', { name: '¿Qué es la PAA?' })).toBeVisible();

      await page.keyboard.press('Enter');
      await expect(boton).toHaveAttribute('aria-expanded', 'false');
    });
  });

  test('un beneficio se queda abierto después de pasar el cursor', async ({ page, isMobile }) => {
    test.skip(isMobile, 'En pantallas táctiles el texto ya está abierto desde el inicio');
    await page.goto('/');
    const boton = page.getByRole('button', { name: 'Conoce la prueba' });
    const texto = page.getByText('Familiarízate con el formato');
    await boton.scrollIntoViewIfNeeded();
    await expect(texto).toBeHidden();

    await boton.hover();
    await expect(texto).toBeVisible();

    await page.getByRole('heading', { level: 1 }).hover();
    await expect(texto).toBeVisible();
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
  });
});
