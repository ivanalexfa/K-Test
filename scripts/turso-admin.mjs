import fs from 'node:fs';
import path from 'node:path';
import {
  dbAll,
  dbGet,
  getTursoConfig,
  isTursoConfigured,
  resetLocalDbInstance,
} from '../server/dbDriver.ts';
import {
  ensureDbReady,
  resetDbInitPromise,
  seedInitialMaterialsOnly,
} from '../server/database.ts';

const command = (process.argv[2] || '').trim().toLowerCase();
if (process.argv.includes('--local') || command === 'reset-local') {
  process.env.FORCE_LOCAL_SQLITE = 'true';
}

function getSafeHostLabel() {
  const { url } = getTursoConfig();
  if (!url) return 'local-sqlite';
  try {
    const normalized = url.replace(/^libsql:\/\//i, 'https://').replace(/^wss:\/\//i, 'https://');
    return new URL(normalized).host;
  } catch {
    return 'invalid-turso-url';
  }
}

async function runCheck() {
  const turso = isTursoConfigured();
  console.log(`Modo de base de datos: ${turso ? `Turso Cloud (${getSafeHostLabel()})` : 'SQLite local'}`);

  const t0 = performance.now();
  await ensureDbReady();
  await dbGet('SELECT 1 as ok');
  const latencyMs = Math.round(performance.now() - t0);

  const tables = ['users', 'study_materials', 'test_attempts', 'uploaded_files', 'schema_migrations'];
  const summary = {};
  for (const table of tables) {
    const row = await dbGet(`SELECT COUNT(*) as total FROM ${table}`);
    summary[table] = Number(row?.total ?? 0);
  }
  const migrations = await dbAll('SELECT version, applied_at as appliedAt FROM schema_migrations ORDER BY applied_at ASC');

  console.log(`✓ Conexión verificada en ${latencyMs} ms`);
  console.table(summary);
  if (migrations.length > 0) {
    console.log('Migraciones aplicadas:');
    console.table(migrations);
  }
}

async function runInit() {
  const turso = isTursoConfigured();
  console.log(`Inicializando esquema en: ${turso ? `Turso Cloud (${getSafeHostLabel()})` : 'SQLite local'}`);
  await ensureDbReady();
  console.log('✓ Esquema, índices y migraciones v1 verificados correctamente.');
}

async function runSeedMaterials() {
  const turso = isTursoConfigured();
  console.log(`Cargando guías iniciales en: ${turso ? `Turso Cloud (${getSafeHostLabel()})` : 'SQLite local'}`);
  await seedInitialMaterialsOnly();
  const row = await dbGet('SELECT COUNT(*) as total FROM study_materials');
  console.log(`✓ Guías de estudio disponibles: ${Number(row?.total ?? 0)}`);
}

async function runResetLocal() {
  if (isTursoConfigured()) {
    console.error('✗ reset-local está bloqueado cuando TURSO_DATABASE_URL está configurado para proteger la base remota.');
    process.exit(1);
  }
  const sqlitePath = process.env.SQLITE_DB_PATH || path.resolve(process.cwd(), 'data', 'paa_platform.sqlite');
  resetLocalDbInstance();
  resetDbInitPromise();
  for (const suffix of ['', '-wal', '-shm']) {
    const target = `${sqlitePath}${suffix}`;
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  }
  await ensureDbReady();
  console.log(`✓ Base local regenerada limpiamente en ${sqlitePath}`);
}

async function main() {
  switch (command) {
    case 'check':
      await runCheck();
      break;
    case 'init':
      await runInit();
      break;
    case 'seed-materials':
      await runSeedMaterials();
      break;
    case 'reset-local':
      await runResetLocal();
      break;
    default:
      console.error('Uso: node scripts/turso-admin.mjs <check|init|seed-materials|reset-local>');
      process.exit(1);
  }
}

main().catch((err) => {
  console.error('Error ejecutando turso-admin:', err?.message || err);
  process.exit(1);
});
