/**
 * Pone en el simulacro las pruebas de Key Institute en sus tres partes (ADR examen/0006 y 0007).
 *
 *   node scripts/importar-simulacro-key.mjs
 *     [docs/examen/simulacro-key/lectura-prueba-completa-1.md]
 *     [docs/examen/simulacro-key/redaccion-prueba-2.md]
 *     [docs/examen/simulacro-key/matematicas-prueba-1.md]
 *
 * Lee los .md que generan las skills `paa-lectura`, `paa-redaccion` y `paa-matematicas` y reescribe
 * src/data/simulacroPaa.json con las preguntas, claves y retroalimentación de las tres partes. Desde
 * el ADR examen/0007, Matemáticas también es de Key: ya no hace falta `importar-simulacro.mjs`.
 *
 * Los textos se copian tal cual. Los números de línea de Lectura pasan a marcadores «(5)» al inicio
 * de su línea, como en la transcripción del folleto; los versos del poema conservan su corte.
 * Las preguntas llevan la versión en el id (lectura-key2-12) para que los intentos guardados con una
 * versión anterior no se confundan con estos (banco.ts los marca como versión anterior).
 * Las figuras de Matemáticas se convierten aparte a .webp en public/simulacro/figuras/
 * (matematicas-key2-<n>.webp); su texto alternativo está en matematicas-prueba-1-figuras.json.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const [
  rutaLectura = 'docs/examen/simulacro-key/lectura-prueba-completa-1.md',
  rutaRedaccion = 'docs/examen/simulacro-key/redaccion-prueba-2.md',
  rutaMatematicas = 'docs/examen/simulacro-key/matematicas-prueba-1.md',
] = process.argv.slice(2);
const RUTA_BANCO = 'src/data/simulacroPaa.json';
const VERSION = 'key2';
const LETRAS = ['A', 'B', 'C', 'D'];

const leer = (ruta) => readFileSync(ruta, 'utf8').replace(/\r\n/g, '\n');
const sinCursiva = (t) => t.trim().replace(/^\*(.*)\*$/, '$1').trim();
const sinNegrita = (t) => t.trim().replace(/^\*\*(.*)\*\*$/, '$1').trim();
const falla = (msg) => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};

/** Corta un texto en secciones por un encabezado (regex de línea completa). */
function secciones(texto, patron) {
  const lineas = texto.split('\n');
  const salida = [];
  let actual = null;
  for (const l of lineas) {
    const m = l.match(patron);
    if (m) {
      actual = { m, lineas: [] };
      salida.push(actual);
    } else if (actual) actual.lineas.push(l);
  }
  return salida;
}

/** Preguntas «**12.** enunciado» con opciones «- A) …» o «A) …». */
function preguntasDe(lineas) {
  const salida = [];
  let actual = null;
  for (const l of lineas) {
    const p = l.match(/^\*\*(\d+)\.\*\*\s+(.*)$/);
    if (p) {
      actual = { numero: Number(p[1]), enunciado: p[2].trim(), opciones: [] };
      salida.push(actual);
      continue;
    }
    const o = l.match(/^\s*(?:-\s+)?([A-D])\)\s+(.*?)\s*$/);
    if (o && actual) actual.opciones.push({ id: o[1], texto: o[2] });
  }
  return salida;
}

/* ───────────────────────── Lectura ───────────────────────── */

/** Un bloque ```texto (NNN | contenido) → texto corrido con «(5)» o versos con su corte. */
function cuerpoDeLineas(bloque, poema) {
  const parrafos = [];
  let actual = [];
  for (const l of bloque) {
    const m = l.match(/^\s*(\d+)?\s*\|\s?(.*)$/);
    if (!m) continue;
    const numero = m[1] ? Number(m[1]) : null;
    let contenido = m[2];
    if (numero === null) {
      // Línea vacía entre estrofas.
      if (actual.length) parrafos.push(actual);
      actual = [];
      continue;
    }
    const nuevo = /^¶\s?/.test(contenido);
    contenido = contenido.replace(/^¶\s?/, '').trim();
    if (nuevo && actual.length) {
      parrafos.push(actual);
      actual = [];
    }
    actual.push(numero % 5 === 0 ? `(${numero}) ${contenido}` : contenido);
  }
  if (actual.length) parrafos.push(actual);
  return parrafos.map((p) => p.join(poema ? '\n' : ' ')).join('\n\n');
}

/** La gráfica de barras de la lectura (JSON del .md) → SVG en blanco y negro, como pide la skill. */
function svgBarras(g) {
  const ancho = 640;
  const izq = 24;
  const der = 40;
  const util = ancho - izq - der;
  const x = (v) => izq + (v / g.eje_x.max) * util;
  const altoBarra = 26;
  const paso = 62;
  const arriba = 56;
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let y = arriba;
  const barras = g.barras
    .map((b) => {
      const bloque = `
  <text x="${izq}" y="${y}" font-size="15">${esc(b.etiqueta)}</text>
  <rect x="${izq}" y="${y + 8}" width="${(x(b.valor) - izq).toFixed(1)}" height="${altoBarra}" fill="#c8c8c8" stroke="#000" stroke-width="1"/>
  <text x="${(x(b.valor) + 6).toFixed(1)}" y="${y + 8 + altoBarra / 2 + 5}" font-size="15">${b.valor} ${esc(g.unidad)}</text>`;
      y += paso;
      return bloque;
    })
    .join('');
  const ejeY = y;
  const marcas = [];
  for (let v = g.eje_x.min; v <= g.eje_x.max; v += g.eje_x.marcas_cada) {
    marcas.push(
      `<line x1="${x(v).toFixed(1)}" y1="${ejeY}" x2="${x(v).toFixed(1)}" y2="${ejeY + 6}" stroke="#000"/><text x="${x(v).toFixed(1)}" y="${ejeY + 22}" font-size="13" text-anchor="middle">${v}</text>`,
    );
  }
  const alto = ejeY + 62;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}" font-family="Arial, Helvetica, sans-serif" fill="#000">
  <rect width="100%" height="100%" fill="#fff"/>
  <text x="${ancho / 2}" y="26" font-size="16" font-weight="bold" text-anchor="middle">${esc(g.titulo)}</text>${barras}
  <line x1="${izq}" y1="${ejeY}" x2="${x(g.eje_x.max)}" y2="${ejeY}" stroke="#000"/>
  ${marcas.join('\n  ')}
  <text x="${ancho / 2}" y="${alto - 10}" font-size="13" font-style="italic" text-anchor="middle">${esc(g.nota_debajo)}</text>
</svg>
`;
}

function importarLectura(md) {
  const cuadernillo = md.slice(md.indexOf('## 2. Cuadernillo'), md.indexOf('## 3. Clave'));
  const clave = md.slice(md.indexOf('## 3. Clave'), md.indexOf('## 4. Retroalimentación'));
  const retro = md.slice(md.indexOf('## 4. Retroalimentación'));

  const claves = {};
  for (const m of clave.matchAll(/^\|\s*(\d+)\s*\|\s*([A-D])\s*\|/gm)) claves[Number(m[1])] = m[2];
  const retros = {};
  for (const s of secciones(retro, /^### Ítem (\d+) \(clave ([A-D])\)/)) {
    const n = Number(s.m[1]);
    if (claves[n] !== s.m[2]) falla(`Lectura ${n}: la clave de la retroalimentación (${s.m[2]}) no coincide con la tabla (${claves[n]}).`);
    retros[n] = s.lineas
      .filter((l) => l.startsWith('>'))
      .map((l) => l.replace(/^>\s?/, ''))
      .join('\n')
      .trim();
  }

  const grupos = [];
  const preguntas = {};
  const figuras = {};
  secciones(cuadernillo, /^### 2\.(\d+) Lectura.*$/).forEach((s, i) => {
    const id = `lectura-${VERSION}-g${i + 1}`;
    const lineas = s.lineas;
    const grupo = { id, encabezado: '', notas: [], textos: [], preguntas: [] };
    // Recorre la lectura: rótulos «Lectura A», introducción, bloque de texto, nota, gráfica y fuente.
    const textos = [];
    let actual = { titulo: '', introduccion: '', cuerpo: '', fuente: '' };
    let bloque = null;
    let json = null;
    for (const l of lineas) {
      if (bloque) {
        if (l.startsWith('```')) {
          actual.cuerpo = cuerpoDeLineas(bloque, /poema/i.test(s.m[0]));
          bloque = null;
        } else bloque.push(l);
        continue;
      }
      if (json) {
        if (l.startsWith('```')) {
          figuras[id] = JSON.parse(json.join('\n'));
          json = null;
        } else json.push(l);
        continue;
      }
      if (l.startsWith('```texto')) bloque = [];
      else if (l.startsWith('```json')) json = [];
      else if (/^\*\*Los ejercicios/.test(l)) grupo.encabezado = sinNegrita(l);
      else if (/^\*\*Lectura [AB]\*\*$/.test(l)) {
        if (actual.cuerpo) textos.push(actual);
        actual = { titulo: sinNegrita(l), introduccion: '', cuerpo: '', fuente: '' };
      } else if (/^\*Fuente:/.test(l)) actual.fuente = sinCursiva(l);
      else if (/^\*La lectura/.test(l)) actual.introduccion = sinCursiva(l);
      else if (/^>\s*[¹²³]/.test(l)) grupo.notas.push(l.replace(/^>\s*([¹²³])\s*/, (_, n) => `${n} *`) + '*');
      else if (/^\*\*\d+\.\*\*/.test(l)) break;
    }
    if (actual.cuerpo) textos.push(actual);

    if (textos.length === 1) {
      grupo.introduccion = textos[0].introduccion;
      grupo.cuerpo = textos[0].cuerpo;
      grupo.fuente = textos[0].fuente;
    } else {
      grupo.textos = textos.map(({ titulo, introduccion, cuerpo, fuente }) => ({ titulo, introduccion, cuerpo, fuente }));
    }

    if (figuras[id]) {
      const g = figuras[id];
      grupo.figura = `/simulacro/figuras/${id}.svg`;
      grupo.descripcionFigura = `${g.titulo}. Gráfica de barras horizontales en ${g.unidad}, con un eje de ${g.eje_x.min} a ${g.eje_x.max}: ${g.barras
        .map((b) => `${b.etiqueta}, ${b.valor} ${g.unidad}`)
        .join('; ')}. ${g.nota_debajo}`;
    }

    for (const p of preguntasDe(lineas)) {
      const pid = `lectura-${VERSION}-${p.numero}`;
      if (p.opciones.length !== 4) falla(`Lectura ${p.numero}: tiene ${p.opciones.length} opciones.`);
      if (!claves[p.numero]) falla(`Lectura ${p.numero}: no tiene clave.`);
      if (!retros[p.numero]) falla(`Lectura ${p.numero}: no tiene retroalimentación.`);
      preguntas[pid] = {
        id: pid,
        parte: 'lectura',
        numero: p.numero,
        grupo: id,
        tipo: 'opcion',
        enunciado: p.enunciado,
        opciones: p.opciones,
        clave: claves[p.numero],
        retroalimentacion: retros[p.numero],
      };
      grupo.preguntas.push(pid);
    }
    grupos.push(grupo);
  });
  return { grupos, preguntas, figuras };
}

/* ───────────────────────── Redacción ───────────────────────── */

function importarRedaccion(md) {
  const cuadernillo = md.slice(md.indexOf('## Cuadernillo'), md.indexOf('## Clave'));
  const clave = md.slice(md.indexOf('## Clave'), md.indexOf('## Retroalimentación'));
  const retro = md.slice(md.indexOf('## Retroalimentación'), md.indexOf('## Fuentes'));
  const fuentes = md.slice(md.indexOf('## Fuentes'));

  const nota = md.match(/^\*\*NOTA:\*\*\s*(.*)$/m)?.[1];
  const instrucciones = md.match(/^\*\*INSTRUCCIONES:\*\*\s*(.*)$/m)?.[1];

  const claves = {};
  for (const m of clave.matchAll(/(\d+)\s+([A-D])\b/g)) claves[Number(m[1])] = m[2];
  const retros = {};
  for (const s of secciones(retro, /^\*\*(\d+)\. Respuesta correcta: \(([A-D])\)\*\*$/)) {
    const n = Number(s.m[1]);
    if (claves[n] !== s.m[2]) falla(`Redacción ${n}: la clave de la retroalimentación (${s.m[2]}) no coincide con la clave (${claves[n]}).`);
    retros[n] = s.lineas.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  const fuentePorSegmento = {};
  for (const m of fuentes.matchAll(/^- Segmento ([IV]+):\s*(.*)$/gm)) fuentePorSegmento[m[1]] = m[2].trim();

  const grupos = [];
  const preguntas = {};
  secciones(cuadernillo, /^### Segmento ([IV]+)$/).forEach((s, i) => {
    const id = `redaccion-${VERSION}-g${i + 1}`;
    const inicioPreguntas = s.lineas.findIndex((l) => /^\*\*\d+\.\*\*/.test(l));
    const antes = s.lineas.slice(0, inicioPreguntas);
    const encabezado = sinCursiva(antes.find((l) => /^\*Utilice/.test(l)) ?? '');
    const cuerpo = antes
      .filter((l) => l.trim() && !/^\*Utilice/.test(l) && !/^<small>/.test(l.trim()))
      .map((l) => l.trim())
      .join('\n\n');
    const grupo = {
      id,
      encabezado,
      cuerpo,
      fuente: fuentePorSegmento[s.m[1]] ? `Fuente: ${fuentePorSegmento[s.m[1]]}` : undefined,
      notas: [],
      textos: [],
      preguntas: [],
    };
    for (const p of preguntasDe(s.lineas.slice(inicioPreguntas))) {
      const pid = `redaccion-${VERSION}-${p.numero}`;
      if (p.opciones.length !== 4) falla(`Redacción ${p.numero}: tiene ${p.opciones.length} opciones.`);
      if (!claves[p.numero]) falla(`Redacción ${p.numero}: no tiene clave.`);
      if (!retros[p.numero]) falla(`Redacción ${p.numero}: no tiene retroalimentación.`);
      preguntas[pid] = {
        id: pid,
        parte: 'redaccion',
        numero: p.numero,
        grupo: id,
        tipo: 'opcion',
        enunciado: p.enunciado,
        opciones: p.opciones,
        clave: claves[p.numero],
        retroalimentacion: retros[p.numero],
      };
      grupo.preguntas.push(pid);
    }
    grupos.push(grupo);
  });
  const textoInstrucciones = `**NOTA**\n\n${nota}\n\n**INSTRUCCIONES**\n\n${instrucciones}`;
  return { grupos, preguntas, instrucciones: textoInstrucciones };
}

/* ───────────────────────── Matemáticas ───────────────────────── */

/** «1/12» → también «.083» (la hoja de respuestas acepta el decimal truncado a tres cifras). */
function aceptadasDe(clave) {
  const valores = clave.split(/\s+o\s+/).map((v) => v.trim());
  const salida = [...valores];
  for (const v of valores) {
    const f = v.match(/^(\d+)\/(\d+)$/);
    if (!f) continue;
    const n = Number(f[1]) / Number(f[2]);
    const truncado = Math.floor(n * 1000) / 1000;
    if (n < 1 && truncado !== n) salida.push(truncado.toFixed(3).replace(/^0/, ''));
  }
  return [...new Set(salida)];
}

/**
 * La skill escribe cada distractor como «- (A) $\\dfrac{1}{2}$: 1/2: explicación»: el valor en LaTeX
 * y otra vez en texto plano. Se quita la copia en texto plano (corta y sin palabras).
 */
function sinValorRepetido(texto) {
  return texto.replace(/^(- \([A-D]\) [^:\n]+): ([^:\n]{1,24}): /gm, (todo, inicio, copia) =>
    /[A-Za-zÁÉÍÓÚáéíóúñ]{3,}/.test(copia) ? todo : `${inicio}: `,
  );
}

function importarMatematicas(md, alt) {
  const cuadernillo = md.slice(md.indexOf('## 1. Cuadernillo'), md.indexOf('## 2. Clave'));
  const clave = md.slice(md.indexOf('## 2. Clave'), md.indexOf('## 3. Retroalimentación'));
  const finRetro = md.indexOf('## 4.');
  const retro = md.slice(md.indexOf('## 3. Retroalimentación'), finRetro === -1 ? undefined : finRetro);

  const claves = {};
  for (const m of clave.matchAll(/^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|/gm)) claves[Number(m[1])] = m[2];
  const retros = {};
  for (const s of secciones(retro, /^### Ejercicio (\d+) \(clave (.+)\)$/)) {
    const n = Number(s.m[1]);
    if (claves[n] !== s.m[2]) falla(`Matemáticas ${n}: la clave de la retroalimentación (${s.m[2]}) no coincide con la tabla (${claves[n]}).`);
    retros[n] = sinValorRepetido(s.lineas.join('\n').replace(/\n-{3,}\s*$/, '').replace(/\n{3,}/g, '\n\n').trim());
  }

  // Encabezado: instrucciones, hoja de referencia y notas (hasta la primera raya «---»).
  const lineas = cuadernillo.split('\n');
  const primeraRaya = lineas.findIndex((l) => l.trim() === '---');
  const cabeza = lineas.slice(0, primeraRaya);
  const iInstr = cabeza.findIndex((l) => l.trim() === '**INSTRUCCIONES**');
  const parrafos = cabeza
    .slice(iInstr + 1)
    .join('\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const instrucciones = `**INSTRUCCIONES**\n\n${parrafos[0]}`;
  const referencia = parrafos
    .slice(1)
    .filter((p) => !p.startsWith('!['))
    .map((p) => {
      const simbolos = p.match(/^\*\*Definición de símbolos:\*\*\s*(.*)$/s);
      if (simbolos) return `**Definición de símbolos:**\n\n${simbolos[1].split(/\s+·\s+/).map((s) => `* ${s.trim()}`).join('\n')}`;
      // «(1) … (2) …» en una línea → lista numerada, como en el folleto.
      const partes = p.match(/^(.*entonces)\s+\(1\)\s+(.*?)\s+\(2\)\s+(.*)$/s);
      if (partes) return `${partes[1]}:\n\n1. ${partes[2]}\n2. ${partes[3]}`;
      return p.replace(/\s+\n/g, '\n');
    })
    .join('\n\n');

  // Cuerpo: figuras «![…](img/fig_NN.png)» encima de su pregunta, el anuncio de la figura compartida,
  // preguntas «**N.**» con opciones «A) …» y, antes del 46, las instrucciones de respuesta abierta.
  const cuerpo = lineas.slice(primeraRaya + 1);
  const preguntas = {};
  const items = [];
  let actual = null;
  let figuraPendiente = null;
  let anuncio = null;
  let bloqueAbiertas = null;
  for (const l of cuerpo) {
    const t = l.trim();
    if (bloqueAbiertas !== null) {
      if (t === '---' && bloqueAbiertas.some((x) => x.trim())) {
        bloqueAbiertas = bloqueAbiertas.join('\n').trim();
        continue;
      }
      if (typeof bloqueAbiertas !== 'string') {
        bloqueAbiertas.push(l);
        continue;
      }
    }
    if (t === '---') {
      if (items.length && bloqueAbiertas === null) bloqueAbiertas = [];
      continue;
    }
    if (/^\*\*DETÉNGASE\*\*/.test(t)) break;
    const fig = t.match(/^!\[[^\]]*\]\(img\/fig_(\d+)\.png\)$/);
    if (fig) {
      figuraPendiente = Number(fig[1]);
      continue;
    }
    const an = t.match(/^\*\*(Utilice la siguiente .*)\*\*$/);
    if (an) {
      anuncio = an[1];
      continue;
    }
    const p = t.match(/^\*\*(\d+)\.\*\*\s+(.*)$/);
    if (p) {
      actual = { numero: Number(p[1]), enunciado: p[2].trim(), opciones: [], figura: figuraPendiente, anuncio };
      figuraPendiente = null;
      anuncio = null;
      items.push(actual);
      continue;
    }
    const o = t.match(/^([A-D])\)\s+(.*?)\s*$/);
    if (o && actual) actual.opciones.push({ id: o[1], texto: o[2] });
  }
  if (typeof bloqueAbiertas !== 'string') falla('Matemáticas: no se encontraron las instrucciones de las preguntas abiertas (antes del 46).');
  const instruccionesAbiertas = bloqueAbiertas.replace(/^\*\*NOTA:\*\*\s*(.*)$/m, '**NOTA**\n\n$1');

  const descripcion = (clave) => {
    if (!alt[clave]) falla(`Matemáticas: falta el texto alternativo de la figura ${clave} en el .json de figuras.`);
    return alt[clave];
  };
  const g = (n, extra = {}) => ({ id: `matematicas-${VERSION}-g${n}`, notas: [], textos: [], preguntas: [], ...extra });
  const grupos = [
    g(1, { encabezado: 'Ejercicios de selección múltiple (1 al 45)' }),
    g(2),
    g(3),
    g(4, { encabezado: 'Ejercicios de suplir la respuesta (46 al 55)', instrucciones: instruccionesAbiertas }),
  ];
  // El anuncio dice qué ejercicios comparten la figura («… los ejercicios 16 y 17.»).
  let compartidos = [];
  for (const it of items) {
    const pid = `matematicas-${VERSION}-${it.numero}`;
    const abierta = it.numero >= 46;
    if (it.anuncio) {
      compartidos = [...it.anuncio.matchAll(/\d+/g)].map((m) => Number(m[0]));
      const g2 = grupos[1];
      g2.encabezado = it.anuncio;
      g2.figura = `/simulacro/figuras/${g2.id}.webp`;
      g2.descripcionFigura = descripcion(String(it.figura));
      it.figura = null;
    }
    const grupo = abierta
      ? grupos[3]
      : compartidos.includes(it.numero)
        ? grupos[1]
        : compartidos.length
          ? grupos[2]
          : grupos[0];

    if (!abierta && it.opciones.length !== 4) falla(`Matemáticas ${it.numero}: tiene ${it.opciones.length} opciones.`);
    if (abierta && it.opciones.length) falla(`Matemáticas ${it.numero}: la pregunta abierta trae opciones.`);
    if (!claves[it.numero]) falla(`Matemáticas ${it.numero}: no tiene clave.`);
    if (!abierta && !/^[A-D]$/.test(claves[it.numero])) falla(`Matemáticas ${it.numero}: la clave «${claves[it.numero]}» no es una letra.`);
    if (!retros[it.numero]) falla(`Matemáticas ${it.numero}: no tiene retroalimentación.`);
    const aceptadas = abierta ? aceptadasDe(claves[it.numero]) : undefined;
    preguntas[pid] = {
      id: pid,
      parte: 'matematicas',
      numero: it.numero,
      grupo: grupo.id,
      tipo: abierta ? 'abierta' : 'opcion',
      enunciado: it.enunciado,
      opciones: it.opciones,
      ...(it.figura ? { figura: `/simulacro/figuras/matematicas-${VERSION}-${it.numero}.webp`, descripcionFigura: descripcion(String(it.figura)) } : {}),
      clave: abierta ? aceptadas[0] : claves[it.numero],
      ...(abierta ? { aceptadas } : {}),
      retroalimentacion: retros[it.numero],
    };
    grupo.preguntas.push(pid);
  }
  return {
    // Sin figura compartida (v5) los grupos 2 y 3 quedan vacíos: no se guardan.
    grupos: grupos.filter((gr) => gr.preguntas.length),
    preguntas,
    instrucciones,
    referencia,
    figuraReferencia: `/simulacro/figuras/formulario-${VERSION}.webp`,
    descripcionFiguraReferencia: alt.formulario,
    figuraTriangulo: `/simulacro/figuras/referencia-${VERSION}.webp`,
    descripcionFiguraTriangulo: alt.referencia,
  };
}

/* ───────────────────────── Banco ───────────────────────── */

const banco = JSON.parse(leer(RUTA_BANCO));
const lectura = importarLectura(leer(rutaLectura));
const redaccion = importarRedaccion(leer(rutaRedaccion));
const matematicas = importarMatematicas(leer(rutaMatematicas), JSON.parse(leer(rutaMatematicas.replace(/\.md$/, '-figuras.json'))));

for (const [parteId, datos, esperadas] of [
  ['lectura', lectura, 45],
  ['redaccion', redaccion, 25],
  ['matematicas', matematicas, 55],
]) {
  const total = Object.keys(datos.preguntas).length;
  if (total !== esperadas) falla(`${parteId}: se esperaban ${esperadas} preguntas y salieron ${total}.`);
  const numeros = Object.values(datos.preguntas).map((p) => p.numero);
  if (numeros.some((n, i) => n !== i + 1)) falla(`${parteId}: la numeración no es continua del 1 al ${esperadas}.`);
}

// Cambia todas las preguntas por las de Key.
const mat = banco.partes.find((p) => p.id === 'matematicas');
const lec = banco.partes.find((p) => p.id === 'lectura');
lec.grupos = lectura.grupos;
lec.ejercicios = 45;
const red = banco.partes.find((p) => p.id === 'redaccion');
red.grupos = redaccion.grupos;
red.ejercicios = 25;
red.instrucciones = redaccion.instrucciones;
mat.grupos = matematicas.grupos;
mat.ejercicios = 55;
mat.instrucciones = matematicas.instrucciones;
mat.referencia = matematicas.referencia;
mat.figuraReferencia = matematicas.figuraReferencia;
mat.descripcionFiguraReferencia = matematicas.descripcionFiguraReferencia;
mat.figuraTriangulo = matematicas.figuraTriangulo;
mat.descripcionFiguraTriangulo = matematicas.descripcionFiguraTriangulo;
banco.preguntas = { ...lectura.preguntas, ...redaccion.preguntas, ...matematicas.preguntas };
banco.titulo = 'Simulacro de la PAA';
banco.fuente =
  'Pruebas de Key Institute: Lectura y Redacción con textos reales (skills paa-lectura y paa-redaccion) y Matemáticas con ejercicios gemelos de la prueba oficial (skill paa-matematicas)';

// La Prueba de práctica ya no tiene figuras en Lectura: la nueva gráfica se dibuja en SVG.
mkdirSync('public/simulacro/figuras', { recursive: true });
for (const [id, g] of Object.entries(lectura.figuras)) writeFileSync(`public/simulacro/figuras/${id}.svg`, svgBarras(g));

writeFileSync(RUTA_BANCO, `${JSON.stringify(banco, null, 2)}\n`);
console.log(
  `✓ Lectura: ${lectura.grupos.length} lecturas, ${Object.keys(lectura.preguntas).length} preguntas · Redacción: ${redaccion.grupos.length} segmentos, ${Object.keys(redaccion.preguntas).length} preguntas · Matemáticas: ${Object.keys(matematicas.preguntas).length} preguntas · ${Object.keys(lectura.figuras).length} gráfica(s)`,
);
