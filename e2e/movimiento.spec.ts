import { test, expect, empezarParte } from './ayudantes';

/** Movimiento (lote A de la auditoría Emil): los modales abren y cierran con teclado, y respetan «reducir movimiento». */
test.describe('Movimiento de los modales', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'stu-1'));
    await page.goto('/examen/simulacro');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
  });

  test('el mapa y las fórmulas abren y cierran con Escape y el foco vuelve al botón', async ({ page }) => {
    for (const [nombre, titulo] of [
      [/Mapa de preguntas/, /Mapa de preguntas/],
      [/^Fórmulas$/, /Fórmulas/],
    ] as const) {
      const disparador = page.getByRole('button', { name: nombre });
      if ((await disparador.count()) === 0) continue; // Fórmulas solo existe en Matemáticas
      await disparador.focus();
      await page.keyboard.press('Enter');
      const dialogo = page.getByRole('dialog', { name: titulo });
      await expect(dialogo).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialogo).toBeHidden();
      await expect(disparador).toBeFocused();
    }
  });

  test('con «reducir movimiento» el modal abre sin desplazamiento ni escala', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
    const dialogo = page.getByRole('dialog', { name: /Mapa de preguntas/ });
    await expect(dialogo).toBeVisible();
    const { transform, animaciones } = await dialogo.evaluate((el) => ({
      transform: getComputedStyle(el).transform,
      animaciones: el
        .getAnimations()
        .map((a) => (a as CSSTransition).transitionProperty)
        .filter(Boolean),
    }));
    expect(transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);
    expect(animaciones).not.toContain('transform');
  });

  test('sin «reducir movimiento» el modal anima su transform al abrir', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
    const dialogo = page.getByRole('dialog', { name: /Mapa de preguntas/ });
    await expect(dialogo).toBeVisible();
    const props = await dialogo.evaluate((el) =>
      el.getAnimations().map((a) => (a as CSSTransition).transitionProperty),
    );
    expect(props).toContain('transform');
  });
});

/** Movimiento (lote B): el examen no se reacomoda al elegir, el cambio de pregunta respeta el teclado y «reducir movimiento». */
test.describe('Movimiento del examen', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.setItem('ktest_usuario', 'stu-1');
      window.localStorage.setItem('ktest_avance', 'no'); // sin avance automático: medimos la misma pregunta
      const nombres: string[] = [];
      (window as unknown as { __animaciones: string[] }).__animaciones = nombres;
      document.addEventListener('animationstart', (e) => nombres.push((e as AnimationEvent).animationName), true);
    });
    await page.goto('/examen/simulacro');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
  });

  const animaciones = (page: import('@playwright/test').Page) =>
    page.evaluate(() => (window as unknown as { __animaciones: string[] }).__animaciones.slice());

  test('elegir una opción no cambia el tamaño del texto ni de la opción (sin reflujo)', async ({ page }) => {
    const opciones = page.getByRole('radio');
    await expect(opciones.first()).toBeVisible();
    await page.waitForTimeout(500); // que termine la entrada escalonada
    const medir = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[role="radio"]')].map((boton) => {
          const texto = boton.querySelector('span:last-child')!.getBoundingClientRect();
          const fila = boton.parentElement!.getBoundingClientRect();
          return [texto.width, texto.height, fila.width, fila.height].map((n) => Math.round(n * 100) / 100);
        }),
      );
    const antes = await medir();
    await opciones.nth(1).click();
    await expect(opciones.nth(1)).toBeChecked();
    await page.waitForTimeout(400); // fin de las transiciones de 200 ms
    expect(await medir()).toEqual(antes);
  });

  test('con teclado la pregunta nueva solo se funde; con «Siguiente» además se desplaza', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForTimeout(400);
    await page.evaluate(() => ((window as unknown as { __animaciones: string[] }).__animaciones.length = 0));
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('button', { name: /Mapa de preguntas, 2\// })).toBeVisible();
    const porTeclado = await animaciones(page);
    expect(porTeclado).toContain('aparece');
    expect(porTeclado).not.toContain('pregunta-entra');

    await page.waitForTimeout(500);
    await page.evaluate(() => ((window as unknown as { __animaciones: string[] }).__animaciones.length = 0));
    await page.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page.getByRole('button', { name: /Mapa de preguntas, 3\// })).toBeVisible();
    expect(await animaciones(page)).toContain('pregunta-entra');
  });

  test('con «reducir movimiento» cambiar de pregunta no aplica ninguna animación de transform', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(400);
    await page.evaluate(() => ((window as unknown as { __animaciones: string[] }).__animaciones.length = 0));
    await page.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page.getByRole('button', { name: /Mapa de preguntas, 2\// })).toBeVisible();
    const nombres = await animaciones(page);
    expect(nombres).toContain('aparece');
    for (const movimiento of ['pregunta-entra', 'opcion-entra', 'pop', 'trazo']) expect(nombres).not.toContain(movimiento);
    const conTransform = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a instanceof CSSAnimation && ['pregunta-entra', 'opcion-entra', 'pop'].includes(a.animationName))
        .length,
    );
    expect(conTransform).toBe(0);
  });
});

/** Desplazamiento de página (CLS) sin entrada del usuario: hover en las preguntas frecuentes y «Ver más». */
const vigilarDesplazamientos = (page: import('@playwright/test').Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
        if (!e.hadRecentInput) w.__cls += e.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
const cls = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as { __cls: number }).__cls);

test.describe('Sin desplazamientos de layout', () => {
  test('pasar el mouse por las preguntas frecuentes no desplaza la página en cascada', async ({ page }, info) => {
    test.skip(info.project.name === 'movil', 'El hover es solo de mouse');
    await vigilarDesplazamientos(page);
    await page.goto('/');
    const faq = page.getByRole('region', { name: 'Preguntas frecuentes' });
    await faq.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const antes = await cls(page);
    const primera = await page.getByRole('button', { name: '¿Qué es la PAA?' }).boundingBox();
    const segunda = await page.getByRole('button', { name: '¿Qué tengo que llevar el día de la prueba?' }).boundingBox();
    await page.mouse.move(primera!.x + 40, primera!.y + 10);
    await page.mouse.move(primera!.x + 60, primera!.y + 20, { steps: 5 });
    await page.waitForTimeout(700);
    await page.mouse.move(segunda!.x + 40, segunda!.y + 10, { steps: 10 });
    await page.waitForTimeout(1200);
    expect((await cls(page)) - antes).toBeLessThan(0.01);
  });

  test('«Ver más» en los intentos del docente no mueve la página', async ({ page }) => {
    await vigilarDesplazamientos(page);
    await page.addInitScript(() => window.sessionStorage.setItem('ktest_usuario', 'tch-1'));
    // Se garantizan 25 intentos copiando los de la base de prueba (sin tocarla).
    await page.route('**/api/bootstrap**', async (ruta) => {
      const respuesta = await ruta.fetch();
      const datos = await respuesta.json();
      const base = datos.attempts as { id: string }[];
      if (base.length > 0) {
        datos.attempts = Array.from({ length: 25 }, (_, i) => ({ ...base[i % base.length], id: `copia-${i}` }));
      }
      await ruta.fulfill({ response: respuesta, json: datos });
    });
    await page.goto('/docente/intentos');
    await page.locator('tbody tr').first().waitFor({ timeout: 5000 }).catch(() => undefined);
    const boton = page.getByRole('button', { name: 'Ver más' });
    test.skip((await boton.count()) === 0, 'La base de prueba no tiene intentos');
    await page.waitForTimeout(500);
    const antes = await cls(page);
    await boton.click();
    await page.waitForTimeout(800);
    expect((await cls(page)) - antes).toBeLessThan(0.01);
  });
});
