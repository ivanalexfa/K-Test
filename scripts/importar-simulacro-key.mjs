/**
 * Cambia la Lectura y la Redacción del simulacro por las pruebas de Key Institute (ADR examen/0006).
 *
 *   node scripts/importar-simulacro-key.mjs
 *     [docs/examen/simulacro-key/lectura-prueba-completa-1.md]
 *     [docs/examen/simulacro-key/redaccion-prueba-2.md]
 *
 * Lee los .md que generan las skills `paa-lectura` y `paa-redaccion` y reescribe, en
 * src/data/simulacroPaa.json, solo las partes de Lectura y Redacción con sus preguntas, claves y
 * retroalimentación. Matemáticas no se toca. Correr después de `importar-simulacro.mjs` si se
 * vuelve a importar la Prueba de práctica.
 *
 * Los textos se copian tal cual. Los números de línea de Lectura pasan a marcadores «(5)» al inicio
 * de su línea, como en la transcripción del folleto; los versos del poema conservan su corte.
 * Las preguntas llevan el prefijo `key1` (lectura-key1-12) para que los intentos guardados con la
 * Prueba de práctica no se confundan con estas (banco.ts los marca como versión anterior).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const [rutaLectura = 'docs/examen/simulacro-key/lectura-prueba-completa-1.md', rutaRedaccion = 'docs/examen/simulacro-key/redaccion-prueba-2.md'] =
  process.argv.slice(2);
const RUTA_BANCO = 'src/data/simulacroPaa.json';
const VERSION = 'key1';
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
      .filter((l) => l.trim() && !/^\*Utilice/.test(l))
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

/* ───────────────────────── Banco ───────────────────────── */

const banco = JSON.parse(leer(RUTA_BANCO));
const lectura = importarLectura(leer(rutaLectura));
const redaccion = importarRedaccion(leer(rutaRedaccion));

for (const [parteId, datos, esperadas] of [
  ['lectura', lectura, 45],
  ['redaccion', redaccion, 25],
]) {
  const total = Object.keys(datos.preguntas).length;
  if (total !== esperadas) falla(`${parteId}: se esperaban ${esperadas} preguntas y salieron ${total}.`);
  const numeros = Object.values(datos.preguntas).map((p) => p.numero);
  if (numeros.some((n, i) => n !== i + 1)) falla(`${parteId}: la numeración no es continua del 1 al ${esperadas}.`);
}

// Quita las preguntas anteriores de Lectura y Redacción y pone las nuevas.
for (const [id, p] of Object.entries(banco.preguntas)) {
  if (p.parte === 'lectura' || p.parte === 'redaccion') delete banco.preguntas[id];
}
const lec = banco.partes.find((p) => p.id === 'lectura');
lec.grupos = lectura.grupos;
lec.ejercicios = 45;
const red = banco.partes.find((p) => p.id === 'redaccion');
red.grupos = redaccion.grupos;
red.ejercicios = 25;
red.instrucciones = redaccion.instrucciones;
banco.preguntas = { ...lectura.preguntas, ...redaccion.preguntas, ...banco.preguntas };
banco.titulo = 'Simulacro de la PAA';
banco.fuente =
  'Lectura y Redacción: pruebas de Key Institute con textos reales (skills paa-lectura y paa-redaccion) · Matemáticas: Prueba de práctica de la PAA, College Board Puerto Rico y América Latina';

// La Prueba de práctica ya no tiene figuras en Lectura: la nueva gráfica se dibuja en SVG.
mkdirSync('public/simulacro/figuras', { recursive: true });
for (const [id, g] of Object.entries(lectura.figuras)) writeFileSync(`public/simulacro/figuras/${id}.svg`, svgBarras(g));

writeFileSync(RUTA_BANCO, `${JSON.stringify(banco, null, 2)}\n`);
console.log(
  `✓ Lectura: ${lectura.grupos.length} lecturas, ${Object.keys(lectura.preguntas).length} preguntas · Redacción: ${redaccion.grupos.length} segmentos, ${Object.keys(redaccion.preguntas).length} preguntas · ${Object.keys(lectura.figuras).length} gráfica(s)`,
);
