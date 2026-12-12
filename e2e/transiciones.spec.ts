import type { Page } from '@playwright/test';
import { test, expect, empezarParte, terminarAhora, esperarPantallaLista } from './ayudantes';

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
            const nav = [...h.querySelectorAll('nav')].find((n) => n.getClientRects().length > 0) as HTMLElement;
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

  test.describe('Transformación de contenedor (la pantalla real crece desde lo que se toca)', () => {
    // Estas pruebas miden cuadros: cada una espera antes a que la pantalla de partida esté lista
    // (`data-transicion-estado="listo"`) y el muestreo también escucha los cambios de estilo,
    // así que un cuadro perdido por la carga de la máquina no borra el inicio de la animación.

    /** Mide cada cuadro la pantalla que `selector` señala: su transform y su recorte. */
    async function medirPantalla(page: Page, selector: string) {
      await page.evaluate((sel) => {
        const w = window as unknown as { __pantalla: { escala: number; recorte: string; caja: DOMRect; superficie: boolean; velo: boolean; debajo: number[] }[]; __midiendoP: boolean };
        w.__pantalla = [];
        w.__midiendoP = true;
        const muestrear = () => {
          const el = document.querySelector(sel);
          if (el) {
            const estilo = getComputedStyle(el);
            const matriz = estilo.transform === 'none' ? [1] : estilo.transform.replace(/matrix\(|\)/g, '').split(',').map(Number);
            const escalaDe = (n: Element) => {
              const t = getComputedStyle(n).transform;
              return t === 'none' ? 1 : Number(t.replace(/matrix\(|\)/g, '').split(',')[0]);
            };
            w.__pantalla.push({
              escala: matriz[0],
              recorte: estilo.clipPath,
              caja: el.getBoundingClientRect(),
              superficie: Boolean(el.querySelector('[data-superficie-origen]')),
              velo: Boolean(document.querySelector('[data-velo-profundidad]')),
              debajo: [...document.querySelectorAll('[data-pantalla]')].filter((n) => n !== el).map(escalaDe),
            });
          }
        };
        const tomar = () => {
          muestrear();
          if (w.__midiendoP) requestAnimationFrame(tomar);
          else observador.disconnect();
        };
        // Además de cada cuadro, cada cambio de estilo o de nodos (p. ej. el primer estado de la pantalla al montarse).
        const observador = new MutationObserver(() => w.__midiendoP && muestrear());
        observador.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
        requestAnimationFrame(tomar);
      }, selector);
    }
    async function pararPantalla(page: Page) {
      return page.evaluate(() => {
        const w = window as unknown as { __pantalla: { escala: number; recorte: string; caja: DOMRect; superficie: boolean; velo: boolean; debajo: number[] }[]; __midiendoP: boolean };
        w.__midiendoP = false;
        return w.__pantalla;
      });
    }
    type Cuadro = Awaited<ReturnType<typeof pararPantalla>>[number];
    /** iOS (táctil): marco redondeado recortado; macOS (puntero fino): pantalla entera achicada, sin recorte. */
    const esVentana = (f: Cuadro, estilo: string) => f.escala < 0.9 && (estilo === 'ios' ? /inset/.test(f.recorte) : f.recorte === 'none');
    const sinFantasma = (page: Page) => expect(page.locator('[data-fantasma-origen]')).toHaveCount(0);

    test('«Empezar simulacro» abre el examen: la pantalla real crece desde el botón y «Volver» la encoge hacia él', async ({ page, isMobile }) => {
      const estilo = isMobile ? 'ios' : 'macos';
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/inicio');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
      await esperarPantallaLista(page, 'estudiante');
      const boton = page.getByRole('button', { name: 'Empezar simulacro' });
      const caja = (await boton.boundingBox())!;

      await empezarAMedir(page);
      await medirPantalla(page, '[data-pantalla="examen"]');
      await boton.click();
      await expect(page).toHaveURL(/\/examen\/simulacro$/);
      await expect(page.locator('[data-pantalla="examen"]')).toHaveAttribute('data-transicion', 'desde-origen');
      await expect(page.locator('[data-pantalla="examen"]')).toHaveAttribute('data-estilo', estilo);
      await sinFantasma(page);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('[data-pantalla="estudiante"]')).toHaveCount(0, { timeout: 3000 });
      // Con la animación terminada la pantalla está en su sitio, sin recorte ni escala.
      await expect
        .poll(() => page.evaluate(() => getComputedStyle(document.querySelector('[data-pantalla="examen"]')!).clipPath), { timeout: 3000 })
        .toBe('none');
      const abre = await pararPantalla(page);
      const medidas = await terminarDeMedir(page);
      expect(medidas.every((m) => m.ancho <= 0)).toBe(true);
      // Arrancó sobre la caja del botón: más chica y recortada con esquinas redondeadas.
      expect(abre.length).toBeGreaterThan(3);
      expect(abre.some((f) => esVentana(f, estilo))).toBe(true);
      // Profundidad: la pantalla de debajo se oscurece (y en iOS se achica) mientras la ventana se abre.
      expect(abre.some((f) => f.velo)).toBe(true);
      if (estilo === 'ios') {
        expect(abre.some((f) => f.superficie)).toBe(true);
        expect(abre.some((f) => f.debajo.some((d) => d < 0.99))).toBe(true);
      } else {
        expect(abre.every((f) => !f.superficie)).toBe(true);
        expect(abre.every((f) => f.debajo.every((d) => d === 1))).toBe(true);
      }
      const primera = abre.find((f) => f.escala < 0.9)!;
      expect(Math.abs(primera.caja.left + primera.caja.width / 2 - (caja.x + caja.width / 2))).toBeLessThan(estilo === 'ios' ? 400 : 60);
      expect((await page.locator('[data-pantalla="examen"]').boundingBox())!.width).toBeGreaterThan(300);
      await expect(page.getByRole('link', { name: 'Volver a mis pruebas' })).toBeVisible();

      // Al volver, la misma pantalla del examen se encoge (ya no hay capa de color).
      await medirPantalla(page, '[data-pantalla="examen"]');
      await page.goBack();
      await expect(page).toHaveURL(/\/inicio$/);
      await expect(page.locator('[data-pantalla="estudiante"]')).toHaveAttribute('data-transicion', 'hacia-origen');
      await sinFantasma(page);
      await expect(page.locator('[data-pantalla="examen"]')).toHaveCount(0, { timeout: 3000 });
      const cierra = await pararPantalla(page);
      expect(cierra.some((f) => esVentana(f, estilo))).toBe(true);
      if (estilo === 'ios') expect(cierra.some((f) => f.superficie)).toBe(true);
      await expect(page.locator('[data-pantalla="estudiante"]')).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
    });

    test('al entregar un sprint la pantalla real se encoge hacia «Empezar» y aparece el resultado', async ({ page, isMobile }) => {
      const estilo = isMobile ? 'ios' : 'macos';
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/inicio/pruebas');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await esperarPantallaLista(page);
      await page.getByRole('button', { name: /Números y operaciones/ }).first().click();
      await expect(page).toHaveURL(/\/examen\//);
      await expect(page.locator('[data-pantalla="estudiante"]')).toHaveCount(0, { timeout: 3000 });
      await esperarPantallaLista(page, 'examen');
      await expect
        .poll(() => page.evaluate(() => getComputedStyle(document.querySelector('[data-pantalla="examen"]')!).clipPath), { timeout: 3000 })
        .toBe('none');
      await empezarParte(page);
      await esperarPantallaLista(page, 'examen');
      await medirPantalla(page, '[data-pantalla="examen"]');
      await terminarAhora(page);
      await expect(page).toHaveURL(/\/resultados\//);
      await expect(page.locator('[data-pantalla="resultados"]')).toHaveAttribute('data-transicion', 'hacia-origen');
      await sinFantasma(page);
      await expect(page.locator('[data-pantalla="examen"]')).toHaveCount(0, { timeout: 3000 });
      const cierra = await pararPantalla(page);
      expect(cierra.some((f) => esVentana(f, estilo))).toBe(true);
      await expect(page.locator('[data-pantalla="resultados"]')).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });

    test('la pantalla que sale queda inerte mientras se encoge', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/inicio');
      await esperarPantallaLista(page, 'estudiante');
      await page.getByRole('button', { name: 'Empezar simulacro' }).click();
      await expect(page.locator('[data-pantalla="estudiante"]')).toHaveCount(0, { timeout: 3000 });
      await esperarPantallaLista(page, 'examen');
      await page.goBack();
      const saliendo = page.locator('[data-pantalla="examen"]');
      if (await saliendo.count()) {
        await expect(saliendo).toHaveAttribute('data-saliendo', 'hacia-origen');
        await expect(saliendo).toHaveAttribute('aria-hidden', 'true');
      }
      await expect(saliendo).toHaveCount(0, { timeout: 3000 });
    });

    test('en la landing «Empezar a practicar» abre «Entrar» desde el botón y al volver se encoge', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.addInitScript(() => window.sessionStorage.removeItem('ktest_usuario'));
      await page.goto('/');
      await esperarPantallaLista(page, 'landing');
      await page.getByRole('link', { name: /Empezar a practicar/ }).first().click();
      await expect(page).toHaveURL(/\/entrar$/);
      await expect(page.locator('[data-pantalla="entrar"]')).toHaveAttribute('data-transicion', 'desde-origen');
      await expect(page.locator('[data-pantalla="landing"]')).toHaveCount(0, { timeout: 3000 });
      await esperarPantallaLista(page, 'entrar');
      await sinFantasma(page);
      await page.goBack();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.locator('[data-pantalla="landing"]')).toHaveAttribute('data-transicion', 'hacia-origen');
      await expect(page.locator('[data-pantalla="entrar"]')).toHaveCount(0, { timeout: 3000 });
      await sinFantasma(page);
    });

    test('si se interrumpe la apertura con «Atrás», la pantalla sigue desde donde iba sin saltos', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/inicio');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
      await esperarPantallaLista(page, 'estudiante');
      await medirPantalla(page, '[data-pantalla="examen"]');
      await page.getByRole('button', { name: 'Empezar simulacro' }).click();
      await expect(page).toHaveURL(/\/examen\/simulacro$/);
      // Se interrumpe con la apertura en curso, sin depender de un tiempo fijo.
      await expect(page.locator('[data-pantalla="examen"]')).toHaveAttribute('data-transicion-estado', 'entrando');
      // ...y ya creciendo (se vio al menos un cuadro por debajo de la escala final).
      await page.waitForFunction(() => {
        const el = document.querySelector('[data-pantalla="examen"]');
        const t = el ? getComputedStyle(el).transform : 'none';
        return t !== 'none' && Number(t.replace(/matrix\(|\)/g, '').split(',')[0]) < 0.97;
      });
      await page.goBack();
      await expect(page).toHaveURL(/\/inicio$/);
      await expect(page.locator('[data-pantalla="examen"]')).toHaveCount(0, { timeout: 3000 });
      await expect(page.locator('[data-pantalla="estudiante"]')).toHaveCount(1);
      const cuadros = await pararPantalla(page);
      // Pasado el punto más alto, solo se encoge: sin saltos hacia arriba.
      // Se descarta el primer estado sin animar (escala 1 al montarse, antes de ponerse sobre la caja).
      const primero = cuadros.findIndex((f) => f.escala < 0.99);
      expect(primero).toBeGreaterThanOrEqual(0);
      const escalas = cuadros.slice(primero).map((f) => f.escala);
      const cima = escalas.indexOf(Math.max(...escalas));
      // (Que la apertura estaba en curso ya lo garantiza la espera de arriba; aquí solo se comprueba que no hay saltos.)
      for (let i = cima + 1; i < escalas.length; i += 1) expect(escalas[i]).toBeLessThanOrEqual(escalas[i - 1] + 0.05);
    });

    test('sin origen (carga directa) no hay recorte y vale la transición de siempre', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/inicio');
      await page.getByRole('navigation', { name: 'Portal del estudiante' }).getByRole('link', { name: 'Pruebas' }).click();
      await expect(page).toHaveURL(/\/inicio\/pruebas$/);
      await expect(page.locator('[data-pantalla][data-transicion]')).toHaveCount(0);
      await sinFantasma(page);
    });

    test('con «reducir movimiento» no hay recorte ni escala: solo un fundido', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/inicio');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
      await empezarAMedir(page);
      await medirPantalla(page, '[data-pantalla="examen"]');
      await page.getByRole('button', { name: 'Empezar simulacro' }).click();
      await expect(page).toHaveURL(/\/examen\/simulacro$/);
      await sinFantasma(page);
      await expect(page.locator('[data-pantalla="examen"]')).not.toHaveAttribute('data-transicion', /.+/);
      const medidas = await terminarDeMedir(page);
      for (const m of medidas) expect(m.transforms.every(sinTransform)).toBe(true);
      const cuadros = await pararPantalla(page);
      for (const f of cuadros) {
        expect(f.escala).toBe(1);
        expect(f.recorte).toBe('none');
      }
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });
  });
});
