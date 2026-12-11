#!/usr/bin/env node
// Horas trabajadas por PR: del primer prompt de la tarea a la apertura del PR.
// Cada PR guarda su propio archivo en docs/horas/<n.º>.md, así los PR nunca chocan.
// Uso (desde la raíz del repo):
//   node .claude/skills/trabajo/horas.mjs registrar --pr 52 [--sesion <id>]
//   node .claude/skills/trabajo/horas.mjs estado [--sesion <id>]
//   node .claude/skills/trabajo/horas.mjs resumen      (rehace la tabla de docs/HORAS-DE-TRABAJO.md)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const CARPETA = resolve('docs/horas');
const RESUMEN = resolve('docs/HORAS-DE-TRABAJO.md');
const INICIO = '<!-- horas:inicio -->';
const FIN = '<!-- horas:fin -->';

function args() {
  const [modo, ...resto] = process.argv.slice(2);
  const opciones = {};
  for (let i = 0; i < resto.length; i += 2) opciones[resto[i].replace(/^--/, '')] = resto[i + 1];
  return { modo, opciones };
}

function archivoDeSesion(sesion) {
  const carpeta = join(homedir(), '.claude', 'projects', process.cwd().replace(/[^a-zA-Z0-9]/g, '-'));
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
  return prompts.sort((a, b) => a - b);
}

// Pausas: un hueco de más de 30 min sin actividad en la conversación (ni prompts ni herramientas
// ni agentes) no cuenta como trabajo. Se descuenta solo.
const PAUSA_MIN = 30;
function marcas(archivo) {
  const t = [];
  for (const linea of readFileSync(archivo, 'utf8').split('\n')) {
    if (!linea.trim()) continue;
    try { const e = JSON.parse(linea); if (e.timestamp) t.push(new Date(e.timestamp)); } catch { /* línea rota */ }
  }
  return t.sort((a, b) => a - b);
}
function tiempoActivo(archivo, inicio, fin) {
  const t = [inicio, ...marcas(archivo).filter((d) => d > inicio && d < fin), fin];
  let activo = 0;
  for (let i = 1; i < t.length; i++) {
    const hueco = (t[i] - t[i - 1]) / 60000;
    if (hueco <= PAUSA_MIN) activo += hueco;
  }
  const total = (fin - inicio) / 60000;
  return { minutos: Math.round(activo), pausa: Math.round(total - activo) };
}

const gh = (...a) => JSON.parse(execFileSync('gh', a, { encoding: 'utf8' }));
const fmtFecha = (d) => d.toLocaleDateString('es-SV', { day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtHora = (d) => d.toLocaleString('es-SV', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
const fmtMin = (min) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;

// La tarea empieza en el primer prompt de la sesión, o en el primero después del último PR
// que abrió la misma persona durante la sesión (sea de la rama que sea). Los PR que salen de
// una rama de integración (entrega/…) no cuentan: solo juntan trabajo, no cierran una tarea.
function inicioDeTarea(prompts, hasta, excluirPr) {
  const desdeSesion = prompts[0];
  const mios = gh('pr', 'list', '--state', 'all', '--author', '@me', '--limit', '50', '--json', 'number,createdAt,headRefName');
  const anterior = mios
    .filter((p) => p.number !== excluirPr && !p.headRefName.startsWith('entrega/'))
    .map((p) => new Date(p.createdAt))
    .filter((d) => d > desdeSesion && d < hasta)
    .sort((a, b) => b - a)[0];
  // Si no hubo prompt después del PR anterior, la tarea empezó justo al abrirse ese PR.
  return prompts.find((p) => (!anterior || p > anterior) && p <= hasta) ?? anterior ?? desdeSesion;
}

function leerRegistros() {
  if (!existsSync(CARPETA)) return [];
  return readdirSync(CARPETA)
    .filter((f) => /^\d+\.md$/.test(f))
    .map((f) => readFileSync(join(CARPETA, f), 'utf8').match(/<!-- horas: (\{.*\}) -->/))
    .filter(Boolean)
    .map((m) => JSON.parse(m[1]))
    .sort((a, b) => a.fin.localeCompare(b.fin));
}

function resumen() {
  if (!existsSync(RESUMEN)) throw new Error(`Falta ${RESUMEN}`);
  const texto = readFileSync(RESUMEN, 'utf8');
  const a = texto.indexOf(INICIO);
  const b = texto.indexOf(FIN);
  if (a < 0 || b < 0) throw new Error('Faltan los marcadores de la tabla en HORAS-DE-TRABAJO.md');
  const regs = leerRegistros();
  const total = regs.reduce((s, r) => s + r.minutos, 0);
  const filas = regs.map((r) => `| ${fmtFecha(new Date(r.fin))} | [#${r.pr}](horas/${r.pr}.md) | ${r.titulo} | ${fmtHora(new Date(r.inicio))} | ${fmtHora(new Date(r.fin))} | ${fmtMin(r.minutos)} |`);
  const tabla = [
    '| Fecha | PR | Tarea | Inicio | PR abierto | Horas |',
    '| :--- | :--- | :--- | :--- | :--- | ---: |',
    ...filas,
    `| **Total** | | | | | **${fmtMin(total)}** |`,
  ].join('\n');
  writeFileSync(RESUMEN, `${texto.slice(0, a + INICIO.length)}\n${tabla}\n${texto.slice(b)}`, 'utf8');
  console.log(`Resumen: ${regs.length} PR, ${fmtMin(total)}.`);
}

function main() {
  const { modo, opciones } = args();
  if (modo === 'resumen') return resumen();

  const archivo = archivoDeSesion(opciones.sesion);
  const sesionId = archivo.split(/[\\/]/).pop().replace('.jsonl', '');
  const prompts = promptsHumanos(archivo);
  if (!prompts.length) throw new Error('No encontré prompts en la conversación');

  if (modo === 'estado') {
    const ahora = new Date();
    const inicio = inicioDeTarea(prompts, ahora);
    const { minutos, pausa } = tiempoActivo(archivo, inicio, ahora);
    console.log(`Tarea actual: desde ${fmtHora(inicio)}, van ${fmtMin(minutos)}${pausa ? ` (sin ${fmtMin(pausa)} de pausa)` : ''} (sesión ${sesionId.slice(0, 8)}).`);
    return;
  }
  if (modo !== 'registrar' || !opciones.pr) {
    console.error('Uso: horas.mjs registrar --pr <n.º> [--sesion <id>] | estado [--sesion <id>] | resumen');
    process.exit(1);
  }

  const pr = gh('pr', 'view', opciones.pr, '--json', 'number,url,title,createdAt,headRefName');
  const destino = join(CARPETA, `${pr.number}.md`);
  if (existsSync(destino)) {
    console.log(`El PR #${pr.number} ya está registrado en docs/horas/${pr.number}.md.`);
    return;
  }
  const fin = new Date(pr.createdAt);
  const inicio = inicioDeTarea(prompts, fin, pr.number);
  if (inicio > fin) throw new Error(`El PR #${pr.number} se abrió antes de esta sesión; regístralo desde la sesión en que se abrió.`);
  const { minutos, pausa } = tiempoActivo(archivo, inicio, fin);
  const titulo = pr.title.replace(/\|/g, '/');
  const datos = { pr: pr.number, titulo, rama: pr.headRefName, inicio: inicio.toISOString(), fin: fin.toISOString(), minutos, pausa, sesion: sesionId.slice(0, 8) };

  mkdirSync(CARPETA, { recursive: true });
  writeFileSync(destino, [
    `# Horas del PR #${pr.number}`,
    '',
    `| | |`,
    `| :--- | :--- |`,
    `| PR | [#${pr.number}](${pr.url}) · ${titulo} |`,
    `| Rama | \`${pr.headRefName}\` |`,
    `| Inicio | ${fmtHora(inicio)} |`,
    `| PR abierto | ${fmtHora(fin)} |`,
    `| Horas | ${fmtMin(minutos)} |`,
    ...(pausa ? [`| Pausas descontadas | ${fmtMin(pausa)} (huecos de más de ${PAUSA_MIN} min sin actividad) |`] : []),
    `| Sesión | ${sesionId.slice(0, 8)} |`,
    '',
    `<!-- horas: ${JSON.stringify(datos)} -->`,
    '',
  ].join('\n'), 'utf8');
  console.log(`PR #${pr.number}: de ${fmtHora(inicio)} a ${fmtHora(fin)}, ${fmtMin(minutos)}. Archivo: docs/horas/${pr.number}.md`);
}

try { main(); } catch (e) { console.error(e.message); process.exit(1); }
