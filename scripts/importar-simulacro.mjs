/**
 * Importa la transcripción de la Prueba de práctica de la PAA (Markdown) al banco del simulacro.
 *
 *   node scripts/importar-simulacro.mjs "<ruta al .md>"   → escribe src/data/simulacroPaa.json
 *
 * El texto se copia tal cual (lecturas, enunciados, opciones y claves); el script solo lo
 * ordena en partes, grupos y preguntas. Ver docs/examen/cargar-simulacro.md y ADR examen/0003.
 *
 * Formato que espera (el de la transcripción de Key):
 *   ## Parte N (Nombre)            → una parte; **50 minutos** y **45 ejercicios** en sus primeras líneas
 *   ### Encabezado del grupo        → lectura o segmento; «del 1 al 11» o «16 y 17» fija su rango
 *   #### Lectura A / Lectura B      → textos de una lectura doble
 *   *texto en cursiva*              → introducción del grupo (primera línea en cursiva)
 *   ¹ *nota*                        → notas al pie del texto
 *   **12.** enunciado               → pregunta; sus opciones son líneas «A) …» o «(A) …»
 *   ## Claves …  | **N** | **B** | **B** | **D** |  → claves de las tres partes
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const [ruta] = process.argv.slice(2);
if (!ruta) {
  console.error('Uso: node scripts/importar-simulacro.mjs "<ruta al .md>"');
  process.exit(1);
}

const md = readFileSync(ruta, 'utf8').replace(/\r\n/g, '\n');
const lineas = md.split('\n');

const PARTES = {
  Lectura: { id: 'lectura', area: 'reading' },
  'Redacción': { id: 'redaccion', area: 'reading' },
  'Matemáticas': { id: 'matematicas', area: 'math' },
};

const limpiar = (texto) => texto.replace(/\n{3,}/g, '\n\n').trim();
const rango = (titulo) => {
  const del = titulo.match(/del (\d+) al (\d+)/);
  if (del) return [Number(del[1]), Number(del[2])];
  const y = titulo.match(/(\d+) y (\d+)/);
  if (y) return [Number(y[1]), Number(y[2])];
  return null;
};

const partes = [];
let parte = null;
let grupo = null;
let pregunta = null;
let enClaves = false;
const filasClaves = [];

const cerrarPregunta = () => {
  if (!pregunta) return;
  const opciones = [];
  const enunciado = [];
  for (const l of pregunta.lineas) {
    const m = l.match(/^\(?([A-D])\)\s+(.*)$/);
    if (m && (opciones.length > 0 || enunciado.join('').trim())) opciones.push({ id: m[1], texto: m[2].trim() });
    else if (opciones.length > 0) opciones[opciones.length - 1].texto += `\n${l}`;
    else enunciado.push(l);
  }
  grupo.preguntas.push({
    id: `${parte.id}-${pregunta.numero}`,
    parte: parte.id,
    numero: pregunta.numero,
    grupo: grupo.id,
    tipo: opciones.length ? 'opcion' : 'abierta',
    enunciado: limpiar(enunciado.join('\n')),
    opciones: opciones.map((o) => ({ id: o.id, texto: o.texto.trim() })),
  });
  pregunta = null;
};

const nuevoGrupo = (encabezado, rangoGrupo) => {
  cerrarPregunta();
  grupo = {
    id: `${parte.id}-g${parte.grupos.length + 1}`,
    encabezado,
    rango: rangoGrupo,
    lineas: [],
    textos: [],
    preguntas: [],
  };
  parte.grupos.push(grupo);
};

for (const linea of lineas) {
  const l = linea.trimEnd();

  if (l.startsWith('## ')) {
    cerrarPregunta();
    const m = l.match(/^## Parte (\d) \((.+)\)/);
    if (m && PARTES[m[2]]) {
      parte = { numero: Number(m[1]), titulo: m[2], ...PARTES[m[2]], minutos: 0, ejercicios: 0, preambulo: [], referencia: [], grupos: [] };
      partes.push(parte);
      grupo = null;
      enClaves = false;
    } else {
      enClaves = /Claves/.test(l);
      parte = enClaves ? null : parte && null;
    }
    continue;
  }
  if (enClaves) {
    const fila = l.match(/^\|\s*\*\*(\d+)\*\*\s*\|(.*)\|\s*$/);
    if (fila) filasClaves.push({ numero: Number(fila[1]), celdas: fila[2].split('|').map((c) => c.trim()) });
    continue;
  }
  if (!parte) continue;

  // Fin de la parte: lo que sigue a DETÉNGASE son instrucciones del folleto.
  if (/^\*\*DETÉNGASE\*\*/.test(l)) {
    cerrarPregunta();
    grupo = null;
    parte.cerrada = true;
    continue;
  }
  if (parte.cerrada || l === '---') continue;

  const minutos = l.match(/^\*\*(\d+) minutos\*\*$/);
  if (minutos) { parte.minutos = Number(minutos[1]); continue; }
  const ejercicios = l.match(/^\*\*(\d+) ejercicios\*\*$/);
  if (ejercicios) { parte.ejercicios = Number(ejercicios[1]); continue; }

  if (l.startsWith('### ')) {
    const titulo = l.slice(4).trim();
    if (/Información de Referencia/i.test(titulo)) {
      cerrarPregunta();
      grupo = null;
      parte.enReferencia = true;
      continue;
    }
    parte.enReferencia = false;
    nuevoGrupo(titulo, rango(titulo));
    continue;
  }
  if (l.startsWith('#### ') && grupo) {
    grupo.textos.push({ titulo: l.slice(5).trim(), lineas: [] });
    continue;
  }

  const inicio = l.match(/^\*\*(\d+)\.\*\*\s?(.*)$/);
  if (inicio && grupo) {
    cerrarPregunta();
    const numero = Number(inicio[1]);
    // Una pregunta fuera del rango del grupo abre un grupo sin texto (por ejemplo, después de una gráfica).
    if (grupo.rango && (numero < grupo.rango[0] || numero > grupo.rango[1])) nuevoGrupo(null, null);
    pregunta = { numero, lineas: [inicio[2]] };
    continue;
  }

  if (pregunta) pregunta.lineas.push(l);
  else if (grupo) (grupo.textos.at(-1)?.lineas ?? grupo.lineas).push(l);
  else if (parte.enReferencia) parte.referencia.push(l);
  else parte.preambulo.push(l);
}
cerrarPregunta();

// Claves: columnas Parte 1, Parte 2, Parte 3.
const claves = { lectura: {}, redaccion: {}, matematicas: {} };
for (const { numero, celdas } of filasClaves) {
  ['lectura', 'redaccion', 'matematicas'].forEach((p, i) => {
    const celda = celdas[i] ?? '';
    if (!celda || celda === '—') return;
    const valor = celda.replace(/\*\(.*?\)\*/g, '').replace(/\*/g, '').trim();
    const extra = celda.match(/\*\(o ([^)]+)\)\*/);
    const aceptadas = valor.split(',').map((v) => v.trim()).filter(Boolean);
    if (extra) aceptadas.push(extra[1].trim());
    claves[p][numero] = aceptadas;
  });
}

/**
 * Figuras: si existe public/simulacro/figuras/<id>.webp (recortada del PDF), se muestra la imagen
 * y la descripción de la transcripción pasa a ser su texto alternativo.
 */
const FIGURAS = 'public/simulacro/figuras';
const figuraDe = (id) => (existsSync(`${FIGURAS}/${id}.webp`) ? `/simulacro/figuras/${id}.webp` : undefined);
const separarFigura = (texto, id) => {
  const figura = figuraDe(id);
  const lineasTexto = texto.split('\n');
  const inicio = lineasTexto.findIndex((l) => /^\*\*\[Descripción detallada de/.test(l.trim()));
  if (!figura || inicio < 0) return { texto, figura: undefined, descripcion: undefined };
  // El bloque de la descripción: el marcador, su primer párrafo y las listas que lo siguen
  // (renglones que empiezan con «*», sangría o una nota entre paréntesis en cursiva).
  let fin = inicio + 1;
  while (fin < lineasTexto.length && lineasTexto[fin].trim() !== '') fin += 1;
  while (fin < lineasTexto.length) {
    let siguiente = fin;
    while (siguiente < lineasTexto.length && lineasTexto[siguiente].trim() === '') siguiente += 1;
    if (siguiente >= lineasTexto.length || !/^(\s|\*)/.test(lineasTexto[siguiente])) break;
    fin = siguiente;
    while (fin < lineasTexto.length && lineasTexto[fin].trim() !== '') fin += 1;
  }
  const titulo = lineasTexto[inicio].match(/:\s*"([^"]+)"/)?.[1];
  const descripcion = [titulo, ...lineasTexto.slice(inicio + 1, fin)]
    .filter(Boolean)
    .join(' ')
    .replace(/\*\*/g, '')
    .replace(/(^|\s)\*\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const resto = [...lineasTexto.slice(0, inicio), ...lineasTexto.slice(fin)].join('\n');
  return { texto: limpiar(resto), figura, descripcion };
};

// Separa la introducción en cursiva y las notas al pie del cuerpo de cada texto.
const armarTexto = (lineasTexto) => {
  const notas = [];
  const cuerpo = [];
  for (const l of lineasTexto) {
    if (/^[¹²³⁴⁵⁶⁷⁸⁹]/.test(l.trim())) notas.push(l.trim());
    else cuerpo.push(l);
  }
  return { cuerpo: limpiar(cuerpo.join('\n')), notas };
};

const preguntas = {};
const salida = {
  titulo: 'Prueba de práctica de la PAA',
  fuente: 'College Board Puerto Rico y América Latina · transcripción de Key Institute',
  partes: partes.map((p) => ({
    id: p.id,
    numero: p.numero,
    titulo: p.titulo,
    area: p.area,
    minutos: p.minutos,
    ejercicios: p.ejercicios,
    instrucciones: limpiar(p.preambulo.join('\n')),
    referencia: limpiar(p.referencia.join('\n')) || undefined,
    figuraReferencia: p.id === 'matematicas' ? figuraDe('referencia-formulas') : undefined,
    grupos: p.grupos.map((g) => {
      const base = armarTexto(g.lineas);
      // La primera línea en cursiva del grupo es su introducción.
      const m = base.cuerpo.match(/^\*([^*\n][^\n]*?)\*\s*(?:\n|$)/);
      const introduccion = m ? m[1].trim() : undefined;
      const cuerpo = m ? limpiar(base.cuerpo.slice(m[0].length)) : base.cuerpo;
      const textos = g.textos.map((t) => {
        const tx = armarTexto(t.lineas);
        return { titulo: t.titulo, cuerpo: tx.cuerpo, notas: tx.notas };
      });
      const esInstruccion = g.encabezado && /^Ejercicios de/.test(g.encabezado);
      g.preguntas.forEach((q) => {
        const aceptadas = claves[p.id][q.numero];
        const f = separarFigura(q.enunciado, q.id);
        preguntas[q.id] = {
          ...q,
          enunciado: f.texto,
          figura: f.figura,
          descripcionFigura: f.descripcion,
          clave: aceptadas?.[0] ?? null,
          aceptadas: q.tipo === 'abierta' ? aceptadas ?? [] : undefined,
        };
      });
      const fg = separarFigura(cuerpo ?? '', g.id);
      return {
        id: g.id,
        encabezado: g.encabezado ?? undefined,
        introduccion,
        // En matemáticas, «Ejercicios de…» trae instrucciones, no un texto para leer.
        instrucciones: esInstruccion ? cuerpo || undefined : undefined,
        cuerpo: esInstruccion ? undefined : fg.texto || undefined,
        figura: fg.figura,
        descripcionFigura: fg.descripcion,
        notas: [...base.notas, ...textos.flatMap((t) => t.notas)],
        textos: textos.map(({ titulo, cuerpo: c }) => ({ titulo, cuerpo: c })),
        preguntas: g.preguntas.map((q) => q.id),
      };
    }),
  })),
  preguntas,
};

writeFileSync('src/data/simulacroPaa.json', `${JSON.stringify(salida, null, 2)}\n`);

for (const p of salida.partes) {
  const n = p.grupos.reduce((s, g) => s + g.preguntas.length, 0);
  console.log(`${p.titulo}: ${n} preguntas en ${p.grupos.length} grupos · ${p.minutos} min`);
}
console.log('Escrito src/data/simulacroPaa.json');
