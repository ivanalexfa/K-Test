import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import { test, expect, empezarParte, terminarAhora, esperarPantallaLista } from './ayudantes';

/**
 * Revisión automática de accesibilidad (WCAG 2.1 A y AA) con axe-core en cada pantalla.
 * Falla con cualquier problema serio o crítico, incluido el contraste de color.
 * Fase 7 del plan; la accesibilidad AA no se negocia (CLAUDE.md).
 */
const rutaAxe = createRequire(import.meta.url).resolve('axe-core');

interface Problema {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[] }[];
}

async function revisar(page: Page) {
  // Con la transición de pantalla terminada: axe mide el color final y no uno a mitad del fundido.
  await esperarPantallaLista(page);
  // Sin transiciones ni animaciones: axe mide el color final, no uno a mitad de camino.
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  // Motion anima por JavaScript (opacidad de la pantalla, números que ruedan): se espera a que terminen.
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-pantalla]')].every((el) => getComputedStyle(el).opacity === '1'),
  );
  await page.waitForTimeout(700);
  await page.addScriptTag({ path: rutaAxe });
  const problemas = await page.evaluate(async () => {
    // @ts-expect-error axe se inyecta en la página
    const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    return r.violations as Problema[];
  });
  return problemas
    .filter((p) => p.impact === 'serious' || p.impact === 'critical')
    .map((p) => `${p.id} (${p.impact}): ${p.help} → ${p.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}

async function entrarComo(page: Page, id: string) {
  await page.addInitScript((u) => window.sessionStorage.setItem('ktest_usuario', u), id);
}

/** Recorre la página con Tab y devuelve los elementos que reciben foco sin indicador visible. */
async function focoSinIndicador(page: Page, pasos = 40) {
  const sinIndicador = new Set<string>();
  for (let i = 0; i < pasos; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (!e || e === document.body) return null;
      const s = getComputedStyle(e);
      const visible = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
      return visible ? '' : (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 40);
    });
    if (r) sinIndicador.add(r);
  }
  return [...sinIndicador];
}

test.describe('Teclado: todo lo que recibe foco lo muestra', () => {
  test('inicio del estudiante, examen y portal del docente', async ({ page, isMobile }) => {
    test.skip(isMobile, 'El recorrido con Tab se revisa en escritorio');
    await entrarComo(page, 'stu-1');
    await page.goto('/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await focoSinIndicador(page), '/inicio').toEqual([]);

    await page.goto('/examen/sprint-m1');
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    expect(await focoSinIndicador(page, 25), 'examen').toEqual([]);
  });

  test('portal del docente', async ({ page, isMobile }) => {
    test.skip(isMobile, 'El recorrido con Tab se revisa en escritorio');
    await entrarComo(page, 'tch-1');
    await page.goto('/docente');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await focoSinIndicador(page, 30), '/docente').toEqual([]);
  });
});

test.describe('Accesibilidad (axe, WCAG AA)', () => {
  // Cada prueba recorre varias pantallas: más tiempo que el de una sola.
  test.describe.configure({ timeout: 90_000 });

  test('landing y acceso', async ({ page }) => {
    for (const ruta of ['/', '/entrar', '/no-existe']) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await revisar(page), ruta).toEqual([]);
    }
  });

  test('landing y acceso en modo oscuro', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('ktest_tema', 'oscuro'));
    for (const ruta of ['/', '/entrar', '/no-existe']) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro');
      if (ruta === '/') {
        // Con todas las respuestas abiertas, para medir también la tabla, el mapa y los puntajes.
        for (const b of await page.locator('button[aria-controls^="respuesta-"]').all()) await b.click();
      }
      expect(await revisar(page), `${ruta} (oscuro)`).toEqual([]);
    }
  });

  test('portal del estudiante', async ({ page }) => {
    await entrarComo(page, 'stu-1');
    for (const ruta of ['/inicio', '/inicio/pruebas', '/inicio/material', '/inicio/resultados']) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await revisar(page), ruta).toEqual([]);
    }
  });

  test('examen y solucionario', async ({ page }) => {
    await entrarComo(page, 'stu-1');
    await page.goto('/examen/sprint-r1');
    expect(await revisar(page), 'empezar examen').toEqual([]);
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    expect(await revisar(page), 'instrucciones').toEqual([]);
    await empezarParte(page);
    expect(await revisar(page), 'examen').toEqual([]);

    await page.getByRole('radio').first().click();
    await terminarAhora(page);
    await expect(page).toHaveURL(/\/resultados\//);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await revisar(page), 'solucionario').toEqual([]);
  });

  test('portal del docente', async ({ page }) => {
    await entrarComo(page, 'tch-1');
    await page.goto('/docente');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await revisar(page), 'resultados').toEqual([]);
    for (const ruta of ['/docente/estudiantes/stu-1', '/docente/intentos', '/docente/material', '/docente/material/nuevo']) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await revisar(page), ruta).toEqual([]);
    }
  });
});

test.describe('Accesibilidad en modo oscuro (axe, WCAG AA)', () => {
  test.describe.configure({ timeout: 90_000 });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('ktest_tema', 'oscuro'));
  });

  test('portal del estudiante', async ({ page }) => {
    await entrarComo(page, 'stu-1');
    for (const ruta of ['/inicio', '/inicio/pruebas', '/inicio/material', '/inicio/resultados']) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro');
      expect(await revisar(page), ruta).toEqual([]);
    }
  });

  test('examen (con figura y fórmulas), mapa y solucionario', async ({ page }) => {
    await entrarComo(page, 'stu-1');
    await page.goto('/examen/sprint-m1');
    expect(await revisar(page), 'empezar examen').toEqual([]);
    await page.getByRole('button', { name: /^Empezar (simulacro|sprint)$/ }).click();
    await empezarParte(page);
    expect(await revisar(page), 'pregunta con figura').toEqual([]);

    await page.getByRole('button', { name: /Marcar para revisar/ }).click();
    await page.getByRole('button', { name: 'Descartar opción B' }).click();
    await page.getByRole('radio').first().click();
    await page.getByRole('button', { name: /Mapa de preguntas/ }).click();
    await expect(page.getByRole('heading', { name: 'Mapa de preguntas' })).toBeVisible();
    expect(await revisar(page), 'mapa de preguntas').toEqual([]);
    await page.getByRole('button', { name: 'Seguir respondiendo' }).click();

    await terminarAhora(page);
    await expect(page).toHaveURL(/\/resultados\//);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await revisar(page), 'solucionario').toEqual([]);
  });

  test('portal del docente', async ({ page }) => {
    await entrarComo(page, 'tch-1');
    for (const ruta of ['/docente', '/docente/estudiantes/stu-1', '/docente/intentos', '/docente/material', '/docente/material/nuevo']) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await revisar(page), ruta).toEqual([]);
    }
  });
});
