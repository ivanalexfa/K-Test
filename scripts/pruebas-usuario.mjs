/**
 * Pruebas de usuario automatizadas: recorre tareas reales del estudiante y cuenta los clics.
 *
 *   node scripts/pruebas-usuario.mjs [http://localhost:5173]
 *
 * Cada tarea empieza en /inicio con la sesión de stu-1 y termina en el solucionario. Se cuentan
 * los clics (o toques) que hace la persona; teclear una respuesta abierta cuenta como un clic.
 */
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:5173';
const navegador = await chromium.launch();

async function sesion(viewport) {
  const contexto = await navegador.newContext({ viewport, ...(viewport.width < 500 ? { isMobile: true, hasTouch: true } : {}) });
  await contexto.addInitScript(() => sessionStorage.setItem('ktest_usuario', 'stu-1'));
  const page = await contexto.newPage();
  let clics = 0;
  const clic = async (locator) => {
    clics += 1;
    await locator.click();
  };
  const escribir = async (locator, texto) => {
    clics += 1;
    await locator.fill(texto);
  };
  return { page, contexto, clic, escribir, clics: () => clics };
}

const visible = async (locator) => (await locator.count()) > 0 && (await locator.first().isVisible());

/** Responde la pregunta en pantalla: la opción A (o «3» si es abierta). */
async function responder(page, clic, escribir) {
  const opcion = page.getByRole('radio').first();
  if (await visible(opcion)) await clic(opcion);
  else await escribir(page.getByLabel(/Tu respuesta/), '3');
}

/** Avanza a la siguiente pregunta si no avanzó sola. Devuelve false si ya no hay más. */
async function siguiente(page, clic, numeroAntes) {
  await page.waitForTimeout(450);
  const numero = await page.locator('[data-numero-pregunta]').first().getAttribute('data-numero-pregunta').catch(() => null);
  if (numero && numero !== numeroAntes) return true; // avanzó sola
  const boton = page.getByRole('button', { name: /^Siguiente/ });
  if (await visible(boton)) {
    await clic(boton);
    return true;
  }
  return false;
}

/** Responde todas las preguntas de la parte en curso. */
async function responderParte(page, clic, escribir) {
  for (let i = 0; i < 80; i++) {
    const numero = await page.locator('[data-numero-pregunta]').first().getAttribute('data-numero-pregunta').catch(() => null);
    await responder(page, clic, escribir);
    // La última: si se abrió sola la confirmación, terminamos.
    if (await visible(page.getByRole('heading', { name: /¿Terminar|¿Entregar/ }))) return;
    if (!(await siguiente(page, clic, numero))) return;
  }
}

/** Cierra la parte (o entrega) con el menor número de clics disponible. */
async function cerrarParte(page, clic) {
  const dialogo = page.getByRole('heading', { name: /¿Terminar|¿Entregar/ });
  if (!(await visible(dialogo))) {
    const boton = page.getByRole('button', { name: /^(Terminar (Lectura|Redacción|Matemáticas)|Entregar y Guardar)$/ });
    await clic(boton);
  }
  await clic(page.getByRole('button', { name: /^(Pasar a|Guardar y Ver Resultados)/ }));
}

async function empezar(page, clic, nombre) {
  await clic(page.getByRole('button', { name: nombre }));
  const intro = page.getByRole('button', { name: /^Empezar (sprint|Lectura|Redacción|Matemáticas)$/ });
  await intro.waitFor();
  await clic(intro);
}

const tareas = {
  async 'Sprint M-01 completo (14 preguntas)'(s) {
    await s.page.goto(`${base}/inicio`);
    await empezar(s.page, s.clic, /Números y operaciones/);
    await responderParte(s.page, s.clic, s.escribir);
    await cerrarParte(s.page, s.clic);
  },
  async 'Sprint L-02 con lectura doble (13 preguntas)'(s) {
    await s.page.goto(`${base}/inicio/pruebas`);
    await empezar(s.page, s.clic, /Lectura: lecturas comparadas/);
    await responderParte(s.page, s.clic, s.escribir);
    await cerrarParte(s.page, s.clic);
  },
  async 'Simulacro completo (125 preguntas)'(s) {
    await s.page.goto(`${base}/inicio`);
    await empezar(s.page, s.clic, 'Empezar simulacro');
    for (const siguienteParte of ['Redacción', 'Matemáticas', null]) {
      await responderParte(s.page, s.clic, s.escribir);
      await cerrarParte(s.page, s.clic);
      if (siguienteParte) {
        const intro = s.page.getByRole('button', { name: `Empezar ${siguienteParte}` });
        await intro.waitFor();
        await s.clic(intro);
      }
    }
  },
  async 'Revisar 2 marcadas y entregar (sprint R-01)'(s) {
    await s.page.goto(`${base}/inicio/pruebas`);
    await empezar(s.page, s.clic, /Redacción: segmentos I y II/);
    // Marca la 2 y la 5 al pasar, sin responderlas.
    for (let i = 1; i <= 14; i++) {
      const numero = await s.page.locator('[data-numero-pregunta]').first().getAttribute('data-numero-pregunta').catch(() => null);
      if (i === 2 || i === 5) {
        await s.clic(s.page.getByRole('button', { name: 'Marcar para revisar' }));
        await s.clic(s.page.getByRole('button', { name: /^Siguiente/ }));
        continue;
      }
      await responder(s.page, s.clic, s.escribir);
      if (await visible(s.page.getByRole('heading', { name: /¿Terminar|¿Entregar/ }))) {
        await s.clic(s.page.getByRole('button', { name: 'Volver al examen' }));
        break;
      }
      if (!(await siguiente(s.page, s.clic, numero))) break;
    }
    // Al responder la última, la confirmación se abre sola: se vuelve al examen para revisar.
    await s.page.waitForTimeout(450);
    if (await visible(s.page.getByRole('heading', { name: /¿Terminar|¿Entregar/ }))) {
      await s.clic(s.page.getByRole('button', { name: 'Volver al examen' }));
    }
    // Vuelve a las marcadas desde el mapa.
    for (const n of ['2', '5']) {
      await s.clic(s.page.getByRole('button', { name: /Mapa de preguntas/ }));
      await s.clic(s.page.getByRole('button', { name: new RegExp(`^${n}\\b`) }));
      await responder(s.page, s.clic, s.escribir);
      await s.page.waitForTimeout(450);
      if (await visible(s.page.getByRole('heading', { name: /¿Terminar|¿Entregar/ }))) await s.clic(s.page.getByRole('button', { name: 'Volver al examen' }));
    }
    await s.clic(s.page.getByRole('button', { name: /Mapa de preguntas/ }));
    await s.clic(s.page.getByRole('button', { name: /Terminar esta parte|Entregar/ }));
    await s.clic(s.page.getByRole('button', { name: /Guardar y Ver Resultados/ }));
  },
};

const resultados = [];
for (const [tamano, viewport] of [
  ['escritorio', { width: 1440, height: 900 }],
  ['celular', { width: 390, height: 844 }],
]) {
  for (const [nombre, tarea] of Object.entries(tareas)) {
    if (tamano === 'celular' && nombre.startsWith('Simulacro')) continue; // mismo flujo; se mide en escritorio
    const s = await sesion(viewport);
    const inicio = Date.now();
    try {
      await tarea(s);
      await s.page.waitForURL(/\/resultados\//, { timeout: 10000 });
      resultados.push({ tamano, nombre, clics: s.clics(), segundos: Math.round((Date.now() - inicio) / 1000), ok: true });
    } catch (e) {
      const esperando = e.message.match(/waiting for (.*)/)?.[1] ?? e.message.split('\n')[0];
      resultados.push({ tamano, nombre, clics: s.clics(), ok: false, error: esperando.slice(0, 90) });
    }
    await s.contexto.close();
  }
}
await navegador.close();
console.table(resultados);
