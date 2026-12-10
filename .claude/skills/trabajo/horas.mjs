#!/usr/bin/env node
// Horas trabajadas por PR: del primer prompt de la sesión a la apertura del PR.
// Uso:
//   node .claude/skills/trabajo/horas.mjs registrar --pr 52 [--sesion <id>]
//   node .claude/skills/trabajo/horas.mjs estado [--sesion <id>]
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const DOC = resolve('docs/HORAS-DE-TRABAJO.md');
const INICIO = '<!-- horas:inicio -->';
const FIN = '<!-- horas:fin -->';
const ENCABEZADO = '| Fecha | PR | Tarea | Inicio | PR abierto | Horas | Sesión |\n| :--- | :--- | :--- | :--- | :--- | ---: | :--- |';

function args() {
  const [modo, ...resto] = process.argv.slice(2);
  const opciones = {};
  for (let i = 0; i < resto.length; i += 2) opciones[resto[i].replace(/^--/, '')] = resto[i + 1];
  return { modo, opciones };
}

function carpetaDelProyecto() {
  const nombre = process.cwd().replace(/[^a-zA-Z0-9]/g, '-');
  return join(homedir(), '.claude', 'projects', nombre);
}

function archivoDeSesion(sesion) {
  const carpeta = carpetaDelProyecto();
  if (sesion && !sesion.includes('CLAUDE_SESSION_ID')) {
    const archivo = join(carpeta, `${sesion}.jsonl`);
    if (existsSync(archivo)) return archivo;
  }
  const todos = readdirSync(carpeta)
    .filter((f) => f.endsWith('.jsonl'))
    .map((f) => join(carpeta, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  if (!todos.length) throw new Error(`No hay conversaciones en ${carpeta}`);
  return todos[0];
}

// Prompts escritos por la persona (no resultados de herramientas ni mensajes del sistema).
function promptsHumanos(archivo) {
  const prompts = [];
  for (const linea of readFileSync(archivo, 'utf8').split('\n')) {
    if (!linea.trim()) continue;
    let e;
    try { e = JSON.parse(linea); } catch { continue; }
    if (e.type !== 'user' || e.isMeta || e.isSidechain || !e.timestamp) continue;
    const humano = e.origin ? e.origin.kind === 'human' : typeof e.message?.content === 'string';
    if (humano) prompts.push(new Date(e.timestamp));
  }
  return prompts;
}

function leerDoc() {
  if (!existsSync(DOC)) throw new Error(`Falta ${DOC}`);
  const texto = readFileSync(DOC, 'utf8');
  const a = texto.indexOf(INICIO);
  const b = texto.indexOf(FIN);
  if (a < 0 || b < 0) throw new Error('Faltan los marcadores de la tabla en HORAS-DE-TRABAJO.md');
  const filas = texto.slice(a + INICIO.length, b).split('\n')
    .filter((l) => l.startsWith('|') && !l.startsWith('| Fecha') && !l.startsWith('| :') && !l.startsWith('| **Total'));
  return { texto, a, b, filas };
}

const celdas = (fila) => fila.split('|').slice(1, -1).map((c) => c.trim());
const fmtFecha = (d) => d.toLocaleDateString('es-SV', { day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtHora = (d) => d.toLocaleString('es-SV', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
function fmtHoras(ms) {
  const min = Math.round(ms / 60000);
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}
const aMinutos = (t) => { const m = t.match(/(\d+) h (\d+) min/); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; };

// La tarea empieza en el primer prompt de la sesión, o en el primero después del último PR registrado en ella.
function inicioDeTarea(prompts, sesionId, filas, hasta) {
  const registrados = filas.map(celdas).filter((c) => c[6] === sesionId.slice(0, 8)).map((c) => c[7]).filter(Boolean)
    .map((iso) => new Date(iso)).filter((d) => d < hasta).sort((x, y) => y - x);
  const desde = registrados[0];
  return prompts.find((p) => (!desde || p > desde) && p <= hasta) ?? prompts[0];
}

function main() {
  const { modo, opciones } = args();
  const archivo = archivoDeSesion(opciones.sesion);
  const sesionId = archivo.split(/[\\/]/).pop().replace('.jsonl', '');
  const prompts = promptsHumanos(archivo);
  if (!prompts.length) throw new Error('No encontré prompts en la conversación');
  const doc = leerDoc();
  // Al final de cada fila va la hora exacta del PR (ISO) en un comentario; aquí pasa a ser la columna 8.
  const filas = doc.filas.map((f) => f.replace(/\| <!-- (\S+) -->$/, '| $1 |'));

  if (modo === 'estado') {
    const ahora = new Date();
    const inicio = inicioDeTarea(prompts, sesionId, filas, ahora);
    console.log(`Tarea actual: desde ${fmtHora(inicio)}, van ${fmtHoras(ahora - inicio)} (sesión ${sesionId.slice(0, 8)}).`);
    return;
  }
  if (modo !== 'registrar' || !opciones.pr) {
    console.error('Uso: horas.mjs registrar --pr <n.º> [--sesion <id>] | estado [--sesion <id>]');
    process.exit(1);
  }

  const pr = JSON.parse(execFileSync('gh', ['pr', 'view', opciones.pr, '--json', 'number,url,title,createdAt'], { encoding: 'utf8' }));
  if (doc.filas.some((f) => celdas(f)[1].includes(`#${pr.number}]`))) {
    console.log(`El PR #${pr.number} ya está registrado.`);
    return;
  }
  const fin = new Date(pr.createdAt);
  const inicio = inicioDeTarea(prompts, sesionId, filas, fin);
  if (inicio > fin) throw new Error(`El PR #${pr.number} se abrió antes de esta sesión; regístralo desde la sesión en que se abrió.`);
  const titulo = pr.title.replace(/\|/g, '/');
  const nueva = `| ${fmtFecha(fin)} | [#${pr.number}](${pr.url}) | ${titulo} | ${fmtHora(inicio)} | ${fmtHora(fin)} | ${fmtHoras(fin - inicio)} | ${sesionId.slice(0, 8)} | <!-- ${fin.toISOString()} -->`;

  const todas = [...doc.filas, nueva];
  const total = todas.reduce((s, f) => s + aMinutos(celdas(f)[5]), 0);
  const tabla = `\n${ENCABEZADO}\n${todas.join('\n')}\n| **Total** | | | | | **${fmtHoras(total * 60000)}** | |\n`;
  writeFileSync(DOC, doc.texto.slice(0, doc.a + INICIO.length) + tabla + doc.texto.slice(doc.b), 'utf8');
  console.log(`PR #${pr.number}: de ${fmtHora(inicio)} a ${fmtHora(fin)}, ${fmtHoras(fin - inicio)}. Total: ${fmtHoras(total * 60000)}.`);
}

try { main(); } catch (e) { console.error(e.message); process.exit(1); }
