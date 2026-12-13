import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildXlsxBuffer, sanitizeExcelFormula } from '../../../server/xlsx';
import { buildAttemptsWorkbook, buildStudentsWorkbook } from '../../../server/exportExcel';
import type { DbTestAttemptRecord, DbUserRow } from '../../../server/database';

function unzipWorkbook(buffer: Uint8Array): Map<string, string> {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const decoder = new TextDecoder('utf-8');
  const entries = new Map<string, string>();
  let offset = 0;
  while (offset + 30 <= buffer.length && view.getUint32(offset, true) === 0x04034b50) {
    const method = view.getUint16(offset + 8, true);
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const name = decoder.decode(buffer.subarray(offset + 30, offset + 30 + nameLen));
    const start = offset + 30 + nameLen + extraLen;
    const rawSlice = buffer.subarray(start, start + compSize);
    const data = method === 8 ? inflateRawSync(rawSlice) : rawSlice;
    entries.set(name, decoder.decode(data));
    offset = start + compSize;
  }
  return entries;
}

describe('Generación de Excel nativo (.xlsx)', () => {
  it('genera un paquete OOXML válido con estilos, tildes y neutralización de fórmulas', () => {
    expect(sanitizeExcelFormula('=HYPERLINK("https://evil.test")')).toBe(
      '\'=HYPERLINK("https://evil.test")'
    );
    expect(sanitizeExcelFormula('+CMD()')).toBe("'+CMD()");
    expect(sanitizeExcelFormula('-1+1')).toBe("'-1+1");
    expect(sanitizeExcelFormula('@SUM(1,2)')).toBe("'@SUM(1,2)");
    expect(sanitizeExcelFormula('Sofía Martínez')).toBe('Sofía Martínez');

    const buf = buildXlsxBuffer({
      sheetName: 'Estudiantes / Admisión 2027',
      columns: [{ header: 'Nombre' }, { header: 'Puntaje' }],
      rows: [
        ['Sofía Martínez', 1240],
        ['=1+1', 0],
      ],
    });

    const bufView = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    expect(bufView.getUint32(0, true)).toBe(0x04034b50);
    const files = unzipWorkbook(buf);
    expect(Array.from(files.keys()).sort()).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/workbook.xml',
      'xl/worksheets/sheet1.xml',
    ]);

    const styles = files.get('xl/styles.xml') ?? '';
    expect(styles).toContain('patternType="gray125"');
    expect(styles).toContain('fillId="2"');

    const sheet = files.get('xl/worksheets/sheet1.xml') ?? '';
    expect(sheet).toContain('Sofía Martínez');
    expect(sheet).toContain('t="n"><v>1240</v>');
    expect(sheet).toContain('&apos;=1+1');
  });

  it('filtra estudiantes por búsqueda, ciclo y nivel igual que PaginaEstudiantesDocente', () => {
    const users: DbUserRow[] = [
      {
        id: 'stu-1',
        name: 'Sofía Martínez',
        email: 'sofia@keyinstitute.edu.sv',
        role: 'student',
        cohort: 'Ciclo 1 2027',
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 'stu-2',
        name: 'Diego Rivas',
        email: 'diego@gmail.com',
        role: 'student',
        cohort: '',
        createdAt: '2026-12-02T10:00:00Z',
      },
      {
        id: 'tch-1',
        name: 'Dr. Roberto Méndez',
        email: 'roberto.mendez@keyinstitute.edu.sv',
        role: 'teacher',
        cohort: 'Docentes',
        createdAt: '2026-12-01T10:00:00Z',
      },
    ];
    const attempts: DbTestAttemptRecord[] = [
      {
        id: 'att-1',
        userId: 'stu-1',
        userName: 'Sofía Martínez',
        userEmail: 'sofia@keyinstitute.edu.sv',
        userCohort: 'Ciclo 1 2027',
        mode: 'simulacro',
        modeTitle: 'Simulacro completo PAA',
        readingCorrect: 55,
        readingTotal: 70,
        mathCorrect: 45,
        mathTotal: 55,
        totalCorrect: 100,
        totalQuestions: 125,
        percentage: 80,
        scaledScore: 1362,
        durationSeconds: 3600,
        answers: { 'lectura-1': 'A' },
        completedAt: '2026-12-10T15:00:00Z',
      },
    ];

    const sheetCompetente =
      unzipWorkbook(buildStudentsWorkbook(users, attempts, { nivel: 'competente' })).get(
        'xl/worksheets/sheet1.xml'
      ) ?? '';
    expect(sheetCompetente).toContain('Sofía Martínez');
    expect(sheetCompetente).not.toContain('Diego Rivas');
    expect(sheetCompetente).not.toContain('Roberto Méndez');

    const sheetSinCiclo =
      unzipWorkbook(
        buildStudentsWorkbook(users, attempts, { ciclo: 'sin-ciclo', nivel: 'sin' })
      ).get('xl/worksheets/sheet1.xml') ?? '';
    expect(sheetSinCiclo).toContain('Diego Rivas');
    expect(sheetSinCiclo).toContain('Sin simulacro');
    expect(sheetSinCiclo).not.toContain('Sofía Martínez');
  });

  it('filtra intentos por prueba, código de sprint y desempeño', () => {
    const attempts: DbTestAttemptRecord[] = [
      {
        id: 'att-1',
        userId: 'stu-1',
        userName: 'Sofía Martínez',
        userEmail: 'sofia@keyinstitute.edu.sv',
        userCohort: 'Ciclo 1 2027',
        mode: 'simulacro',
        modeTitle: 'Simulacro completo PAA',
        readingCorrect: 40,
        readingTotal: 70,
        mathCorrect: 30,
        mathTotal: 55,
        totalCorrect: 70,
        totalQuestions: 125,
        percentage: 56,
        scaledScore: 1072,
        durationSeconds: 4200,
        answers: { 'lectura-1': 'A' },
        completedAt: '2026-12-10T15:00:00Z',
      },
      {
        id: 'att-2',
        userId: 'stu-2',
        userName: 'Diego Rivas',
        userEmail: 'diego@gmail.com',
        userCohort: '',
        mode: 'sprint_math',
        modeTitle: 'M-01 · Números y operaciones',
        readingCorrect: 0,
        readingTotal: 0,
        mathCorrect: 12,
        mathTotal: 14,
        totalCorrect: 12,
        totalQuestions: 14,
        percentage: 86,
        scaledScore: 714,
        durationSeconds: 480,
        answers: { 'matematicas-1': 'D' },
        completedAt: '2026-12-11T15:00:00Z',
      },
    ];

    const sheetSprint =
      unzipWorkbook(buildAttemptsWorkbook(attempts, { prueba: 'code:M-01' })).get(
        'xl/worksheets/sheet1.xml'
      ) ?? '';
    expect(sheetSprint).toContain('Diego Rivas');
    expect(sheetSprint).toContain('Solo en simulacro');
    expect(sheetSprint).not.toContain('Sofía Martínez');

    const sheetDesarrollo =
      unzipWorkbook(buildAttemptsWorkbook(attempts, { nivel: 'desarrollo' })).get(
        'xl/worksheets/sheet1.xml'
      ) ?? '';
    expect(sheetDesarrollo).toContain('Sofía Martínez');
    expect(sheetDesarrollo).toContain('1072');
    expect(sheetDesarrollo).not.toContain('Diego Rivas');
  });
});
