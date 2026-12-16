// Isolated temporary SQLite database configuration for tests
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import { Writable } from 'node:stream';

// La base local no está en git: las pruebas parten de una vacía, que la app llena con los datos de ejemplo.
const origDbPath = path.resolve(process.cwd(), 'data', 'paa_platform.sqlite');
const origDbStatBefore = fs.statSync(origDbPath, { throwIfNoEntry: false });
const tmpTestDb = path.join(
  os.tmpdir(),
  `ktest-test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.sqlite`
);

process.env.SQLITE_DB_PATH = tmpTestDb;
process.env.TURSO_DATABASE_URL = '';
process.env.TURSO_AUTH_TOKEN = '';

async function invokeHandler(handler, { url, method = 'GET', body = null, headers = {}, query = {} }) {
  return new Promise((resolve) => {
    let statusCode = 200;
    const responseHeaders = {};
    let responseBody = '';

    const req = new http.IncomingMessage(null);
    req.url = url;
    req.method = method;
    req.headers = { host: 'localhost', ...headers };
    req.query = query;

    const chunks = [];
    const res = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        callback();
      },
      final(callback) {
        callback();
      },
    });
    res.statusCode = 200;
    res.setHeader = (k, v) => {
      responseHeaders[k] = v;
      responseHeaders[k.toLowerCase()] = v;
    };
    res.getHeader = (k) => responseHeaders[k];
    res.writeHead = (code, h) => {
      statusCode = code;
      res.statusCode = code;
      if (h) Object.assign(responseHeaders, h);
    };
    const origEnd = res.end.bind(res);
    res.end = (chunk, encoding, cb) => {
      let resolved = false;
      const done = () => {
        if (resolved) return;
        resolved = true;
        const rawBody = Buffer.concat(chunks);
        responseBody = rawBody.toString('utf-8');
        resolve({
          statusCode: res.statusCode || statusCode,
          headers: responseHeaders,
          body: responseBody,
          rawBody,
        });
      };
      res.once('finish', done);
      return origEnd(chunk, encoding, () => {
        done();
        if (typeof cb === 'function') cb();
      });
    };

    if (body) {
      req.body = body;
    }

    handler(req, res);
  });
}

async function runTests() {
  console.log('=== TEST SUITE: Vercel Routing & Serverless Execution Verification ===\n');

  try {
    const { default: indexHandler } = await import('../api/index.js');
    const { default: catchAllHandler } = await import('../api/[...path].js');

    // ==========================================
    // Section 1: Regex & Routing Rules Collision
    // ==========================================
    console.log('--- Section 1: vercel.json Rewrites & SPA Isolation ---');
    const vercelConfig = JSON.parse(fs.readFileSync('vercel.json', 'utf-8'));
    const spaRule = vercelConfig.rewrites.find(r => r.destination === '/index.html');
    const spaRegex = new RegExp(`^${spaRule.source}$`);

    const spaTests = [
      { path: '/', shouldMatchSpa: true },
      { path: '/login', shouldMatchSpa: true },
      { path: '/student', shouldMatchSpa: true },
      { path: '/teacher/dashboard', shouldMatchSpa: true },
      { path: '/exam/verbal-1', shouldMatchSpa: true },
      { path: '/api', shouldMatchSpa: false },
      { path: '/api/', shouldMatchSpa: false },
      { path: '/api/health', shouldMatchSpa: false },
      { path: '/api/auth/google', shouldMatchSpa: false },
      { path: '/api/auth/login', shouldMatchSpa: false },
      { path: '/api/bootstrap', shouldMatchSpa: false },
      { path: '/api/materials', shouldMatchSpa: false },
      { path: '/api/attempts', shouldMatchSpa: false },
    ];

    let spaPass = true;
    for (const t of spaTests) {
      const matches = spaRegex.test(t.path);
      const pass = matches === t.shouldMatchSpa;
      if (!pass) spaPass = false;
      console.log(`  Route: ${t.path.padEnd(25)} -> Matches SPA: ${String(matches).padEnd(6)} (Expected: ${String(t.shouldMatchSpa).padEnd(6)}) [${pass ? 'PASS' : 'FAIL'}]`);
    }
    if (!spaPass) throw new Error('SPA Regex Collision Detected!');
    console.log('✓ All SPA isolation checks passed without collision.\n');

    // ==========================================
    // Section 2: api/index.js Execution via Rewrite
    // ==========================================
    console.log('--- Section 2: api/index.js via Vercel Rewrite Destination ---');
    
    // 2.1 /api root diagnostic
    const resApi = await invokeHandler(indexHandler, { url: '/api/index.js' });
    console.log('  2.1 GET /api:', resApi.statusCode, resApi.body);
    if (resApi.statusCode !== 200) throw new Error('GET /api failed');

    // 2.2 /api/health via __pathname
    const resHealth = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/health',
      query: { __pathname: '/api/health' },
    });
    console.log('  2.2 GET /api/health (rewrite):', resHealth.statusCode, resHealth.body);
    if (resHealth.statusCode !== 200) throw new Error('GET /api/health failed');

    // 2.3 POST /api/auth/google via rewrite
    const resGoogle = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/auth/google',
      method: 'POST',
      query: { __pathname: '/api/auth/google' },
      body: {
        name: 'Carlos Estudiante Google',
        email: 'carlos.estudiante@gmail.com',
        googleId: 'google-student-777',
        requestedRole: 'student',
      },
    });
    console.log('  2.3 POST /api/auth/google (rewrite):', resGoogle.statusCode, JSON.parse(resGoogle.body).user?.email, 'Role:', JSON.parse(resGoogle.body).user?.role);
    if (resGoogle.statusCode !== 200) throw new Error('POST /api/auth/google failed');

    // 2.4 GET /api/bootstrap via rewrite
    const resBoot = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/bootstrap',
      query: { __pathname: '/api/bootstrap' },
    });
    const bootData = JSON.parse(resBoot.body);
    console.log('  2.4 GET /api/bootstrap (rewrite):', resBoot.statusCode, 'Users count:', bootData.users?.length, 'Attempts count:', bootData.attempts?.length);
    if (resBoot.statusCode !== 200) throw new Error('GET /api/bootstrap failed');

    // ==========================================
    // Section 3: api/[...path].js Native Routing Execution
    // ==========================================
    console.log('\n--- Section 3: api/[...path].js via Native Vercel Catch-All ---');

    // 3.1 POST /api/auth/google via native [...path] query
    const resGoogleNative = await invokeHandler(catchAllHandler, {
      url: '/api/auth/google',
      method: 'POST',
      query: { path: ['auth', 'google'] },
      body: {
        name: 'Sofia Lopez',
        email: 'sofia.lopez@gmail.com',
        googleId: 'google-student-888',
        requestedRole: 'student',
      },
    });
    console.log('  3.1 POST /api/auth/google (native catchall):', resGoogleNative.statusCode, JSON.parse(resGoogleNative.body).user?.email, 'Role:', JSON.parse(resGoogleNative.body).user?.role);
    if (resGoogleNative.statusCode !== 200) throw new Error('Native POST /api/auth/google failed');

    // 3.2 x-forwarded-uri header support
    const resHeaderForwarded = await invokeHandler(catchAllHandler, {
      url: '/api/[...path].js',
      headers: { 'x-forwarded-uri': '/api/health?test=1' },
    });
    console.log('  3.2 GET /api/health (x-forwarded-uri):', resHeaderForwarded.statusCode, resHeaderForwarded.body);
    if (resHeaderForwarded.statusCode !== 200) throw new Error('x-forwarded-uri failed');

    // 3.3 x-matched-path header support
    const resHeaderMatched = await invokeHandler(catchAllHandler, {
      url: '/api/[...path].js',
      headers: { 'x-matched-path': '/api/health' },
    });
    console.log('  3.3 GET /api/health (x-matched-path):', resHeaderMatched.statusCode, resHeaderMatched.body);
    if (resHeaderMatched.statusCode !== 200) throw new Error('x-matched-path failed');

    // 3.4 404 handler within serverless function
    const res404 = await invokeHandler(catchAllHandler, {
      url: '/api/invalid-endpoint',
      query: { path: ['invalid-endpoint'] },
    });
    console.log('  3.4 Unknown route within serverless:', res404.statusCode, res404.body);
    if (res404.statusCode !== 404) throw new Error('404 test failed');

    // ==========================================
    // Section 4: Adversarial Edge Cases & Boundary Conditions
    // ==========================================
    console.log('\n--- Section 4: Adversarial Edge Cases & Boundary Conditions ---');

    // 4.1 __pathname polluted with query string
    const resQueryInPath = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/health?test=1&debug=true',
      query: { __pathname: '/api/health?test=1&debug=true' },
    });
    console.log('  4.1 GET /api/health with query in __pathname:', resQueryInPath.statusCode, resQueryInPath.body);
    if (resQueryInPath.statusCode !== 200) throw new Error('Query string in __pathname failed');

    // 4.2 __pathname with trailing slash
    const resTrailingSlash = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/health/',
      query: { __pathname: '/api/health/' },
    });
    console.log('  4.2 GET /api/health/ (trailing slash):', resTrailingSlash.statusCode, resTrailingSlash.body);
    if (resTrailingSlash.statusCode !== 200) throw new Error('Trailing slash in __pathname failed');

    // 4.3 Direct root / invocation to serverless function
    const resRoot = await invokeHandler(indexHandler, {
      url: '/',
    });
    console.log('  4.3 GET / (root serverless diagnostic):', resRoot.statusCode, resRoot.body);
    if (resRoot.statusCode !== 200) throw new Error('Root / invocation failed');

    // 4.4 CORS preflight OPTIONS request (allowed local origin in dev)
    const resOptions = await invokeHandler(indexHandler, {
      url: '/api/auth/google',
      method: 'OPTIONS',
      headers: { origin: 'http://localhost:5173', 'access-control-request-headers': 'content-type' },
    });
    console.log('  4.4 OPTIONS /api/auth/google:', resOptions.statusCode, resOptions.headers['access-control-allow-origin']);
    if (resOptions.statusCode !== 204) throw new Error('OPTIONS preflight failed');
    if (resOptions.headers['access-control-allow-origin'] !== 'http://localhost:5173') {
      throw new Error('Missing or mismatched CORS headers for allowed local origin');
    }

    // 4.5 POST /api/auth/google/ with trailing slash
    const resGoogleTrailing = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/auth/google/',
      method: 'POST',
      query: { __pathname: '/api/auth/google/' },
      body: {
        name: 'Sofia Lopez',
        email: 'sofia.lopez@gmail.com',
        googleId: 'google-student-888',
        requestedRole: 'student',
      },
    });
    console.log('  4.5 POST /api/auth/google/ (trailing slash):', resGoogleTrailing.statusCode, JSON.parse(resGoogleTrailing.body).user?.email);
    if (resGoogleTrailing.statusCode !== 200) throw new Error('POST with trailing slash failed');

    // 4.6 Query params forwarding on /api/attempts
    const resAttemptsQuery = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/attempts&userId=stu-1',
      query: { __pathname: '/api/attempts', userId: 'stu-1' },
    });
    console.log('  4.6 GET /api/attempts?userId=stu-1:', resAttemptsQuery.statusCode, 'Attempts count:', JSON.parse(resAttemptsQuery.body).attempts?.length);
    if (resAttemptsQuery.statusCode !== 200) throw new Error('Attempts query params failed');

    // 4.7 Double slash normalization
    const resDoubleSlash = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api//health',
      query: { __pathname: '/api//health' },
    });
    console.log('  4.7 GET /api//health (double slash):', resDoubleSlash.statusCode, resDoubleSlash.body);
    if (resDoubleSlash.statusCode !== 200) throw new Error('Double slash normalization failed');

    // 4.8 req.query.userId filtering without url search params
    const resCatchAllQueryUserId = await invokeHandler(catchAllHandler, {
      url: '/api/attempts',
      query: { path: ['attempts'], userId: 'stu-1' },
    });
    const filteredAttempts = JSON.parse(resCatchAllQueryUserId.body).attempts;
    console.log('  4.8 GET /api/attempts (req.query.userId):', resCatchAllQueryUserId.statusCode, 'Count:', filteredAttempts?.length);
    if (resCatchAllQueryUserId.statusCode !== 200 || filteredAttempts?.length !== 2) {
      throw new Error('req.query.userId filtering failed (expected 2 attempts for stu-1)');
    }

    // 4.9 Invalid JSON body rejection (400 Bad Request)
    const resInvalidJson = await invokeHandler(indexHandler, {
      url: '/api/auth/google',
      method: 'POST',
      body: '{malformed_json: true',
    });
    console.log('  4.9 POST /api/auth/google with invalid JSON:', resInvalidJson.statusCode, JSON.parse(resInvalidJson.body).code);
    if (resInvalidJson.statusCode !== 400) throw new Error('Invalid JSON did not return 400');

    // 4.10 Microsoft with @keyinstitute.edu.sv automatically assigns teacher role
    const resMsTeacher = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/auth/microsoft',
      method: 'POST',
      query: { __pathname: '/api/auth/microsoft' },
      body: {
        name: 'Dra. Carmen Key',
        email: 'carmen.key@keyinstitute.edu.sv',
        microsoftOid: 'ms-prof-999',
      },
    });
    const parsedMsTeacher = JSON.parse(resMsTeacher.body);
    console.log('  4.10 POST /api/auth/microsoft with @keyinstitute.edu.sv -> auto role:', resMsTeacher.statusCode, parsedMsTeacher.user?.role);
    if (resMsTeacher.statusCode !== 200 || parsedMsTeacher.user?.role !== 'teacher') {
      throw new Error('Microsoft login with @keyinstitute.edu.sv must assign teacher role');
    }

    // 4.11 Microsoft with non-institutional email automatically assigns student role and cohort
    const resMsStudent = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/auth/microsoft',
      method: 'POST',
      query: { __pathname: '/api/auth/microsoft' },
      body: {
        name: 'Carlos Outlook',
        email: 'carlos.outlook@outlook.com',
        microsoftOid: 'ms-stu-888',
        cohort: 'Ciclo 1 2027',
      },
    });
    const parsedMsStudent = JSON.parse(resMsStudent.body);
    console.log('  4.11 POST /api/auth/microsoft non-institutional -> auto student role:', resMsStudent.statusCode, parsedMsStudent.user?.role, parsedMsStudent.user?.cohort);
    if (resMsStudent.statusCode !== 200 || parsedMsStudent.user?.role !== 'student' || parsedMsStudent.user?.cohort !== 'Ciclo 1 2027') {
      throw new Error('Microsoft login without @keyinstitute.edu.sv must assign student role and chosen cohort');
    }

    // 4.11b Google with any email automatically assigns student role and chosen cohort
    const resGoogleStudent = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/auth/google',
      method: 'POST',
      query: { __pathname: '/api/auth/google' },
      body: {
        name: 'Ana Google',
        email: 'ana.key@keyinstitute.edu.sv',
        googleId: 'goog-stu-555',
        cohort: 'Ciclo 2 2027',
      },
    });
    const parsedGoogleStudent = JSON.parse(resGoogleStudent.body);
    console.log('  4.11b POST /api/auth/google -> auto student role:', resGoogleStudent.statusCode, parsedGoogleStudent.user?.role, parsedGoogleStudent.user?.cohort);
    if (resGoogleStudent.statusCode !== 200 || parsedGoogleStudent.user?.role !== 'student' || parsedGoogleStudent.user?.cohort !== 'Ciclo 2 2027') {
      throw new Error('Google login must always assign student role and chosen cohort');
    }

    // 4.12 Empty identifier validations on dynamic routes
    const resEmptyMatPut = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/materials/%20',
      method: 'PUT',
      query: { __pathname: '/api/materials/%20' },
      body: { title: 'Test' },
    });
    console.log('  4.12 PUT /api/materials/%20 (whitespace ID):', resEmptyMatPut.statusCode, JSON.parse(resEmptyMatPut.body).error);
    if (resEmptyMatPut.statusCode !== 400) throw new Error('Empty material ID on PUT should return 400');

    const resEmptyMatDel = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/materials/%20',
      method: 'DELETE',
      query: { __pathname: '/api/materials/%20' },
    });
    console.log('  4.13 DELETE /api/materials/%20 (whitespace ID):', resEmptyMatDel.statusCode, JSON.parse(resEmptyMatDel.body).error);
    if (resEmptyMatDel.statusCode !== 400) throw new Error('Empty material ID on DELETE should return 400');

    const resEmptyUserCohort = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/users//cohort',
      method: 'PUT',
      query: { __pathname: '/api/users//cohort' },
      body: { cohort: 'Nueva Cohorte' },
    });
    console.log('  4.14 PUT /api/users//cohort (empty userId):', resEmptyUserCohort.statusCode, JSON.parse(resEmptyUserCohort.body).error);
    if (resEmptyUserCohort.statusCode !== 400) throw new Error('Empty user ID on PUT /cohort should return 400');

    const resEmptyUpload = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/uploads/%20',
      method: 'GET',
      query: { __pathname: '/api/uploads/%20' },
    });
    console.log('  4.15 GET /api/uploads/%20 (empty filename):', resEmptyUpload.statusCode, JSON.parse(resEmptyUpload.body).error);
    if (resEmptyUpload.statusCode !== 400) throw new Error('Empty filename on uploads should return 400');

    // 4.16 Empty body on POST /api/auth/google returns 400
    const resEmptyGoogleBody = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/auth/google',
      method: 'POST',
      query: { __pathname: '/api/auth/google' },
      body: {},
    });
    console.log('  4.16 POST /api/auth/google with empty body:', resEmptyGoogleBody.statusCode, JSON.parse(resEmptyGoogleBody.body).error);
    if (resEmptyGoogleBody.statusCode !== 400) throw new Error('Empty body on Google auth should return 400');

    // 4.17 First-time student registration without cohort & one-time cohort assignment
    const resNewStudent = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/auth/google',
      method: 'POST',
      query: { __pathname: '/api/auth/google' },
      body: {
        name: 'Nuevo Aspirante',
        email: 'nuevo.aspirante@gmail.com',
        googleId: 'goog-new-aspirante-123',
      },
    });
    const parsedNewStudent = JSON.parse(resNewStudent.body);
    console.log('  4.17a New student created without initial cohort:', resNewStudent.statusCode, 'Cohort:', JSON.stringify(parsedNewStudent.user?.cohort));
    if (resNewStudent.statusCode !== 200 || parsedNewStudent.user?.cohort !== '') {
      throw new Error('New student must be created with empty cohort for onboarding');
    }

    const newStudentId = parsedNewStudent.user.id;
    const resSetCohort = await invokeHandler(indexHandler, {
      url: `/api/index.js?__pathname=/api/users/${newStudentId}/cohort`,
      method: 'PUT',
      query: { __pathname: `/api/users/${newStudentId}/cohort` },
      body: { cohort: 'Ciclo 1 2027' },
    });
    const parsedSetCohort = JSON.parse(resSetCohort.body);
    console.log('  4.17b Student sets cohort once (onboarding):', resSetCohort.statusCode, parsedSetCohort.user?.cohort);
    if (resSetCohort.statusCode !== 200 || parsedSetCohort.user?.cohort !== 'Ciclo 1 2027') {
      throw new Error('First-time student cohort assignment must succeed with 200 OK');
    }

    // 4.18 Immutability rule: student cannot alter cohort once set
    const resAttemptAlter = await invokeHandler(indexHandler, {
      url: `/api/index.js?__pathname=/api/users/${newStudentId}/cohort`,
      method: 'PUT',
      query: { __pathname: `/api/users/${newStudentId}/cohort` },
      body: { cohort: 'Ciclo 2 2028' },
    });
    const parsedAttemptAlter = JSON.parse(resAttemptAlter.body);
    console.log('  4.18 Immutability: Attempt to alter cohort rejected:', resAttemptAlter.statusCode, parsedAttemptAlter.code);
    if (resAttemptAlter.statusCode !== 403 || parsedAttemptAlter.code !== 'COHORT_ALREADY_SET') {
      throw new Error('Changing cohort after it has been set must return 403 COHORT_ALREADY_SET');
    }

    // 4.19 Subsequent login preserves existing locked cohort
    const resSubsequentLogin = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/auth/google',
      method: 'POST',
      query: { __pathname: '/api/auth/google' },
      body: {
        name: 'Nuevo Aspirante',
        email: 'nuevo.aspirante@gmail.com',
        googleId: 'goog-new-aspirante-123',
      },
    });
    const parsedSubsequentLogin = JSON.parse(resSubsequentLogin.body);
    console.log('  4.19 Subsequent login preserves locked cohort:', resSubsequentLogin.statusCode, parsedSubsequentLogin.user?.cohort);
    if (resSubsequentLogin.statusCode !== 200 || parsedSubsequentLogin.user?.cohort !== 'Ciclo 1 2027') {
      throw new Error('Subsequent login must retain the already configured cohort');
    }

    // 4.20 Teacher authorization allows updating/reassigning student cohort and name
    const resTeacherUpdate = await invokeHandler(indexHandler, {
      url: `/api/index.js?__pathname=/api/users/${newStudentId}/cohort`,
      method: 'PUT',
      query: { __pathname: `/api/users/${newStudentId}/cohort` },
      body: { cohort: 'Ciclo 2 2028', updatedByRole: 'teacher', name: 'Nuevo Aspirante Editado' },
    });
    const parsedTeacherUpdate = JSON.parse(resTeacherUpdate.body);
    console.log('  4.20 Teacher updates student cohort and name:', resTeacherUpdate.statusCode, parsedTeacherUpdate.user?.cohort, parsedTeacherUpdate.user?.name);
    if (
      resTeacherUpdate.statusCode !== 200 ||
      parsedTeacherUpdate.user?.cohort !== 'Ciclo 2 2028' ||
      parsedTeacherUpdate.user?.name !== 'Nuevo Aspirante Editado'
    ) {
      throw new Error('Teacher must be able to update/reassign student cohort and edit student information');
    }

    // 4.21 Health endpoint does not leak sensitive diagnostics
    const healthPayload = JSON.parse(resHealth.body);
    console.log('  4.21 GET /api/health sanitized payload:', resHealth.statusCode, healthPayload.databaseMode);
    if (
      healthPayload.databaseMode !== 'local-sqlite' ||
      'diagnostics' in healthPayload ||
      'detectedEnvKeys' in healthPayload ||
      'urlPrefix' in healthPayload ||
      'tokenLength' in healthPayload
    ) {
      throw new Error('GET /api/health must not expose diagnostics, tokenLength, urlPrefix, or detectedEnvKeys');
    }

    // 4.22 dbBatch atomic rollback on intermediate SQL error
    const { dbBatch, dbGet } = await import('../server/dbDriver.ts');
    const rollbackTestId = 'mat-rollback-check';
    let batchFailedAsExpected = false;
    try {
      await dbBatch([
        {
          sql: `INSERT INTO study_materials (id, title, section, category, summary, content, reading_time_minutes, author_id, author_name, created_at)
                VALUES (?, 'Rollback Test', 'math', 'Test', 'Test', 'Test', 1, 'tch-1', 'Dr. Roberto Méndez', ?)`,
          args: [rollbackTestId, new Date().toISOString()],
        },
        {
          sql: 'INSERT INTO non_existent_table (x) VALUES (?)',
          args: ['boom'],
        },
      ]);
    } catch {
      batchFailedAsExpected = true;
    }
    const rolledBackRow = await dbGet('SELECT id FROM study_materials WHERE id = ?', [rollbackTestId]);
    console.log('  4.22 dbBatch rollback verification:', batchFailedAsExpected, 'Row persisted:', Boolean(rolledBackRow));
    if (!batchFailedAsExpected || rolledBackRow) {
      throw new Error('dbBatch must roll back previous statements when an intermediate statement fails');
    }

    // 4.23 Material attachment upload & orphan cleanup on delete
    const sampleContent = 'Guia PAA de prueba para verificar limpieza de adjuntos';
    const resCreateMat = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/materials',
      method: 'POST',
      query: { __pathname: '/api/materials' },
      body: {
        title: 'Material con adjunto de prueba',
        section: 'math',
        category: 'Pruebas',
        summary: 'Resumen de prueba',
        content: 'Contenido de prueba',
        readingTimeMinutes: 3,
        authorId: 'tch-1',
        authorName: 'Dr. Roberto Méndez',
        attachmentName: 'guia-prueba.txt',
        attachmentMime: 'text/plain',
        attachmentSize: sampleContent.length,
        attachmentDataBase64: Buffer.from(sampleContent, 'utf-8').toString('base64'),
      },
    });
    const createdMat = JSON.parse(resCreateMat.body).material;
    if (resCreateMat.statusCode !== 201 || !createdMat?.attachmentUrl) {
      throw new Error('POST /api/materials with attachment failed');
    }
    const uploadPathname = createdMat.attachmentUrl;
    const resGetUploadBefore = await invokeHandler(indexHandler, {
      url: `/api/index.js?__pathname=${uploadPathname}`,
      method: 'GET',
      query: { __pathname: uploadPathname },
    });
    if (resGetUploadBefore.statusCode !== 200 || resGetUploadBefore.body !== sampleContent) {
      throw new Error(`Expected uploaded attachment to return 200 and matching content, got ${resGetUploadBefore.statusCode}`);
    }

    const resDeleteMat = await invokeHandler(indexHandler, {
      url: `/api/index.js?__pathname=/api/materials/${createdMat.id}`,
      method: 'DELETE',
      query: { __pathname: `/api/materials/${createdMat.id}` },
    });
    if (resDeleteMat.statusCode !== 200) {
      throw new Error('DELETE /api/materials/:id failed');
    }
    const resGetUploadAfter = await invokeHandler(indexHandler, {
      url: `/api/index.js?__pathname=${uploadPathname}`,
      method: 'GET',
      query: { __pathname: uploadPathname },
    });
    console.log('  4.23 Attachment orphan cleanup:', resGetUploadBefore.statusCode, '->', resGetUploadAfter.statusCode);
    if (resGetUploadAfter.statusCode !== 404) {
      throw new Error(`Expected deleted material attachment to return 404, got ${resGetUploadAfter.statusCode}`);
    }

    // ==========================================
    // Section 5: Production Security, HttpOnly Cookies, RBAC & Server Grading
    // ==========================================
    console.log('\n--- Section 5: Production Auth, RBAC & Authoritative Server Grading ---');
    const prevEnforceProdAuth = process.env.ENFORCE_PROD_AUTH;
    const prevSessionSecret = process.env.SESSION_SECRET;
    process.env.ENFORCE_PROD_AUTH = 'true';
    process.env.SESSION_SECRET = 'test-suite-session-secret-0123456789abcdef0123456789abcdef';

    try {
      const { createSessionCookieHeader } = await import('../server/auth.ts');
      const stuCookie = createSessionCookieHeader({
        userId: 'stu-1',
        role: 'student',
        email: 'sofia.martinez@keyinstitute.edu.sv',
      }).split(';')[0];
      const tchCookie = createSessionCookieHeader({
        userId: 'tch-1',
        role: 'teacher',
        email: 'roberto.mendez@keyinstitute.edu.sv',
      }).split(';')[0];

      // 5.1 Unauthenticated GET /api/bootstrap leaks zero users/attempts in production
      const resBootAnon = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/bootstrap',
        query: { __pathname: '/api/bootstrap' },
      });
      const bootAnon = JSON.parse(resBootAnon.body);
      console.log('  5.1 GET /api/bootstrap without cookie:', resBootAnon.statusCode, 'Users:', bootAnon.users?.length, 'Attempts:', bootAnon.attempts?.length);
      if (resBootAnon.statusCode !== 200 || bootAnon.users?.length !== 0 || bootAnon.attempts?.length !== 0) {
        throw new Error('Unauthenticated /api/bootstrap in production must return empty users and attempts');
      }

      // 5.2 Password login disabled & OAuth without accessToken rejected in production
      const resOAuthNoToken = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/auth/microsoft',
        method: 'POST',
        query: { __pathname: '/api/auth/microsoft' },
        headers: { 'x-forwarded-for': '198.51.100.10' },
        body: { name: 'Attacker', email: 'attacker@keyinstitute.edu.sv' },
      });
      console.log('  5.2a POST /api/auth/microsoft without accessToken:', resOAuthNoToken.statusCode, JSON.parse(resOAuthNoToken.body).code);
      if (resOAuthNoToken.statusCode !== 401 || JSON.parse(resOAuthNoToken.body).code !== 'TOKEN_REQUIRED') {
        throw new Error('Microsoft login without accessToken must return 401 TOKEN_REQUIRED in production');
      }

      const resPasswordLogin = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/auth/login',
        method: 'POST',
        query: { __pathname: '/api/auth/login' },
        body: { email: 'tch-1@keyinstitute.edu.sv', password: 'any' },
      });
      console.log('  5.2b POST /api/auth/login in production:', resPasswordLogin.statusCode, JSON.parse(resPasswordLogin.body).code);
      if (resPasswordLogin.statusCode !== 403 || JSON.parse(resPasswordLogin.body).code !== 'LOCAL_AUTH_DISABLED') {
        throw new Error('POST /api/auth/login must return 403 LOCAL_AUTH_DISABLED in production');
      }

      // 5.3 Tampered session cookie is rejected
      const tamperedCookie = `${stuCookie.slice(0, -4)}0000`;
      const resTampered = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/bootstrap',
        query: { __pathname: '/api/bootstrap' },
        headers: { cookie: tamperedCookie },
      });
      const bootTampered = JSON.parse(resTampered.body);
      console.log('  5.3 Tampered cookie rejected:', resTampered.statusCode, 'User:', bootTampered.user, 'Users:', bootTampered.users?.length);
      if (bootTampered.user !== null || bootTampered.users?.length !== 0) {
        throw new Error('Tampered session cookie must not authenticate');
      }

      // 5.4 Student session only sees own data and gets 403 on teacher routes & other users
      const resBootStu = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/bootstrap',
        query: { __pathname: '/api/bootstrap' },
        headers: { cookie: stuCookie },
      });
      const bootStu = JSON.parse(resBootStu.body);
      console.log('  5.4a Student /api/bootstrap:', resBootStu.statusCode, 'Users:', bootStu.users?.length, 'Attempts:', bootStu.attempts?.length);
      if (
        resBootStu.statusCode !== 200 ||
        bootStu.user?.id !== 'stu-1' ||
        bootStu.users?.length !== 1 ||
        bootStu.attempts?.some((a) => a.userId !== 'stu-1')
      ) {
        throw new Error('Student bootstrap must return only current student and own attempts');
      }

      const resStuCreateMat = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/materials',
        method: 'POST',
        query: { __pathname: '/api/materials' },
        headers: { cookie: stuCookie },
        body: { title: 'Hack', section: 'math', category: 'X', summary: 'X', content: 'X', readingTimeMinutes: 1 },
      });
      const resStuDelMat = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/materials/mat-1',
        method: 'DELETE',
        query: { __pathname: '/api/materials/mat-1' },
        headers: { cookie: stuCookie },
      });
      const resStuEditOther = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/users/stu-2/cohort',
        method: 'PUT',
        query: { __pathname: '/api/users/stu-2/cohort' },
        headers: { cookie: stuCookie },
        body: { cohort: 'Hacked', updatedByRole: 'teacher' },
      });
      console.log('  5.4b Student RBAC blocks:', resStuCreateMat.statusCode, resStuDelMat.statusCode, resStuEditOther.statusCode);
      if (resStuCreateMat.statusCode !== 403 || resStuDelMat.statusCode !== 403 || resStuEditOther.statusCode !== 403) {
        throw new Error('Student must receive 403 on teacher material endpoints and editing another user');
      }

      // 5.5 Teacher session gets full users/attempts and can update student cohort
      const resBootTch = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/bootstrap',
        query: { __pathname: '/api/bootstrap' },
        headers: { cookie: tchCookie },
      });
      const bootTch = JSON.parse(resBootTch.body);
      console.log('  5.5a Teacher /api/bootstrap:', resBootTch.statusCode, 'Users:', bootTch.users?.length, 'Attempts:', bootTch.attempts?.length);
      if (resBootTch.statusCode !== 200 || bootTch.users?.length < 2 || bootTch.attempts?.length < 2) {
        throw new Error('Teacher bootstrap must return all users and attempts');
      }

      const resTchCohort = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/users/stu-2/cohort',
        method: 'PUT',
        query: { __pathname: '/api/users/stu-2/cohort' },
        headers: { cookie: tchCookie },
        body: { cohort: 'Ciclo 1 2028' },
      });
      console.log('  5.5b Teacher cohort update:', resTchCohort.statusCode, JSON.parse(resTchCohort.body).user?.cohort);
      if (resTchCohort.statusCode !== 200 || JSON.parse(resTchCohort.body).user?.cohort !== 'Ciclo 1 2028') {
        throw new Error('Teacher session must be allowed to update student cohort');
      }

      // 5.6 Authoritative server-side grading overrides spoofed client score
      const resSpoofAttempt = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/attempts',
        method: 'POST',
        query: { __pathname: '/api/attempts' },
        headers: { cookie: stuCookie },
        body: {
          userId: 'stu-2', // should be forced to stu-1 from session cookie
          mode: 'sprint_math',
          modeTitle: 'Sprint M-01: Aritmética',
          readingCorrect: 0,
          readingTotal: 0,
          mathCorrect: 14,
          mathTotal: 14,
          totalCorrect: 14,
          totalQuestions: 14,
          percentage: 100,
          scaledScore: 1600,
          durationSeconds: 90,
          answers: {
            'matematicas-key2-1': 'C',
            'matematicas-key2-2': 'A',
            'matematicas-key2-46': '24',
          },
        },
      });
      const spoofSaved = JSON.parse(resSpoofAttempt.body).attempt;
      console.log('  5.6 Server grading override:', resSpoofAttempt.statusCode, 'userId:', spoofSaved?.userId, 'correct:', spoofSaved?.totalCorrect, 'scaledScore:', spoofSaved?.scaledScore);
      if (
        resSpoofAttempt.statusCode !== 201 ||
        spoofSaved?.userId !== 'stu-1' ||
        spoofSaved?.totalCorrect !== 2 ||
        spoofSaved?.scaledScore !== 292 // 2 de las 13 de M-01: 200 + 600 · 2/13
      ) {
        throw new Error('Server must override spoofed score/userId using authoritative grading and session');
      }

      // 5.7 On-demand GET /api/attempts/:id with RBAC checks
      const savedId = spoofSaved.id;
      const stu2Cookie = createSessionCookieHeader({
        userId: 'stu-2',
        role: 'student',
        email: 'diego.lopez@keyinstitute.edu.sv',
      }).split(';')[0];

      const resAttemptOwner = await invokeHandler(indexHandler, {
        url: `/api/index.js?__pathname=/api/attempts/${savedId}`,
        method: 'GET',
        query: { __pathname: `/api/attempts/${savedId}` },
        headers: { cookie: stuCookie },
      });
      const resAttemptTeacher = await invokeHandler(indexHandler, {
        url: `/api/index.js?__pathname=/api/attempts/${savedId}`,
        method: 'GET',
        query: { __pathname: `/api/attempts/${savedId}` },
        headers: { cookie: tchCookie },
      });
      const resAttemptOtherStu = await invokeHandler(indexHandler, {
        url: `/api/index.js?__pathname=/api/attempts/${savedId}`,
        method: 'GET',
        query: { __pathname: `/api/attempts/${savedId}` },
        headers: { cookie: stu2Cookie },
      });
      console.log(
        '  5.7 GET /api/attempts/:id RBAC (owner/teacher/other):',
        resAttemptOwner.statusCode,
        resAttemptTeacher.statusCode,
        resAttemptOtherStu.statusCode
      );
      if (
        resAttemptOwner.statusCode !== 200 ||
        resAttemptTeacher.statusCode !== 200 ||
        resAttemptOtherStu.statusCode !== 403 ||
        JSON.parse(resAttemptOwner.body).attempt?.id !== savedId
      ) {
        throw new Error('GET /api/attempts/:id must allow owner and teacher, and reject other students with 403');
      }

      // 5.8 Attachment > 3 MB returns 413 ATTACHMENT_TOO_LARGE
      const resTooLarge = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/materials',
        method: 'POST',
        query: { __pathname: '/api/materials' },
        headers: { cookie: tchCookie },
        body: {
          title: 'Adjunto demasiado pesado',
          section: 'math',
          category: 'Geometría',
          summary: 'Prueba de límite 3 MB',
          content: 'Contenido',
          readingTimeMinutes: 5,
          attachmentName: 'pesado.pdf',
          attachmentMime: 'application/pdf',
          attachmentSize: 3 * 1024 * 1024 + 1,
          attachmentDataBase64: 'JVBERi0xLjQ=',
        },
      });
      console.log('  5.8 Attachment > 3 MB guard:', resTooLarge.statusCode, JSON.parse(resTooLarge.body).code);
      if (resTooLarge.statusCode !== 413 || JSON.parse(resTooLarge.body).code !== 'ATTACHMENT_TOO_LARGE') {
        throw new Error('Material attachment larger than 3 MB must return 413 ATTACHMENT_TOO_LARGE');
      }
    } finally {
      if (prevEnforceProdAuth === undefined) delete process.env.ENFORCE_PROD_AUTH;
      else process.env.ENFORCE_PROD_AUTH = prevEnforceProdAuth;
      if (prevSessionSecret === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = prevSessionSecret;
    }

    // ==========================================
    // Section 6: Expanded Security Suite (#31, #32, #34, #36)
    // ==========================================
    console.log('\n--- Section 6: Passwords, CORS Allowlist, Rate Limiting, IDOR & XSS ---');

    // 6.1 (#31) No plaintext passwords stored and email-only login rejected in dev & prod
    const pwRow = await dbGet('SELECT COUNT(*) as cnt FROM users WHERE password != \'\'');
    const resEmailOnlyDev = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/auth/login',
      method: 'POST',
      query: { __pathname: '/api/auth/login' },
      body: { email: 'sofia.martinez@keyinstitute.edu.sv' },
    });
    console.log('  6.1 Non-empty passwords:', pwRow?.cnt, 'Dev email-only login:', resEmailOnlyDev.statusCode);
    if (Number(pwRow?.cnt ?? -1) !== 0 || resEmailOnlyDev.statusCode !== 403) {
      throw new Error('Users table must store no passwords and /api/auth/login must return 403 even in dev');
    }

    const prevProd2 = process.env.ENFORCE_PROD_AUTH;
    const prevSecret2 = process.env.SESSION_SECRET;
    const prevOrigins = process.env.ALLOWED_ORIGINS;
    process.env.ENFORCE_PROD_AUTH = 'true';
    process.env.SESSION_SECRET = 'test-suite-session-secret-0123456789abcdef0123456789abcdef';
    process.env.ALLOWED_ORIGINS = 'https://ktest.keyinstitute.com';

    try {
      const { createSessionCookieHeader } = await import('../server/auth.ts');
      const stu1Cookie = createSessionCookieHeader({
        userId: 'stu-1',
        role: 'student',
        email: 'sofia.martinez@keyinstitute.edu.sv',
      }).split(';')[0];
      const tch1Cookie = createSessionCookieHeader({
        userId: 'tch-1',
        role: 'teacher',
        email: 'roberto.mendez@keyinstitute.edu.sv',
      }).split(';')[0];
      const expiredCookie = createSessionCookieHeader(
        {
          userId: 'stu-1',
          role: 'student',
          email: 'sofia.martinez@keyinstitute.edu.sv',
        },
        -60
      ).split(';')[0];

      // 6.2 (#32) CORS allowlist enforcement
      const resEvilGet = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/health',
        query: { __pathname: '/api/health' },
        headers: { origin: 'https://evil.example' },
      });
      const resEvilOpt = await invokeHandler(indexHandler, {
        url: '/api/auth/google',
        method: 'OPTIONS',
        headers: { origin: 'https://evil.example' },
      });
      const resGoodGet = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/health',
        query: { __pathname: '/api/health' },
        headers: { origin: 'https://ktest.keyinstitute.com' },
      });
      const resGoodOpt = await invokeHandler(indexHandler, {
        url: '/api/auth/google',
        method: 'OPTIONS',
        headers: { origin: 'https://ktest.keyinstitute.com' },
      });
      console.log(
        '  6.2 CORS (evil/good):',
        resEvilGet.headers['access-control-allow-origin'] ?? 'none',
        resGoodGet.headers['access-control-allow-origin']
      );
      if (
        resEvilGet.headers['access-control-allow-origin'] !== undefined ||
        resEvilGet.headers['access-control-allow-credentials'] !== undefined ||
        resEvilOpt.headers['access-control-allow-origin'] !== undefined ||
        resGoodGet.headers['access-control-allow-origin'] !== 'https://ktest.keyinstitute.com' ||
        resGoodGet.headers['access-control-allow-credentials'] !== 'true' ||
        resGoodGet.headers['vary'] !== 'Origin' ||
        resGoodOpt.headers['access-control-allow-origin'] !== 'https://ktest.keyinstitute.com'
      ) {
        throw new Error('CORS allowlist check failed');
      }

      // 6.3 (#34) Rate limiting on auth (11th req -> 429) and attachment uploads (11th req -> 429)
      for (let i = 0; i < 10; i++) {
        const resAttempt = await invokeHandler(indexHandler, {
          url: '/api/index.js?__pathname=/api/auth/google',
          method: 'POST',
          query: { __pathname: '/api/auth/google' },
          headers: { 'x-forwarded-for': '203.0.113.50' },
          body: { name: 'Rate Test', email: 'rate@gmail.com' },
        });
        if (resAttempt.statusCode === 429) {
          throw new Error(`Auth request ${i + 1} was rate-limited too early`);
        }
      }
      const resAuthLimited = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/auth/google',
        method: 'POST',
        query: { __pathname: '/api/auth/google' },
        headers: { 'x-forwarded-for': '203.0.113.50' },
        body: { name: 'Rate Test', email: 'rate@gmail.com' },
      });
      const authLimitedBody = JSON.parse(resAuthLimited.body);
      console.log(
        '  6.3a Auth rate limit (11th req):',
        resAuthLimited.statusCode,
        authLimitedBody.code,
        'Retry-After:',
        resAuthLimited.headers['retry-after']
      );
      if (
        resAuthLimited.statusCode !== 429 ||
        authLimitedBody.code !== 'RATE_LIMIT_EXCEEDED' ||
        Number(resAuthLimited.headers['retry-after']) < 1
      ) {
        throw new Error('11th auth request within 1 minute must return 429 RATE_LIMIT_EXCEEDED with Retry-After');
      }

      const tchRateCookie = createSessionCookieHeader({
        userId: 'tch-2',
        role: 'teacher',
        email: 'elena.valladares@keyinstitute.edu.sv',
      }).split(';')[0];
      const createdUploadIds = [];
      for (let i = 0; i < 10; i++) {
        const resUp = await invokeHandler(indexHandler, {
          url: '/api/index.js?__pathname=/api/materials',
          method: 'POST',
          query: { __pathname: '/api/materials' },
          headers: { cookie: tchRateCookie },
          body: {
            title: `Upload RL ${i}`,
            section: 'math',
            category: 'Test',
            summary: 'Test',
            content: 'Test',
            readingTimeMinutes: 1,
            attachmentName: `rl-${i}.txt`,
            attachmentMime: 'text/plain',
            attachmentSize: 4,
            attachmentDataBase64: 'dGVzdA==',
          },
        });
        if (resUp.statusCode === 429) {
          throw new Error(`Upload ${i + 1} was rate-limited too early`);
        }
        const upId = JSON.parse(resUp.body).material?.id;
        if (upId) createdUploadIds.push(upId);
      }
      const resUploadLimited = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/materials',
        method: 'POST',
        query: { __pathname: '/api/materials' },
        headers: { cookie: tchRateCookie },
        body: {
          title: 'Upload RL 11',
          section: 'math',
          category: 'Test',
          summary: 'Test',
          content: 'Test',
          readingTimeMinutes: 1,
          attachmentName: 'rl-11.txt',
          attachmentMime: 'text/plain',
          attachmentSize: 4,
          attachmentDataBase64: 'dGVzdA==',
        },
      });
      console.log('  6.3b Upload rate limit (11th req):', resUploadLimited.statusCode, JSON.parse(resUploadLimited.body).code);
      if (resUploadLimited.statusCode !== 429 || JSON.parse(resUploadLimited.body).code !== 'RATE_LIMIT_EXCEEDED') {
        throw new Error('11th upload request must return 429 RATE_LIMIT_EXCEEDED');
      }
      for (const id of createdUploadIds) {
        await invokeHandler(indexHandler, {
          url: `/api/index.js?__pathname=/api/materials/${id}`,
          method: 'DELETE',
          query: { __pathname: `/api/materials/${id}` },
          headers: { cookie: tchRateCookie },
        });
      }

      // 6.4 (#36) IDOR across students
      const resIdorList = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/attempts&userId=stu-2',
        method: 'GET',
        query: { __pathname: '/api/attempts', userId: 'stu-2' },
        headers: { cookie: stu1Cookie },
      });
      const idorListAttempts = JSON.parse(resIdorList.body).attempts || [];
      const resIdorDetail = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/attempts/att-3',
        method: 'GET',
        query: { __pathname: '/api/attempts/att-3' },
        headers: { cookie: stu1Cookie },
      });
      console.log(
        '  6.4 IDOR checks:',
        resIdorList.statusCode,
        'all stu-1:',
        idorListAttempts.every((a) => a.userId === 'stu-1'),
        'other detail:',
        resIdorDetail.statusCode
      );
      if (
        resIdorList.statusCode !== 200 ||
        idorListAttempts.some((a) => a.userId !== 'stu-1') ||
        resIdorDetail.statusCode !== 403
      ) {
        throw new Error('IDOR protection failed for student attempt endpoints');
      }

      // 6.5 (#36) Missing and expired session cookies rejected across all protected routes
      const protectedRoutes = [
        { method: 'GET', path: '/api/attempts' },
        { method: 'GET', path: '/api/attempts/att-1' },
        { method: 'POST', path: '/api/attempts', body: { mode: 'simulacro' } },
        { method: 'PUT', path: '/api/users/stu-1/cohort', body: { cohort: '2027' } },
        { method: 'GET', path: '/api/materials' },
        { method: 'POST', path: '/api/materials', body: { title: 'Unauth' } },
        { method: 'PUT', path: '/api/materials/mat-1', body: { title: 'Unauth' } },
        { method: 'DELETE', path: '/api/materials/mat-1' },
        { method: 'GET', path: '/api/uploads/any-file.pdf' },
      ];
      for (const route of protectedRoutes) {
        for (const [label, headers] of [
          ['missing cookie', {}],
          ['expired cookie', { cookie: expiredCookie }],
        ]) {
          const resProt = await invokeHandler(indexHandler, {
            url: `/api/index.js?__pathname=${route.path}`,
            method: route.method,
            query: { __pathname: route.path },
            headers,
            body: route.body || null,
          });
          if (resProt.statusCode !== 401 || JSON.parse(resProt.body).code !== 'UNAUTHENTICATED') {
            throw new Error(`Expected 401 UNAUTHENTICATED for ${route.method} ${route.path} (${label}), got ${resProt.statusCode}`);
          }
        }
      }
      console.log('  6.5 Protected routes reject missing & expired cookies:', protectedRoutes.length * 2, 'checks passed');

      // 6.6 (#36) XSS payload stored literally as JSON data
      const xssPayload = '<script>window.__xss=1</script>';
      const resXssMat = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/materials',
        method: 'POST',
        query: { __pathname: '/api/materials' },
        headers: { cookie: tch1Cookie },
        body: {
          title: `Guía ${xssPayload}`,
          section: 'math',
          category: 'Seguridad',
          summary: xssPayload,
          content: `Texto ${xssPayload}`,
          readingTimeMinutes: 3,
        },
      });
      const xssMat = JSON.parse(resXssMat.body).material;
      const resXssUser = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/users/stu-3/cohort',
        method: 'PUT',
        query: { __pathname: '/api/users/stu-3/cohort' },
        headers: { cookie: tch1Cookie },
        body: { cohort: '2027', name: `Ana ${xssPayload}` },
      });
      const xssUser = JSON.parse(resXssUser.body).user;
      console.log('  6.6 XSS payload stored safely:', resXssMat.statusCode, resXssUser.statusCode);
      if (
        resXssMat.statusCode !== 201 ||
        !xssMat?.title?.includes(xssPayload) ||
        resXssUser.statusCode !== 200 ||
        !xssUser?.name?.includes(xssPayload)
      ) {
        throw new Error('XSS literal round-trip verification failed');
      }
      if (xssMat?.id) {
        await invokeHandler(indexHandler, {
          url: `/api/index.js?__pathname=/api/materials/${xssMat.id}`,
          method: 'DELETE',
          query: { __pathname: `/api/materials/${xssMat.id}` },
          headers: { cookie: tch1Cookie },
        });
      }

      // 6.7 (#33, #40) API & Vercel security headers, SVG upload attachment hardening & self-hosted fonts
      const resSecHealth = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/health',
        query: { __pathname: '/api/health' },
      });
      if (
        resSecHealth.headers['x-content-type-options'] !== 'nosniff' ||
        resSecHealth.headers['referrer-policy'] !== 'strict-origin-when-cross-origin' ||
        !String(resSecHealth.headers['permissions-policy'] || '').includes('camera=()') ||
        !String(resSecHealth.headers['permissions-policy'] || '').includes('microphone=()') ||
        !String(resSecHealth.headers['permissions-policy'] || '').includes('geolocation=()') ||
        resSecHealth.headers['x-frame-options'] !== 'DENY' ||
        !String(resSecHealth.headers['content-security-policy'] || '').includes("frame-ancestors 'none'") ||
        resSecHealth.headers['strict-transport-security'] !== 'max-age=63072000; includeSubDomains'
      ) {
        throw new Error('API security headers missing or invalid on GET /api/health');
      }

      const svgPayload = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
      const resSvgMat = await invokeHandler(indexHandler, {
        url: '/api/index.js?__pathname=/api/materials',
        method: 'POST',
        query: { __pathname: '/api/materials' },
        headers: { cookie: tch1Cookie },
        body: {
          title: 'Material SVG',
          section: 'math',
          category: 'Seguridad',
          summary: 'Prueba SVG',
          content: 'Prueba',
          readingTimeMinutes: 1,
          attachmentName: 'diagrama.svg',
          attachmentMime: 'image/svg+xml',
          attachmentSize: svgPayload.length,
          attachmentDataBase64: Buffer.from(svgPayload, 'utf-8').toString('base64'),
        },
      });
      const svgMat = JSON.parse(resSvgMat.body).material;
      if (resSvgMat.statusCode !== 201 || !svgMat?.attachmentUrl) {
        throw new Error('Expected SVG test material upload to succeed');
      }
      const resSvgGet = await invokeHandler(indexHandler, {
        url: `/api/index.js?__pathname=${svgMat.attachmentUrl}`,
        method: 'GET',
        query: { __pathname: svgMat.attachmentUrl },
        headers: { cookie: stu1Cookie },
      });
      await invokeHandler(indexHandler, {
        url: `/api/index.js?__pathname=/api/materials/${svgMat.id}`,
        method: 'DELETE',
        query: { __pathname: `/api/materials/${svgMat.id}` },
        headers: { cookie: tch1Cookie },
      });
      if (
        resSvgGet.statusCode !== 200 ||
        !String(resSvgGet.headers['content-disposition'] || '').startsWith('attachment;') ||
        resSvgGet.headers['x-frame-options'] !== 'SAMEORIGIN' ||
        !String(resSvgGet.headers['content-security-policy'] || '').includes("frame-ancestors 'self'")
      ) {
        throw new Error('SVG uploads must force Content-Disposition: attachment and SAMEORIGIN/self framing');
      }

      const vercelConfig = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf-8')
      );
      const rootHeaderRule = (vercelConfig.headers || []).find((h) => h.source === '/(.*)');
      const uploadsHeaderRule = (vercelConfig.headers || []).find(
        (h) => h.source === '/api/uploads/(.*)'
      );
      const headerMap = new Map(
        (rootHeaderRule?.headers || []).map((item) => [item.key, item.value])
      );
      const uploadsMap = new Map(
        (uploadsHeaderRule?.headers || []).map((item) => [item.key, item.value])
      );
      const csp = String(headerMap.get('Content-Security-Policy') || '');
      const scriptSrcMatch = csp.match(/script-src\s+([^;]+)/);
      if (
        !csp.includes("frame-ancestors 'none'") ||
        !csp.includes('https://accounts.google.com') ||
        !csp.includes('https://login.microsoftonline.com') ||
        !csp.includes('https://www.youtube.com') ||
        !csp.includes('https://www.youtube-nocookie.com') ||
        !csp.includes("font-src 'self' data:") ||
        csp.includes('fonts.googleapis.com') ||
        csp.includes('fonts.gstatic.com') ||
        !scriptSrcMatch ||
        scriptSrcMatch[1].includes("'unsafe-inline'") ||
        headerMap.get('Strict-Transport-Security') !== 'max-age=63072000; includeSubDomains' ||
        headerMap.get('X-Content-Type-Options') !== 'nosniff' ||
        headerMap.get('Referrer-Policy') !== 'strict-origin-when-cross-origin' ||
        headerMap.get('Permissions-Policy') !== 'camera=(), microphone=(), geolocation=()' ||
        headerMap.get('X-Frame-Options') !== 'DENY' ||
        !String(uploadsMap.get('Content-Security-Policy') || '').includes("frame-ancestors 'self'") ||
        uploadsMap.get('X-Frame-Options') !== 'SAMEORIGIN'
      ) {
        throw new Error('vercel.json security headers configuration failed validation');
      }

      const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
      if (
        indexHtml.includes('fonts.googleapis.com') ||
        indexHtml.includes('fonts.gstatic.com')
      ) {
        throw new Error('index.html must not reference Google Fonts; fonts must be self-hosted');
      }
      console.log('  6.7 Security headers, SVG attachment hardening, and self-hosted fonts verified.');
    } finally {
      if (prevProd2 === undefined) delete process.env.ENFORCE_PROD_AUTH;
      else process.env.ENFORCE_PROD_AUTH = prevProd2;
      if (prevSecret2 === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = prevSecret2;
      if (prevOrigins === undefined) delete process.env.ALLOWED_ORIGINS;
      else process.env.ALLOWED_ORIGINS = prevOrigins;
    }

    // ==========================================
    // Section 7: Excel Exports for Admissions / Teachers (#45)
    // ==========================================
    console.log('\n--- Section 7: Excel Exports (.xlsx) ---');
    const zlib = await import('node:zlib');
    const extractZipEntries = (buf) => {
      const files = new Map();
      let offset = 0;
      while (offset + 30 <= buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
        const compMethod = buf.readUInt16LE(offset + 8);
        const compSize = buf.readUInt32LE(offset + 18);
        const nameLen = buf.readUInt16LE(offset + 26);
        const extraLen = buf.readUInt16LE(offset + 28);
        const name = buf.subarray(offset + 30, offset + 30 + nameLen).toString('utf-8');
        const dataStart = offset + 30 + nameLen + extraLen;
        const dataSlice = buf.subarray(dataStart, dataStart + compSize);
        const content =
          compMethod === 8
            ? zlib.inflateRawSync(dataSlice).toString('utf-8')
            : dataSlice.toString('utf-8');
        files.set(name, content);
        offset = dataStart + compSize;
      }
      return files;
    };

    const { createSessionCookieHeader: makeExportCookie } = await import('../server/auth.ts');
    const expStuCookie = makeExportCookie({
      userId: 'stu-1',
      role: 'student',
      email: 'sofia.martinez@keyinstitute.edu.sv',
    }).split(';')[0];
    const expTchCookie = makeExportCookie({
      userId: 'tch-1',
      role: 'teacher',
      email: 'roberto.mendez@keyinstitute.edu.sv',
    }).split(';')[0];
    const expExpiredCookie = makeExportCookie(
      {
        userId: 'tch-1',
        role: 'teacher',
        email: 'roberto.mendez@keyinstitute.edu.sv',
      },
      -60
    ).split(';')[0];

    for (const exportPath of ['/api/export/students', '/api/export/attempts']) {
      const unauth = await invokeHandler(indexHandler, {
        url: `/api/index.js?__pathname=${exportPath}`,
        query: { __pathname: exportPath },
      });
      const expired = await invokeHandler(indexHandler, {
        url: `/api/index.js?__pathname=${exportPath}`,
        query: { __pathname: exportPath },
        headers: { cookie: expExpiredCookie },
      });
      const studentRes = await invokeHandler(indexHandler, {
        url: `/api/index.js?__pathname=${exportPath}`,
        query: { __pathname: exportPath },
        headers: { cookie: expStuCookie },
      });
      if (
        unauth.statusCode !== 401 ||
        expired.statusCode !== 401 ||
        studentRes.statusCode !== 403
      ) {
        throw new Error(
          `RBAC failed on ${exportPath}: unauth=${unauth.statusCode}, expired=${expired.statusCode}, student=${studentRes.statusCode}`
        );
      }
    }

    const resExpStudentsAll = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/export/students',
      query: { __pathname: '/api/export/students' },
      headers: { cookie: expTchCookie },
    });
    const resExpStudentsFiltered = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/export/students',
      query: { __pathname: '/api/export/students', q: 'Sofía' },
      headers: { cookie: expTchCookie },
    });
    const studentsFilesAll = extractZipEntries(resExpStudentsAll.rawBody);
    const studentsFilesFilt = extractZipEntries(resExpStudentsFiltered.rawBody);
    const studentsSheetAll = studentsFilesAll.get('xl/worksheets/sheet1.xml') || '';
    const studentsSheetFilt = studentsFilesFilt.get('xl/worksheets/sheet1.xml') || '';

    if (
      resExpStudentsAll.statusCode !== 200 ||
      resExpStudentsAll.headers['content-type'] !==
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      !String(resExpStudentsAll.headers['content-disposition'] || '').includes(
        'ktest-estudiantes-'
      ) ||
      resExpStudentsAll.headers['cache-control'] !== 'no-store' ||
      resExpStudentsAll.rawBody.subarray(0, 4).readUInt32LE(0) !== 0x04034b50 ||
      !studentsFilesAll.has('[Content_Types].xml') ||
      !studentsFilesAll.has('xl/styles.xml') ||
      !studentsSheetAll.includes('Sofía Martínez') ||
      !studentsSheetFilt.includes('Sofía Martínez') ||
      studentsSheetFilt.includes('Diego')
    ) {
      throw new Error('GET /api/export/students failed .xlsx or filter verification');
    }

    const resExpAttemptsSimulacro = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/export/attempts',
      query: { __pathname: '/api/export/attempts', prueba: 'simulacro' },
      headers: { cookie: expTchCookie },
    });
    const attemptsFiles = extractZipEntries(resExpAttemptsSimulacro.rawBody);
    const attemptsSheet = attemptsFiles.get('xl/worksheets/sheet1.xml') || '';
    if (
      resExpAttemptsSimulacro.statusCode !== 200 ||
      !String(resExpAttemptsSimulacro.headers['content-disposition'] || '').includes(
        'ktest-intentos-'
      ) ||
      !attemptsSheet.includes('Simulacro completo') ||
      attemptsSheet.includes('Sprint M-01')
    ) {
      throw new Error('GET /api/export/attempts failed .xlsx or filter verification');
    }

    const { buildXlsxBuffer } = await import('../server/xlsx.ts');
    const formulaEntries = extractZipEntries(
      buildXlsxBuffer({
        sheetName: 'Prueba',
        columns: [{ header: 'Nombre' }],
        rows: [['=1+1'], ['+SUM(A1:A2)']],
      })
    );
    const formulaXml = formulaEntries.get('xl/worksheets/sheet1.xml') || '';
    if (!formulaXml.includes('&apos;=1+1') || !formulaXml.includes('&apos;+SUM(A1:A2)')) {
      throw new Error('Excel formula injection sanitization check failed');
    }
    console.log('  7.1 Teacher-only RBAC, native .xlsx OOXML structure, filters, and formula neutralization passed.');

    // ==========================================
    // Section 8: Términos y privacidad (ADR general/0012)
    // ==========================================
    console.log('--- Section 8: Aceptación de términos ---');
    // Las secciones anteriores agotan el límite de inicios de sesión por IP.
    const { dbRun } = await import('../server/dbDriver.ts');
    await dbRun('DELETE FROM rate_limits');
    const { VERSION_LEGAL } = await import('../src/legal/version.ts');
    const llamar = (path, { method = 'GET', body = null, cookie } = {}) =>
      invokeHandler(indexHandler, {
        url: `/api/index.js?__pathname=${path}`,
        method,
        body,
        query: { __pathname: path },
        headers: cookie ? { cookie } : {},
      });
    const nuevo = await llamar('/api/auth/google', {
      method: 'POST',
      body: { email: 'aspirante.nuevo@gmail.com', name: 'Aspirante Nuevo' },
    });
    const galleta = String(nuevo.headers['set-cookie']).split(';')[0];
    const antes = await llamar('/api/attempts', { method: 'POST', cookie: galleta, body: { mode: 'simulacro' } });
    const sinCasillaEdad = await llamar('/api/consent', {
      method: 'POST',
      cookie: galleta,
      body: { version: VERSION_LEGAL, acepta: true },
    });
    const versionVieja = await llamar('/api/consent', {
      method: 'POST',
      cookie: galleta,
      body: { version: '2000-01-01', acepta: true, edad: 'mayor' },
    });
    const sinSesion = await llamar('/api/consent', { method: 'POST', body: { version: VERSION_LEGAL, acepta: true } });
    const aceptado = await llamar('/api/consent', {
      method: 'POST',
      cookie: galleta,
      body: { version: VERSION_LEGAL, acepta: true, edad: 'mayor' },
    });
    const despues = await llamar('/api/attempts', { method: 'POST', cookie: galleta, body: { mode: 'simulacro' } });
    const estados = [antes, sinCasillaEdad, versionVieja, sinSesion, aceptado, despues].map((r) => r.statusCode);
    console.log('  7.1 Sin aceptar / sin edad / versión vieja / sin sesión / aceptar / después:', estados.join(' '));
    if (estados.join(' ') !== '403 400 400 401 200 201') {
      throw new Error('El consentimiento no se está exigiendo o guardando como debe');
    }
    if (JSON.parse(aceptado.body).user?.termsVersion !== VERSION_LEGAL) {
      throw new Error('No se guardó la versión aceptada');
    }

    // ==========================================
    // Section 9: Acceso, eliminación y conservación (ADR general/0013)
    // ==========================================
    console.log('--- Section 9: Datos propios, eliminación y borrado a los 4 meses ---');
    const exportado = await llamar('/api/me/export', { cookie: galleta });
    const copia = JSON.parse(exportado.body);
    if (
      exportado.statusCode !== 200 ||
      exportado.headers['cache-control'] !== 'no-store' ||
      copia.intentos.length !== 1 ||
      !copia.terminos.aceptadosEl ||
      copia.terminos.edadDeclarada !== 'mayor'
    ) {
      throw new Error('La descarga de datos no trae la cuenta, la aceptación, los encabezados y los intentos');
    }
    const docente = await llamar('/api/auth/microsoft', {
      method: 'POST',
      body: { email: 'docente.prueba@keyinstitute.edu.sv', name: 'Docente Prueba' },
    });
    const galletaDocente = String(docente.headers['set-cookie']).split(';')[0];
    const otro = await llamar('/api/auth/google', {
      method: 'POST',
      body: { email: 'para.eliminar@gmail.com', name: 'Para Eliminar' },
    });
    const otroId = JSON.parse(otro.body).user.id;
    const galletaOtro = String(otro.headers['set-cookie']).split(';')[0];
    const estados8 = [
      await llamar('/api/me', { method: 'DELETE' }),
      await llamar('/api/me', { method: 'DELETE', cookie: galletaDocente }),
      await llamar(`/api/users/${otroId}`, { method: 'DELETE', cookie: galleta }),
      await llamar('/api/users/tch-1', { method: 'DELETE', cookie: galletaDocente }),
      await llamar(`/api/users/${otroId}`, { method: 'DELETE', cookie: galletaDocente }),
      await llamar('/api/me', { method: 'DELETE', cookie: galleta }),
      await llamar('/api/me/export', { cookie: galleta }),
      await llamar('/api/me/export', { cookie: galletaOtro }),
      await llamar('/api/cron/purge'),
    ].map((r) => r.statusCode);
    console.log('  8.1 Permisos y eliminación:', estados8.join(' '));
    if (estados8.join(' ') !== '401 403 403 404 200 200 404 404 401') {
      throw new Error('La eliminación de cuentas no respeta los permisos');
    }
    const restos = await dbGet('SELECT COUNT(*) as n FROM test_attempts WHERE user_id = ?', [copia.usuario.id]);
    if (Number(restos.n) !== 0) throw new Error('Quedaron intentos de una cuenta eliminada');

    const insertar = (id, rol, fecha, terminos = '2026-12-12') =>
      dbRun(
        "INSERT INTO users (id, name, email, password, role, cohort, created_at, terms_version) VALUES (?, 'P', ?, '', ?, '', ?, ?)",
        [id, `${id}@x.sv`, rol, fecha, terminos]
      );
    const hoy = new Date('2027-06-15T00:00:00Z');
    await insertar('vencido', 'student', '2027-02-14T00:00:00Z');
    await dbRun(
      "INSERT INTO test_attempts (id, user_id, mode, mode_title, reading_correct, reading_total, math_correct, math_total, total_correct, total_questions, percentage, scaled_score, duration_seconds, answers_json, completed_at) VALUES ('att-vencido', 'vencido', 'simulacro', 'Simulacro', 0, 0, 0, 0, 0, 0, 0, 400, 10, '{}', '2027-02-14T01:00:00Z')"
    );
    await insertar('vigente', 'student', '2027-02-16T00:00:00Z');
    await insertar('docente-viejo', 'teacher', '2026-01-01T00:00:00Z');
    await insertar('sin-aceptar', 'student', '2027-06-01T00:00:00Z', null);
    await insertar('sin-aceptar-reciente', 'student', '2027-06-12T00:00:00Z', null);
    await insertar('sin-aceptar-antiguo', 'student', '2026-11-01T00:00:00Z', null);
    process.env.CRON_SECRET = 'secreto-de-prueba';
    const { purgeExpiredStudents } = await import('../server/database.ts');
    await purgeExpiredStudents(hoy);
    const quedan = [];
    for (const id of ['vencido', 'vigente', 'docente-viejo', 'sin-aceptar', 'sin-aceptar-reciente']) {
      if (await dbGet('SELECT id FROM users WHERE id = ?', [id])) quedan.push(id);
    }
    const intentosVencido = await dbGet('SELECT COUNT(*) as n FROM test_attempts WHERE user_id = ?', ['vencido']);
    const cronInvalido = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/cron/purge',
      query: { __pathname: '/api/cron/purge' },
      headers: { authorization: 'Bearer secreto-incorrecto' },
    });
    const cron = await invokeHandler(indexHandler, {
      url: '/api/index.js?__pathname=/api/cron/purge',
      query: { __pathname: '/api/cron/purge' },
      headers: { authorization: 'Bearer secreto-de-prueba' },
    });
    delete process.env.CRON_SECRET;
    console.log('  8.2 Borrado a los 4 meses, quedan:', quedan.join(', '), '| tarea:', cron.statusCode);
    if (
      quedan.join() !== 'vigente,docente-viejo,sin-aceptar-reciente' ||
      Number(intentosVencido.n) !== 0 ||
      cronInvalido.statusCode !== 401 ||
      cron.statusCode !== 200
    ) {
      throw new Error('El borrado a los 4 meses no funciona como debe');
    }

    // ==========================================
    // Section 10: Enlaces de YouTube en Materiales y migración v5 (ADR docente/0004)
    // ==========================================
    console.log('--- Section 10: Videos de YouTube en Materiales y migración v5 ---');
    await dbRun('DELETE FROM rate_limits');

    // 10.1 Verificar migración v5_material_youtube sobre una base heredada sin columna youtube_url
    const legacyDbPath = path.join(
      os.tmpdir(),
      `ktest-legacy-yt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.sqlite`
    );
    const prevDbPath = process.env.SQLITE_DB_PATH;
    const { createRequire } = await import('node:module');
    const requireFn = createRequire(import.meta.url);
    const { DatabaseSync } = requireFn('node:sqlite');
    const legacyDb = new DatabaseSync(legacyDbPath);
    legacyDb.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL CHECK(role IN ('student', 'teacher')),
        cohort TEXT NOT NULL DEFAULT '',
        microsoft_oid TEXT,
        google_id TEXT,
        auth_provider TEXT DEFAULT 'local',
        terms_version TEXT,
        terms_accepted_at TEXT,
        terms_age TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE study_materials (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        section TEXT NOT NULL CHECK(section IN ('reading', 'math')),
        category TEXT NOT NULL,
        summary TEXT NOT NULL,
        content TEXT NOT NULL,
        reading_time_minutes INTEGER NOT NULL,
        author_id TEXT NOT NULL,
        author_name TEXT NOT NULL,
        attachment_name TEXT,
        attachment_mime TEXT,
        attachment_size INTEGER,
        attachment_url TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE test_attempts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        mode TEXT NOT NULL,
        mode_title TEXT NOT NULL,
        reading_correct INTEGER NOT NULL,
        reading_total INTEGER NOT NULL,
        math_correct INTEGER NOT NULL,
        math_total INTEGER NOT NULL,
        total_correct INTEGER NOT NULL,
        total_questions INTEGER NOT NULL,
        percentage INTEGER NOT NULL,
        scaled_score INTEGER NOT NULL,
        duration_seconds INTEGER NOT NULL,
        answers_json TEXT NOT NULL,
        completed_at TEXT NOT NULL
      );
      CREATE TABLE uploaded_files (
        filename TEXT PRIMARY KEY,
        mime_type TEXT NOT NULL,
        size INTEGER NOT NULL,
        data_base64 TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL
      );
      CREATE TABLE rate_limits (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        reset_at INTEGER NOT NULL
      );
      INSERT INTO schema_migrations (version, applied_at) VALUES
        ('v1_columns', '2026-11-18T00:00:00Z'),
        ('v2_clear_passwords', '2026-12-11T00:00:00Z'),
        ('v3_terms', '2026-12-12T00:00:00Z'),
        ('v4_terms_age', '2026-12-12T00:00:00Z');
      INSERT INTO users (id, name, email, password, role, cohort, created_at)
        VALUES ('tch-1', 'Docente', 'doc@keyinstitute.edu.sv', '', 'teacher', 'Docentes', '2026-11-01T00:00:00Z');
      INSERT INTO study_materials (id, title, section, category, summary, content, reading_time_minutes, author_id, author_name, created_at)
        VALUES ('mat-legacy', 'Material previo', 'math', 'Álgebra', 'Resumen', 'Contenido', 5, 'tch-1', 'Docente', '2026-11-10T00:00:00Z');
    `);
    legacyDb.close();

    const dbDriverMod = await import('../server/dbDriver.ts');
    const dbMod = await import('../server/database.ts');
    try {
      dbDriverMod.resetLocalDbInstance();
      dbMod.resetDbInitPromise();
      process.env.SQLITE_DB_PATH = legacyDbPath;
      await dbMod.ensureDbReady();
      const migRow = await dbDriverMod.dbGet(
        "SELECT version FROM schema_migrations WHERE version = 'v5_material_youtube'"
      );
      const legacyMats = await dbMod.getAllStudyMaterials();
      const legacyItem = legacyMats.find((m) => m.id === 'mat-legacy');
      if (!migRow || !legacyItem || legacyItem.youtubeUrl !== null) {
        throw new Error('La migración v5_material_youtube no actualizó correctamente la base previa');
      }
      console.log('  10.1 Migración v5_material_youtube sobre base previa sin youtube_url verificada.');
    } finally {
      dbDriverMod.resetLocalDbInstance();
      dbMod.resetDbInitPromise();
      process.env.SQLITE_DB_PATH = prevDbPath;
      try {
        if (fs.existsSync(legacyDbPath)) fs.unlinkSync(legacyDbPath);
      } catch {}
    }

    // 10.2 Crear, validar, actualizar y limpiar youtubeUrl en /api/materials
    const resBadYtCreate = await llamar('/api/materials', {
      method: 'POST',
      cookie: galletaDocente,
      body: {
        title: 'Video inválido',
        section: 'math',
        category: 'Álgebra',
        summary: 'Prueba inválida',
        content: '',
        readingTimeMinutes: 5,
        youtubeUrl: 'https://evil.com/watch?v=dQw4w9WgXcQ',
      },
    });
    const resJsYtCreate = await llamar('/api/materials', {
      method: 'POST',
      cookie: galletaDocente,
      body: {
        title: 'Video XSS',
        section: 'math',
        category: 'Álgebra',
        summary: 'Prueba XSS',
        content: '',
        readingTimeMinutes: 5,
        youtubeUrl: 'javascript:alert(1)',
      },
    });
    const resGoodYtCreate = await llamar('/api/materials', {
      method: 'POST',
      cookie: galletaDocente,
      body: {
        title: 'Video de factorización',
        section: 'math',
        category: 'Álgebra',
        summary: 'Video explicativo paso a paso',
        content: '',
        readingTimeMinutes: 8,
        youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ?t=15',
      },
    });
    const ytMat = JSON.parse(resGoodYtCreate.body).material;
    if (
      resBadYtCreate.statusCode !== 400 ||
      JSON.parse(resBadYtCreate.body).code !== 'INVALID_YOUTUBE_URL' ||
      resJsYtCreate.statusCode !== 400 ||
      resGoodYtCreate.statusCode !== 201 ||
      ytMat?.youtubeUrl !== 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    ) {
      throw new Error('POST /api/materials con youtubeUrl no validó o normalizó correctamente');
    }

    const resListYt = await llamar('/api/materials', { cookie: galletaDocente });
    const listYt = JSON.parse(resListYt.body).materials || [];
    if (!listYt.some((m) => m.id === ytMat.id && m.youtubeUrl === 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')) {
      throw new Error('GET /api/materials no devolvió el campo youtubeUrl guardado');
    }

    const resBadYtPut = await llamar(`/api/materials/${ytMat.id}`, {
      method: 'PUT',
      cookie: galletaDocente,
      body: {
        title: ytMat.title,
        section: 'math',
        category: 'Álgebra',
        summary: ytMat.summary,
        content: '',
        readingTimeMinutes: 8,
        youtubeUrl: 'https://vimeo.com/123456',
      },
    });
    const resShortYtPut = await llamar(`/api/materials/${ytMat.id}`, {
      method: 'PUT',
      cookie: galletaDocente,
      body: {
        title: ytMat.title,
        section: 'math',
        category: 'Álgebra',
        summary: ytMat.summary,
        content: '',
        readingTimeMinutes: 8,
        youtubeUrl: 'https://www.youtube.com/shorts/abcdefghijk',
      },
    });
    const resClearYtPut = await llamar(`/api/materials/${ytMat.id}`, {
      method: 'PUT',
      cookie: galletaDocente,
      body: {
        title: ytMat.title,
        section: 'math',
        category: 'Álgebra',
        summary: ytMat.summary,
        content: 'Ahora con guía escrita',
        readingTimeMinutes: 8,
        youtubeUrl: null,
      },
    });
    const resDelYt = await llamar(`/api/materials/${ytMat.id}`, {
      method: 'DELETE',
      cookie: galletaDocente,
    });
    if (
      resBadYtPut.statusCode !== 400 ||
      resShortYtPut.statusCode !== 200 ||
      JSON.parse(resShortYtPut.body).material?.youtubeUrl !== 'https://www.youtube.com/watch?v=abcdefghijk' ||
      resClearYtPut.statusCode !== 200 ||
      JSON.parse(resClearYtPut.body).material?.youtubeUrl !== null ||
      resDelYt.statusCode !== 200
    ) {
      throw new Error('PUT/DELETE /api/materials/:id con youtubeUrl falló');
    }
    console.log('  10.2 Creación, validación, normalización, edición y borrado de enlace YouTube en API verificado.');

    console.log('\n======================================================');
    console.log('🎉 ALL VERIFICATION TESTS PASSED SUCCESSFULLY!');
    console.log('======================================================');
  } finally {
    // Clean up temporary database and verify original database was not modified
    try {
      const { resetLocalDbInstance } = await import('../server/dbDriver.ts');
      resetLocalDbInstance();
    } catch {}

    try {
      if (fs.existsSync(tmpTestDb)) {
        fs.unlinkSync(tmpTestDb);
      }
    } catch {}

    const origDbStatAfter = fs.statSync(origDbPath, { throwIfNoEntry: false });
    if (
      origDbStatBefore?.mtimeMs !== origDbStatAfter?.mtimeMs ||
      origDbStatBefore?.size !== origDbStatAfter?.size
    ) {
      console.error('FATAL: data/paa_platform.sqlite was modified by test run!');
      process.exit(1);
    }
    console.log('✓ Confirmed data/paa_platform.sqlite remained 100% pristine and unmodified.');
  }
}

runTests().catch(err => {
  console.error('Test run failed:', err);
  process.exit(1);
});
