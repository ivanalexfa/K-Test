import fs from 'node:fs';
import path from 'node:path';

/**
 * Splits prose text into lines of ~10-12 words with line numbering
 * and paragraph start markers, matching the PAA exam format.
 */
export function formatPassageLines(rawText) {
  const paragraphs = rawText
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const lines = [];
  let currentLineNumber = 1;

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    let lineWords = [];
    let isParaStart = true;

    for (let i = 0; i < words.length; i++) {
      lineWords.push(words[i]);
      if (lineWords.length >= 11 || i === words.length - 1) {
        lines.push({
          lineNumber: currentLineNumber++,
          text: lineWords.join(' '),
          ...(isParaStart ? { isParagraphStart: true } : {}),
        });
        lineWords = [];
        isParaStart = false;
      }
    }
  }

  return lines;
}

/**
 * Parses raw text template for adding sprints aligned with SimulacroPaa & SprintConfig.
 */
export function parseSprintTemplate(rawInput) {
  const input = rawInput.replace(/\r\n/g, '\n').trim();

  const isMath =
    /MATEM[ÁA]TICAS/i.test(input) || /sprint-m/i.test(input) || /SPRINT\s+M-/i.test(input);
  const isRedaccion =
    !isMath &&
    (/REDACCI[ÓO]N/i.test(input) || /sprint-r/i.test(input) || /SPRINT\s+R-/i.test(input));

  const parte = isMath ? 'matematicas' : isRedaccion ? 'redaccion' : 'lectura';
  const mode = isMath ? 'sprint_math' : 'sprint_reading';
  const defaultPrefix = isMath ? 'M' : isRedaccion ? 'R' : 'L';

  const codeMatch = input.match(/C[óo]digo:\s*([^\n]+)/i);
  const titleMatch = input.match(/T[íi]tulo:\s*([^\n]+)/i);
  const durMatch = input.match(/Duraci[óo]n:\s*(\d+)/i);
  const descMatch = input.match(/Descripci[óo]n:\s*([^\n]+)/i);
  const topicsMatch = input.match(/Temas:\s*([^\n]+)/i);

  const code = codeMatch ? codeMatch[1].trim() : `${defaultPrefix}-99`;
  const title = titleMatch ? titleMatch[1].trim() : 'Nuevo Sprint de Práctica';
  const durationMinutes = durMatch ? parseInt(durMatch[1], 10) : 15;
  const description = descMatch ? descMatch[1].trim() : 'Entrenamiento enfocado en habilidades PAA.';
  const topics = topicsMatch
    ? topicsMatch[1]
        .split(/[,;]/)
        .map((t) => t.trim())
        .filter(Boolean)
    : [isMath ? 'Matemáticas' : isRedaccion ? 'Redacción' : 'Lectura'];

  let passageData = null;
  const passageBlockMatch = input.match(
    /=== NUEVA LECTURA \/ PASAJE ===([\s\S]*?)(?=--- PREGUNTA|$)/i
  );
  if (passageBlockMatch && !isMath) {
    const pBlock = passageBlockMatch[1];
    const pTitleMatch = pBlock.match(/T[íi]tulo del Texto:\s*([^\n]+)/i);
    const pPreambleMatch = pBlock.match(/Pre[áa]mbulo:\s*([^\n]+)/i);
    const pTextMatch = pBlock.match(/Texto Completo:\s*([\s\S]*?)$/i);

    if (pTextMatch && pTextMatch[1].trim()) {
      passageData = {
        encabezado: pTitleMatch ? pTitleMatch[1].trim() : 'Lectura complementaria:',
        introduccion: pPreambleMatch
          ? pPreambleMatch[1].trim()
          : 'Lee con atención el siguiente fragmento.',
        cuerpo: pTextMatch[1].trim(),
      };
    }
  }

  const questionBlocks = input.split(/--- PREGUNTA \d+ ---/i).slice(1);
  const questions = [];

  for (const qBlock of questionBlocks) {
    const promptMatch = qBlock.match(/Enunciado:\s*([\s\S]*?)(?=(?:F[óo]rmula|Opci[óo]n A:|$))/i);
    const formulaMatch = qBlock.match(/F[óo]rmula\/Bloque Destacado[^:]*:\s*([^\n]+)/i);
    const optAMatch = qBlock.match(/Opci[óo]n A:\s*([^\n]+)/i);
    const optBMatch = qBlock.match(/Opci[óo]n B:\s*([^\n]+)/i);
    const optCMatch = qBlock.match(/Opci[óo]n C:\s*([^\n]+)/i);
    const optDMatch = qBlock.match(/Opci[óo]n D:\s*([^\n]+)/i);
    const correctMatch = qBlock.match(/Opci[óo]n Correcta:\s*([ABCD])/i);

    if (promptMatch && optAMatch && optBMatch && optCMatch && optDMatch) {
      const formula = formulaMatch ? formulaMatch[1].trim() : '';
      const enunciado = formula ? `${promptMatch[1].trim()}\n\n$$${formula}$$` : promptMatch[1].trim();
      questions.push({
        enunciado,
        opciones: [
          { id: 'A', texto: optAMatch[1].trim() },
          { id: 'B', texto: optBMatch[1].trim() },
          { id: 'C', texto: optCMatch[1].trim() },
          { id: 'D', texto: optDMatch[1].trim() },
        ],
        clave: correctMatch ? correctMatch[1].toUpperCase() : 'A',
      });
    }
  }

  return {
    parte,
    mode,
    code,
    title,
    durationMinutes,
    description,
    topics,
    passageData,
    questions,
  };
}

/**
 * Inserts parsed sprint into src/data/simulacroPaa.json and src/data/sprintsCatalog.ts
 * using the current SimulacroPaa and SprintConfig schemas.
 */
export function insertSprint(parsed) {
  const examPath = path.resolve('src/data/simulacroPaa.json');
  const catalogPath = path.resolve('src/data/sprintsCatalog.ts');

  const examData = JSON.parse(fs.readFileSync(examPath, 'utf8'));
  const parteObj = examData.partes.find((p) => p.id === parsed.parte);
  if (!parteObj) {
    throw new Error(`No existe la parte '${parsed.parte}' en src/data/simulacroPaa.json`);
  }

  let maxNum = 0;
  for (const key of Object.keys(examData.preguntas || {})) {
    const match = key.match(new RegExp(`^${parsed.parte}-(\\d+)$`));
    if (match) maxNum = Math.max(maxNum, parseInt(match[1], 10));
  }

  let maxGroupNum = 0;
  for (const g of parteObj.grupos || []) {
    const match = g.id.match(new RegExp(`^${parsed.parte}-g(\\d+)$`));
    if (match) maxGroupNum = Math.max(maxGroupNum, parseInt(match[1], 10));
  }
  const groupId = `${parsed.parte}-g${maxGroupNum + 1}`;
  const assignedQuestionIds = [];

  for (let i = 0; i < parsed.questions.length; i++) {
    const nextNum = maxNum + 1 + i;
    const qId = `${parsed.parte}-${nextNum}`;
    assignedQuestionIds.push(qId);

    examData.preguntas[qId] = {
      id: qId,
      parte: parsed.parte,
      numero: nextNum,
      grupo: groupId,
      tipo: 'opcion',
      enunciado: parsed.questions[i].enunciado,
      opciones: parsed.questions[i].opciones,
      clave: parsed.questions[i].clave,
    };
  }

  parteObj.grupos.push({
    id: groupId,
    ...(parsed.passageData?.encabezado ? { encabezado: parsed.passageData.encabezado } : {}),
    ...(parsed.passageData?.introduccion ? { introduccion: parsed.passageData.introduccion } : {}),
    ...(parsed.passageData?.cuerpo ? { cuerpo: parsed.passageData.cuerpo } : {}),
    notas: [],
    textos: [],
    preguntas: assignedQuestionIds,
  });

  fs.writeFileSync(examPath, JSON.stringify(examData, null, 2) + '\n', 'utf8');

  let catalogContent = fs.readFileSync(catalogPath, 'utf8');
  const shortLetter = parsed.parte === 'matematicas' ? 'm' : parsed.parte === 'redaccion' ? 'r' : 'l';
  let nextSprintIdx = 1;
  const idRegex = new RegExp(`sprint-${shortLetter}(\\d+)`, 'g');
  for (const match of catalogContent.matchAll(idRegex)) {
    const num = parseInt(match[1], 10);
    if (!Number.isNaN(num)) nextSprintIdx = Math.max(nextSprintIdx, num + 1);
  }
  const sprintId = `sprint-${shortLetter}${nextSprintIdx}`;

  const esc = (str) => str.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const newSprintEntry = `  {
    id: '${sprintId}',
    code: '${esc(parsed.code)}',
    title: '${esc(parsed.title)}',
    parte: '${parsed.parte}',
    mode: '${parsed.mode}',
    durationMinutes: ${parsed.durationMinutes},
    description: '${esc(parsed.description)}',
    topics: ${JSON.stringify(parsed.topics)},
    questionIds: ${JSON.stringify(assignedQuestionIds)},
  },`;

  const lastBracketIndex = catalogContent.lastIndexOf('];');
  if (lastBracketIndex !== -1) {
    catalogContent =
      catalogContent.slice(0, lastBracketIndex) + newSprintEntry + '\n];\n';
  }
  fs.writeFileSync(catalogPath, catalogContent, 'utf8');

  return {
    sprintId,
    code: parsed.code,
    title: parsed.title,
    parte: parsed.parte,
    groupId,
    questionIds: assignedQuestionIds,
  };
}

if (process.argv[1] && process.argv[1].endsWith('import-sprint.mjs')) {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error('Uso: node scripts/import-sprint.mjs <archivo-plantilla.txt>');
    process.exit(1);
  }
  const text = fs.readFileSync(filePath, 'utf8');
  const parsed = parseSprintTemplate(text);
  const result = insertSprint(parsed);
  console.log('✓ Sprint importado exitosamente:', result);
}
