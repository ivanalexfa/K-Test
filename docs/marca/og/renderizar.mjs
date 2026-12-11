// Renderiza docs/marca/og/k-test.html a public/og/k-test.jpg (1200 × 630). Uso: node docs/marca/og/renderizar.mjs
import { chromium } from '@playwright/test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await pagina.goto(pathToFileURL(resolve(aqui, 'k-test.html')).href, { waitUntil: 'networkidle' });
await pagina.evaluate(() => document.fonts.ready);
await pagina.screenshot({ path: resolve(aqui, '../../../public/og/k-test.jpg'), type: 'jpeg', quality: 82 });
await navegador.close();
