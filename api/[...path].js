// Auto-generated self-contained Vercel Serverless Function bundle
if (typeof process !== 'undefined' && typeof process.on === 'function') {
  process.removeAllListeners('warning');
  process.on('warning', (warning) => {
    if (
      warning &&
      warning.name === 'DeprecationWarning' &&
      (warning.code === 'DEP0169' || (warning.message && warning.message.includes('url.parse')))
    ) {
      return;
    }
    console.warn(warning);
  });
}


// server/apiPlugin.ts
import crypto3 from "node:crypto";
import fs3 from "node:fs";
import path3 from "node:path";

// server/database.ts
import fs2 from "node:fs";
import path2 from "node:path";
import crypto2 from "node:crypto";

// server/dbDriver.ts
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
function createHttpError(message, statusCode, code) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (code) err.code = code;
  return err;
}
function loadEnvFile() {
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (!fs.existsSync(envPath)) return;
    const content = fs.readFileSync(envPath, "utf-8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim();
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
  }
}
loadEnvFile();
function getTursoConfig() {
  const rawUrl = process.env.TURSO_DATABASE_URL || "";
  const rawToken = process.env.TURSO_AUTH_TOKEN || "";
  const url = rawUrl.replace(/^['"]|['"]$/g, "").trim();
  const token = rawToken.replace(/^['"]|['"]$/g, "").trim().replace(/^EyJ/, "eyJ");
  return { url, token };
}
function isTursoConfigured() {
  if (process.env.SQLITE_DB_PATH && process.env.SQLITE_DB_PATH.trim() !== "" || process.env.FORCE_LOCAL_SQLITE === "true") {
    return false;
  }
  const { url, token } = getTursoConfig();
  return Boolean(url && token && !url.includes("xxxx"));
}
function getTursoPipelineUrl() {
  const { url } = getTursoConfig();
  const httpsUrl = url.replace(/^libsql:\/\//i, "https://").replace(/^wss:\/\//i, "https://").replace(/\/+$/, "");
  return `${httpsUrl}/v2/pipeline`;
}
function toHranaArg(val) {
  if (val === null || val === void 0) {
    return { type: "null" };
  }
  if (typeof val === "number") {
    if (Number.isInteger(val)) {
      return { type: "integer", value: String(val) };
    }
    return { type: "float", value: val };
  }
  if (typeof val === "boolean") {
    return { type: "integer", value: val ? "1" : "0" };
  }
  return { type: "text", value: String(val) };
}
function parseHranaResult(result) {
  if (!result || !Array.isArray(result.cols) || !Array.isArray(result.rows)) {
    return [];
  }
  const colNames = result.cols.map((c) => c.name);
  return result.rows.map((row) => {
    const obj = {};
    row.forEach((cell, idx) => {
      const key = colNames[idx];
      if (!cell || cell.type === "null") {
        obj[key] = null;
      } else if (cell.type === "integer" || cell.type === "float") {
        obj[key] = Number(cell.value);
      } else {
        obj[key] = cell.value ?? null;
      }
    });
    return obj;
  });
}
async function executeTursoPipeline(statements) {
  const pipelineUrl = getTursoPipelineUrl();
  const { token } = getTursoConfig();
  const requests = statements.map((s) => ({
    type: "execute",
    stmt: {
      sql: s.sql,
      args: (s.args || []).map(toHranaArg)
    }
  }));
  requests.push({ type: "close" });
  const response = await fetch(pipelineUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ requests })
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `Turso Cloud DB Error (${response.status}): ${errText || response.statusText}`
    );
  }
  const data = await response.json();
  const results = data.results || [];
  const parsedResults = [];
  for (const res of results) {
    if (res.type === "error") {
      throw new Error(
        `Turso SQL Error: ${res.error?.message || JSON.stringify(res.error)}`
      );
    }
    if (res.type === "ok" && res.response?.type === "execute" && res.response.result) {
      parsedResults.push(res.response.result);
    }
  }
  return parsedResults;
}
var localDbInstance = null;
var writableUploadsDir = null;
function getUploadsDir() {
  if (writableUploadsDir) return writableUploadsDir;
  const isVercel = Boolean(process.env.VERCEL);
  const baseDataDir = isVercel ? path.join("/tmp", "ktest-data") : path.resolve(process.cwd(), "data");
  try {
    const uploads = path.join(baseDataDir, "uploads");
    if (!fs.existsSync(uploads)) {
      fs.mkdirSync(uploads, { recursive: true });
    }
    writableUploadsDir = uploads;
    return uploads;
  } catch {
    const fallbackUploads = path.join("/tmp", "ktest-data", "uploads");
    try {
      if (!fs.existsSync(fallbackUploads)) {
        fs.mkdirSync(fallbackUploads, { recursive: true });
      }
    } catch {
    }
    writableUploadsDir = fallbackUploads;
    return fallbackUploads;
  }
}
function getLocalSqliteDb() {
  if (localDbInstance) return localDbInstance;
  const isVercel = Boolean(process.env.VERCEL);
  if (isVercel && !isTursoConfigured()) {
    throw createHttpError(
      "Faltan las variables de entorno de Turso (TURSO_DATABASE_URL y TURSO_AUTH_TOKEN) en la configuraci\xF3n de Vercel. Agr\xE9galas en Vercel -> Settings -> Environment Variables.",
      500,
      "TURSO_CREDENTIALS_MISSING"
    );
  }
  let DatabaseSync;
  try {
    const requireFn = createRequire(import.meta.url);
    const sqliteMod = requireFn("node:sqlite");
    if (!sqliteMod.DatabaseSync) {
      throw new Error("DatabaseSync export missing");
    }
    DatabaseSync = sqliteMod.DatabaseSync;
  } catch {
    throw createHttpError(
      "El motor node:sqlite no est\xE1 disponible en este entorno Node.js. En producci\xF3n sobre Vercel debes configurar TURSO_DATABASE_URL y TURSO_AUTH_TOKEN.",
      500,
      "SQLITE_NOT_AVAILABLE"
    );
  }
  const repoDbPath = process.env.SQLITE_DB_PATH || path.resolve(process.cwd(), "data", "paa_platform.sqlite");
  let activeDbPath = repoDbPath;
  if (isVercel) {
    const tmpDir = path.join("/tmp", "ktest-data");
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    const tmpDbPath = path.join(tmpDir, "paa_platform.sqlite");
    if (!fs.existsSync(tmpDbPath) && fs.existsSync(repoDbPath)) {
      try {
        fs.copyFileSync(repoDbPath, tmpDbPath);
      } catch {
      }
    }
    activeDbPath = tmpDbPath;
  } else {
    const dataDir = path.dirname(repoDbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }
  localDbInstance = new DatabaseSync(activeDbPath);
  return localDbInstance;
}
async function dbAll(sql, args = []) {
  if (isTursoConfigured()) {
    const [result] = await executeTursoPipeline([{ sql, args }]);
    return parseHranaResult(result);
  }
  const db = getLocalSqliteDb();
  return db.prepare(sql).all(...args);
}
async function dbGet(sql, args = []) {
  if (isTursoConfigured()) {
    const [result] = await executeTursoPipeline([{ sql, args }]);
    const rows = parseHranaResult(result);
    return rows[0];
  }
  const db = getLocalSqliteDb();
  return db.prepare(sql).get(...args);
}
async function dbRun(sql, args = []) {
  if (isTursoConfigured()) {
    const [result] = await executeTursoPipeline([{ sql, args }]);
    return { changes: Number(result?.affected_row_count ?? 0) };
  }
  const db = getLocalSqliteDb();
  const info = db.prepare(sql).run(...args);
  return { changes: Number(info?.changes ?? 0) };
}
async function dbBatch(statements) {
  if (statements.length === 0) return;
  if (isTursoConfigured()) {
    await executeTursoPipeline(statements);
    return;
  }
  const db = getLocalSqliteDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const stmt of statements) {
      db.prepare(stmt.sql).run(...stmt.args || []);
    }
    db.exec("COMMIT");
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
    }
    throw err;
  }
}

// server/auth.ts
import crypto from "node:crypto";
var SESSION_COOKIE_NAME = "ktest_session";
var DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7;
function isProdAuthEnforced() {
  return process.env.ENFORCE_PROD_AUTH === "true" || isTursoConfigured() || Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
}
function getSessionSecret() {
  const configured = process.env.SESSION_SECRET?.trim() || "";
  if (configured) return configured;
  if (isProdAuthEnforced()) {
    const err = new Error(
      "Falta la variable de entorno SESSION_SECRET en producci\xF3n."
    );
    err.statusCode = 500;
    err.code = "SESSION_SECRET_MISSING";
    throw err;
  }
  return "ktest-local-dev-secret-key-2026";
}
function signTokenBody(bodyBase64, secret) {
  return crypto.createHmac("sha256", secret).update(bodyBase64).digest("hex");
}
function createSessionToken(payload, ttlSeconds = DEFAULT_TTL_SECONDS) {
  const fullPayload = {
    ...payload,
    exp: Date.now() + ttlSeconds * 1e3
  };
  const bodyBase64 = Buffer.from(JSON.stringify(fullPayload), "utf-8").toString("base64url");
  const signature = signTokenBody(bodyBase64, getSessionSecret());
  return `${bodyBase64}.${signature}`;
}
function verifySessionToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [bodyBase64, sigHex] = parts;
  if (!bodyBase64 || !sigHex) return null;
  let expectedHex;
  try {
    expectedHex = signTokenBody(bodyBase64, getSessionSecret());
  } catch {
    return null;
  }
  const providedBuf = Buffer.from(sigHex, "utf-8");
  const expectedBuf = Buffer.from(expectedHex, "utf-8");
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;
  try {
    const json = Buffer.from(bodyBase64, "base64url").toString("utf-8");
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed.userId !== "string" || parsed.role !== "student" && parsed.role !== "teacher" || typeof parsed.email !== "string" || typeof parsed.exp !== "number") {
      return null;
    }
    if (parsed.exp <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}
function createSessionCookieHeader(payload, ttlSeconds = DEFAULT_TTL_SECONDS) {
  const token = createSessionToken(payload, ttlSeconds);
  const isSecure = Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${ttlSeconds}`,
    ...isSecure ? ["Secure"] : []
  ].join("; ");
}
function createLogoutCookieHeader() {
  const isSecure = Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
  return [
    `${SESSION_COOKIE_NAME}=`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    "Max-Age=0",
    ...isSecure ? ["Secure"] : []
  ].join("; ");
}
function readSessionFromRequest(req) {
  const rawCookieHeader = req.headers?.cookie;
  const cookieHeader = Array.isArray(rawCookieHeader) ? rawCookieHeader.join("; ") : rawCookieHeader || "";
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const name = part.slice(0, eqIdx).trim();
    if (name !== SESSION_COOKIE_NAME) continue;
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!rawVal) return null;
    try {
      return verifySessionToken(decodeURIComponent(rawVal));
    } catch {
      return verifySessionToken(rawVal);
    }
  }
  return null;
}
function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function verifyTeacherPinConstantTime(candidatePin) {
  const candidate = (candidatePin || "").trim();
  if (!candidate) return false;
  const expectedHash = (process.env.TEACHER_ACCESS_PIN_HASH || "").trim().toLowerCase();
  const expectedPlain = (process.env.TEACHER_ACCESS_PIN || "").trim();
  const targetHash = expectedHash || (expectedPlain ? sha256Hex(expectedPlain) : "");
  if (!targetHash) return false;
  const candidateHash = sha256Hex(candidate);
  const candidateBuf = Buffer.from(candidateHash, "utf-8");
  const targetBuf = Buffer.from(targetHash, "utf-8");
  if (candidateBuf.length !== targetBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, targetBuf);
}

// src/data/simulacroPaa.json
var simulacroPaa_default = {
  titulo: "Prueba de pr\xE1ctica de la PAA",
  fuente: "College Board Puerto Rico y Am\xE9rica Latina \xB7 transcripci\xF3n de Key Institute",
  partes: [
    {
      id: "lectura",
      numero: 1,
      titulo: "Lectura",
      area: "reading",
      minutos: 50,
      ejercicios: 45,
      instrucciones: "**NOTA**\n\nLas lecturas para esta prueba se tomaron de material impreso que presenta planteamientos significativos para el an\xE1lisis o evaluaci\xF3n. Las ideas contenidas en las lecturas son responsabilidad exclusiva de sus autores.\n\n**INSTRUCCIONES**\n\nLos ejercicios siguientes est\xE1n basados en el contenido de las lecturas. Despu\xE9s de leerlas, seleccione la mejor respuesta para cada ejercicio y oscurezca el espacio correspondiente en la hoja de respuestas. Conteste todos los ejercicios bas\xE1ndose en lo que las lecturas afirman o sugieren.",
      grupos: [
        {
          id: "lectura-g1",
          encabezado: "Los ejercicios del 1 al 11 se basan en la siguiente lectura:",
          introduccion: "La lectura trata sobre lo que acontece en una oficina m\xE9dica.",
          cuerpo: 'Fue ternura a primera vista. Lleg\xF3 de la mano de su padre, hurg\xF3 en el nuevo espacio intentando hacer un reconocimiento hasta que se dio cuenta de que era un espacio peque\xF1o. Hab\xEDa bebido de la ma\xF1ana su mejor (5) parte y se le escapaban rayitos de sol por los ojos. Parec\xEDa perderse entre las part\xEDculas de aire, como hilvanando ficciones en un mundo alterno.\n\n\u2014Iiiiiiii \u2014era su \xFAnica palabra, su \xFAnica oraci\xF3n. La repet\xEDa una y otra vez con distintos tonos, como si (10) el cambio de tonos diera sentidos distintos a esa vocal.\n\nY Guillermo se convirti\xF3 en el explorador de aquella ma\xF1ana de verano. Su mano, a veces, sin querer, tomaba la m\xEDa como buscando afianzarse en un puente de amor inadvertido. Al mismo tiempo, alzaba un vuelo (15) particular... escapando, lejos, muy lejos, de aquella extra\xF1a y fr\xEDa oficina. Su turno no llegaba y al parecer tardar\xEDa mucho m\xE1s. Mientras el padre completaba unos formularios que exig\xEDa el protocolo de la oficina, Guillermo caminaba; daba vueltas; se pon\xEDa en cuclillas; (20) empezaba a contar los sue\xF1os que llevaba entre sus dedos, dedos que se transformaban en alas de duende; luego, daba con las manos tres golpes en el piso y segu\xEDa volando.\n\n\u2014Iiiiiiiiiiiiii \u2014sub\xEDa el tono de su melod\xEDa. (25) Buscaba su "juguete" para decirle a su padre que se quer\xEDa ir. "Caminar" \u2014dec\xEDa la m\xE1quina, pero su padre no escuchaba, segu\xEDa llenando hojas y hojas detallando los pormenores de su historial. Creo que buscaba aliento entre el papel y la tinta, antes de seguir imponiendo amor (30) a su hijo nacido para despertar mariposas.\n\n\u2014Iiiiiiiiiiiii \u2014arg\xFC\xEDa con car\xE1cter. Y cuando la puerta se abr\xEDa, se escapaba para ir o para volver a cualquier parte, con su mirada llena de luz.\n\nYo estaba esperando tambi\xE9n a que llamaran a (35) mi hija. Hab\xEDamos ido all\xED busc\xE1ndole soluci\xF3n a un problema raro.\n\nGuillermo tropezaba una y otra vez con nuestras piernas y retomaba su vuelo, perdido en el tiempo y en el espacio. Al ritmo de esta danza regresaba con sus alitas (40) de duende a decirle a su padre iiiiiiiiiiiii. Era evidente que quer\xEDa irse. Quise abrazarlo, pero no me atrev\xED. En un mundo en el que se intenta resguardar a los ni\xF1os de la maldad cotidiana, no lo consider\xE9 apropiado.\n\nUuufff, hice un esfuerzo para contener las ganas, (45) aunque lo abrac\xE9 con el pensamiento, dirigida por su zigzagueante y profunda mirada, buscando conectar con su frecuencia, con su hermosa vibraci\xF3n. Los ni\xF1os que esperaban su turno miraban a Guillermo asustados. Y s\xED, no hab\xEDa duda, Guillermo era especial. Por eso, quiz\xE1 sin (50) conocerlo me inspir\xF3 tanta ternura.\n\nLa oficina fue vaci\xE1ndose. Mi hija ya estaba dentro con la doctora. Entonces el iiiiiii iiiii iiiii de Guillermo se intensific\xF3, no quer\xEDa seguir esperando en ese lugar. Vi como sus manos se bamboleaban en el aire (55) intentando capturar sus sue\xF1os. Guillermo escapaba impetuosamente de la obligaci\xF3n de estar presente, daba tres golpes en el suelo, como agitando mariposas, le nac\xEDan alas entre los dedos y transformaba aquella oficina en un solemne y misterioso mariposario.',
          notas: [],
          textos: [],
          preguntas: [
            "lectura-1",
            "lectura-2",
            "lectura-3",
            "lectura-4",
            "lectura-5",
            "lectura-6",
            "lectura-7",
            "lectura-8",
            "lectura-9",
            "lectura-10",
            "lectura-11"
          ]
        },
        {
          id: "lectura-g2",
          encabezado: "Los ejercicios del 12 al 18 se basan en la siguiente lectura:",
          introduccion: "La lectura trata sobre la relaci\xF3n entre los moluscos terrestres y la recuperaci\xF3n forestal.",
          cuerpo: 'Un equipo de investigadores estudi\xF3 los cambios en la composici\xF3n de los animales despu\xE9s de un incendio y concluy\xF3 que la fauna malacol\xF3gica\xB9 es buena indicadora de la recuperaci\xF3n forestal.\n\n(5) Los investigadores realizaron un muestreo en los l\xEDmites de un incendio ocurrido en la periferia de un parque natural. Su objetivo era comprobar si los moluscos terrestres recolonizaban las zonas quemadas o creaban refugios donde viv\xEDan los sobrevivientes.\n\n(10) "El fuego forestal cambia radicalmente las condiciones del h\xE1bitat para los moluscos terrestres, como la estructura de la vegetaci\xF3n y la cantidad de humus\xB2, lo cual afecta significativamente la composici\xF3n de esta comunidad animal", se\xF1al\xF3 Xavier Santos.\n\n(15) Seg\xFAn el equipo, los moluscos terrestres son buenos indicadores del proceso de recuperaci\xF3n de la fauna en bosques afectados por incendios porque son especies muy sensibles a las condiciones del suelo y la estructura vegetal. Los cient\xEDficos encontraron que hab\xEDa grandes (20) diferencias entre las estaciones de control y las zonas quemadas en las 25 especies de moluscos terrestres identificados.\n\nEn las zonas quemadas se observ\xF3 una ausencia significativa de numerosas especies caracter\xEDsticas del (25) bosque y un incremento de especies propias de los ambientes m\xE1s secos. Los bi\xF3logos demostraron as\xED los efectos negativos de un incendio forestal sobre la riqueza de moluscos.',
          notas: [
            "\xB9 *malacol\xF3gica: Parte de la zoolog\xEDa que trata sobre los moluscos.*",
            "\xB2 *humus: Capa superficial del suelo, constituida por la descomposici\xF3n de materiales animales y vegetales.*"
          ],
          textos: [],
          preguntas: [
            "lectura-12",
            "lectura-13",
            "lectura-14",
            "lectura-15",
            "lectura-16",
            "lectura-17",
            "lectura-18"
          ]
        },
        {
          id: "lectura-g3",
          encabezado: "Los ejercicios del 19 al 25 se basan en la siguiente lectura:",
          introduccion: "La lectura trata sobre la contaminaci\xF3n ac\xFAstica.",
          cuerpo: "La mayor\xEDa de las personas que viven en grandes ciudades considera que la contaminaci\xF3n ac\xFAstica es un factor medioambiental que influye significativamente en su calidad de vida. La contaminaci\xF3n ac\xFAstica urbana, o (5) ruido ambiental, es la indeseable consecuencia directa de las actividades que se desarrollan en las grandes ciudades.\n\nT\xE9cnicamente, el ruido es un tipo de energ\xEDa secundaria de los procesos o actividades, que se propaga por el ambiente desde el foco productor hasta el receptor. (10) La expresi\xF3n contaminaci\xF3n ac\xFAstica hace referencia al sonido molesto, o ruido, que puede producir efectos nocivos en las personas. Estos efectos pueden ser fisiol\xF3gicos, como p\xE9rdida de audici\xF3n, y sicol\xF3gicos, como una irritabilidad exagerada.\n\n(15) La contaminaci\xF3n ac\xFAstica altera las distintas actividades humanas: por un lado, entorpece la comunicaci\xF3n oral, que es la base de la convivencia; por el otro, perturba el sue\xF1o y el descanso, lo que impide la concentraci\xF3n y el aprendizaje, y crea (20) estados de cansancio y tensi\xF3n que pueden dar lugar a enfermedades de tipo nervioso y cardiovascular.\n\nDesde la antig\xFCedad, existe documentaci\xF3n sobre las molestias ocasionadas por los ruidos en las ciudades. Sin embargo, el problema de la contaminaci\xF3n ac\xFAstica (25) urbana surge realmente a partir de la Revoluci\xF3n Industrial, con el desarrollo de nuevos medios de transporte y el crecimiento de las ciudades. Las causas fundamentales son, entre otras, el aumento espectacular del n\xFAmero de autom\xF3viles y el hecho de que las ciudades (30) no hab\xEDan sido inicialmente planificadas para el tr\xE1fico vehicular.\n\nAdem\xE1s de estas fuentes de ruido, hay otras en nuestras ciudades que contribuyen a generar la contaminaci\xF3n ac\xFAstica urbana. Entre ellas, la actividad (35) industrial, la construcci\xF3n de obras p\xFAblicas y privadas, los servicios de limpieza y de recogido de basuras, las sirenas y alarmas, y las actividades l\xFAdicas y recreativas.",
          figura: "/simulacro/figuras/lectura-g3.webp",
          descripcionFigura: "Fuentes principales de los niveles de ruido urbano El gr\xE1fico de pastel muestra la distribuci\xF3n porcentual de las fuentes de ruido en una ciudad (totalizando $100\\%$): Veh\xEDculos tur\xEDsticos: $44\\%$ (sector gris claro, ocupa casi la mitad derecha del c\xEDrculo). Motocicletas: $14\\%$ (sector gris oscuro, ubicado en la parte inferior izquierda). Veh\xEDculos pesados: $12\\%$ (sector con rayas verticales, ubicado en la parte inferior central). Otras causas: $11\\%$ (sector con rayas horizontales, ubicado en la parte superior izquierda). Peatones: $6\\%$ (sector con lunares blancos sobre fondo negro, ubicado en el cuadrante superior izquierdo). Sirenas y bocinas: $5\\%$ (sector negro s\xF3lido, ubicado entre peatones y otras causas). Ventilaci\xF3n y aire acondicionado: $3\\%$ (sector gris medio, ubicado a la izquierda). Obras urbanas: $3\\%$ (sector gris claro, ubicado debajo de ventilaci\xF3n). Recogida de basuras: $2\\%$ (sector blanco, el m\xE1s delgado, ubicado entre obras urbanas y motocicletas).",
          notas: [],
          textos: [],
          preguntas: [
            "lectura-19",
            "lectura-20",
            "lectura-21",
            "lectura-22",
            "lectura-23",
            "lectura-24",
            "lectura-25"
          ]
        },
        {
          id: "lectura-g4",
          encabezado: "Los ejercicios del 26 al 32 se basan en el siguiente texto:",
          introduccion: "El texto trata sobre la vida.",
          cuerpo: "Cuando mi pensamiento va hacia ti, se perfuma;\n\ntu mirar es tan dulce, que se torna profundo.\n\nBajo tus pies desnudos a\xFAn hay blancor de espuma,\n\ny en tus labios compendias la alegr\xEDa del mundo.\n\n(5) El amor pasajero tiene el encanto breve,\n\ny ofrece un igual t\xE9rmino para el gozo y la pena.\n\nHace una hora que un nombre grab\xE9 sobre la nieve;\n\nhace un minuto dije mi amor sobre la arena.\n\nLas hojas amarillas caen en la alameda,\n\n(10) en donde vagan tantas parejas amorosas.\n\nY en la copa de oto\xF1o un vago vino queda\n\nen que han de deshojarse, primavera, tus rosas.",
          notas: [],
          textos: [],
          preguntas: [
            "lectura-26",
            "lectura-27",
            "lectura-28",
            "lectura-29",
            "lectura-30",
            "lectura-31",
            "lectura-32"
          ]
        },
        {
          id: "lectura-g5",
          encabezado: "Los ejercicios del 33 al 45 se basan en las siguientes lecturas y la relaci\xF3n entre ellas:",
          introduccion: "Estas lecturas tratan sobre las matem\xE1ticas y las artes.",
          notas: [
            "\xB9 *homotecias: Relaci\xF3n entre dos figuras, en la que sus puntos correspondientes se alinean en un punto fijo.*"
          ],
          textos: [
            {
              titulo: "Lectura A",
              cuerpo: "Durante siglos se ha debatido sobre el lugar que ocupan las matem\xE1ticas con respecto a las artes y las ciencias. Para los antiguos griegos, las artes y las matem\xE1ticas estaban estrechamente unidas. Siglos despu\xE9s, Galileo (5) Galilei afirmaba que el libro de la naturaleza est\xE1 escrito en s\xEDmbolos matem\xE1ticos. Y es que, en el Renacimiento, las matem\xE1ticas eran el principal fundamento del ideal de belleza plasmada en el arte. Un gran artista de este periodo, Giotto, logr\xF3 la perfecci\xF3n art\xEDstica a partir de (10) postulados matem\xE1ticos.\n\nHoy en d\xEDa, este debate sigue vivo. Hay matem\xE1ticos que sostienen que las matem\xE1ticas por su precisi\xF3n y exactitud solo pertenecen al \xE1mbito de las ciencias. Otros, sin embargo, las consideran mucho m\xE1s que una (15) ciencia, pues, aunque vinculadas al origen y desarrollo del pensamiento cient\xEDfico, est\xE1n presentes en todas las creaciones art\xEDsticas.\n\nAs\xED lo sostiene el matem\xE1tico y profesor honorario de la Universidad de Edimburgo Michael Atiyah, quien (20) explica que, en la dicotom\xEDa tradicional entre ciencias y artes, hay que situar las matem\xE1ticas entre ambas, ya que tienen en com\xFAn la necesidad humana de dar sentido al universo. Seg\xFAn \xE9l, es la arquitectura la disciplina que mejor puede compararse con las matem\xE1ticas, pues (25) en ella se manifiesta la belleza en todos sus niveles y funciones.\n\nPor otro lado, el tambi\xE9n matem\xE1tico Pablo Amster argumenta que las matem\xE1ticas tienen m\xE1s de arte que de ciencia, pues es el proceso creativo, es decir, (30) el arte, fundamental en la construcci\xF3n de distintos universos matem\xE1ticos. Afirma que la matem\xE1tica es una parte importante porque est\xE1 en la estructura del pensamiento humano y del lenguaje. Cita como ejemplo a Mozart quien manejaba inconscientemente conceptos (35) matem\xE1ticos muy abstractos. Al estudiar su obra se descubre la relaci\xF3n que guarda con las matem\xE1ticas, como el n\xFAmero Pi, las homotecias\xB9 y la combinatoria (un apartado del c\xE1lculo de probabilidades).\n\nEn definitiva, cuando se comprenden bien las (40) matem\xE1ticas, seg\xFAn Rusell, no solamente se puede acceder a la verdad, sino tambi\xE9n a la belleza suprema."
            },
            {
              titulo: "Lectura B",
              cuerpo: "Siempre ha resultado dif\xEDcil definir la belleza, pero, desde la \xE9poca de Plat\xF3n, la dotamos de una cualidad especial, casi externa a la de los individuos que la experimentan. (45) Sin embargo, ese placer que experimentamos al contemplar la belleza es puramente psicol\xF3gico.\n\nLa variedad de objetos, personas o situaciones que encontramos bellos es muy amplia. Incluso, en determinados contextos podemos considerar bellas (50) situaciones tristes o dolorosas; pues no siempre la belleza est\xE1 ligada a la felicidad o a la alegr\xEDa.\n\nQuiz\xE1s no pueda parecer bella una partida de ajedrez o una ecuaci\xF3n matem\xE1tica. Para los que estamos inmersos en el mundo de las matem\xE1ticas, encontramos (55) unas ecuaciones m\xE1s bellas que otras. Alg\xFAn f\xEDsico famoso se dej\xF3 llevar por consideraciones est\xE9ticas para lograr expresar una teor\xEDa con f\xF3rmulas matem\xE1ticas.\n\nSemir Zeki y sus colaboradores, de University College en Londres, se propusieron medir la percepci\xF3n (60) de la belleza mediante un sistema de resonancia magn\xE9tica nuclear funcional. Al parecer, la actividad cerebral de un matem\xE1tico mientras contempla f\xF3rmulas y ecuaciones es muy similar a la de cualquier persona ante la obra de un gran pintor o de quien escucha una (65) pieza musical.\n\nEstos investigadores sometieron a 16 matem\xE1ticos a una prueba para calificar la belleza de 60 ecuaciones matem\xE1ticas. Repitieron esta prueba dos semanas despu\xE9s con un sistema de resonancia magn\xE9tica (70) nuclear funcional para registrar la actividad cerebral. As\xED pudieron comprobar que cuanto m\xE1s bella les resultaba una ecuaci\xF3n matem\xE1tica a los participantes, m\xE1s activo estaba el campo A1 de la corteza orbitofrontal media, regi\xF3n cerebral asociada con las emociones. En estudios (75) previos, ya se hab\xEDa demostrado que el campo A1 est\xE1 relacionado con las respuestas emocionales a la belleza visual o auditiva."
            }
          ],
          preguntas: [
            "lectura-33",
            "lectura-34",
            "lectura-35",
            "lectura-36",
            "lectura-37",
            "lectura-38",
            "lectura-39",
            "lectura-40",
            "lectura-41",
            "lectura-42",
            "lectura-43",
            "lectura-44",
            "lectura-45"
          ]
        }
      ]
    },
    {
      id: "redaccion",
      numero: 2,
      titulo: "Redacci\xF3n",
      area: "reading",
      minutos: 30,
      ejercicios: 25,
      instrucciones: "**NOTA**\n\nLos textos para esta prueba se tomaron de material impreso que presenta planteamientos para el an\xE1lisis o evaluaci\xF3n. Las ideas contenidas en las lecturas son responsabilidad exclusiva de sus autores.\n\n**INSTRUCCIONES**\n\nSeleccione la MEJOR respuesta para cada uno de los ejercicios; luego llene el espacio de la letra correspondiente en la hoja de respuestas. Lea cuidadosamente.\n\n**Ejemplo:**\n\n(1) La l\xEDrica popular no se diferencia en esencia de la l\xEDrica culta. (2) Utiliza la m\xE9trica y las figuras literarias de la misma forma. (3) Lo \xFAnico que la diferencia es cierta tendencia a ser m\xE1s sencilla, (4) a no buscar formas muy complicadas de expresi\xF3n (5) y a utilizar un lenguaje m\xE1s llano. (6) En la m\xE9trica, la l\xEDrica popular tiende a la rima asonante y a esquemas m\xE9tricos menos r\xEDgidos, que dependen de la m\xFAsica que sirve de soporte a la letra. (7) Los versos, a menudo, no tienen la misma medida.\n\nLos enunciados 6 y 7 tratan de la m\xE9trica en la l\xEDrica popular. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?\n(A) ... y a esquemas m\xE9tricos menos r\xEDgidos,... (6)\n(B) que dependen de la m\xFAsica... (6)\n(C) que sirve de soporte a la letra. (6)\n(D) Los versos, a menudo, no tienen la misma medida. (7)\n\n*(En la hoja de respuestas del ejemplo est\xE1 marcada la letra D).*",
      grupos: [
        {
          id: "redaccion-g1",
          encabezado: "Utilice el siguiente texto (Segmento I) para contestar los ejercicios del 1 al 9.",
          cuerpo: "(1) En la zona hist\xF3rica de Guayama, Ciudad de los Brujos, se encuentra el Teatro Guayama conocido antes como Teatro Calimano, una de las edificaciones m\xE1s destacadas de este pueblo costero del sur de Puerto Rico. (2) Es una antigua estructura que sobresale entre las abundantes construcciones de influencia criolla y francesa por su estilo Art Deco que rompe con el patr\xF3n arquitect\xF3nico tradicional del centro urbano. (3) Est\xE1 situado frente a la plaza p\xFAblica en la calle Derke, una de las calles del casco urbano del pueblo. (4) En sus paredes, parece haberse detenido el tiempo. (5) Fue construido en el 1938, (6) remodelado en el a\xF1o 1993 (7) y a\xFAn conserva su fachada original.\n\n(8) La estructura externa del teatro es digna de admirarse. (9) La edificaci\xF3n posee dos niveles de gran elegancia. (10) Lo primero que sorprende al que llega, visitante isle\xF1o o extranjero, es la solidez de sus formas; (11) pero, sobre todo, destaca el dise\xF1o utilizado en su decoraci\xF3n. (12) L\xEDneas horizontales y verticales en la fachada hacen gala de un armonioso contraste que recrea la vista e invita a examinar el resto de la estructura con detalle. (13) Se puede disfrutar de su amplia entrada, de sus estilizadas ventanas geom\xE9tricamente colocadas y de la amplitud del ventanal grande. (14) Asimismo, su boleter\xEDa llama la atenci\xF3n porque conserva su atractiva construcci\xF3n en madera, material utilizado para decorar en el estilo Art Deco. (15) Es como una invitaci\xF3n a disfrutar de los secretos que guarda el interior del Teatro.",
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-1",
            "redaccion-2",
            "redaccion-3",
            "redaccion-4",
            "redaccion-5",
            "redaccion-6",
            "redaccion-7",
            "redaccion-8",
            "redaccion-9"
          ]
        },
        {
          id: "redaccion-g2",
          encabezado: "Utilice el siguiente texto (Segmento II) para contestar los ejercicios del 10 al 14.",
          cuerpo: '(1) Espero mi turno para comprar un humeante capuchino con canela, (2) me distraigo escuchando los pedidos de los clientes que me anteceden en la fila. (3) Algunos nombres suenan raros para el visitante extranjero que tal vez solo conoce el capuchino, el expreso, el con leche, el cortadito. (4) Los expertos catadores de las mezclas de caf\xE9 suelen saborear "el frapuchino", "el para\xEDso tropical" o "la rumba antillana", batidos de caf\xE9 fr\xEDo que se pueden ordenar de diferentes sabores (5) y son adecuados para enga\xF1ar al calor en las c\xE1lidas noches veraniegas. (6) Los intr\xE9pidos aventureros solicitan "el \xE9xtasis", una mezcla de harinas arom\xE1ticas; "el para\xEDso", una combinaci\xF3n de caf\xE9s extranjeros con caf\xE9s puertorrique\xF1os; o "el criollo", tres variedades de caf\xE9s puertorrique\xF1os mezclados en cantidades iguales. (7) En el quiosco de don Flori\xE1n sirven una gran variedad de mezclas de caf\xE9. (8) Preparan cualquier combinaci\xF3n que el cliente exija. (9) Adem\xE1s, atienden los pedidos especiales. (10) Algunas personas bautizan su caf\xE9 con un chorrito de vainilla, de licor o de alg\xFAn otro de los m\xFAltiples consentidores del paladar. (11) No puede faltar el palito de canela, m\xE1gico sorbeto ideado por don Flori\xE1n para menear la bebida y a\xF1adirle sabor.',
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-10",
            "redaccion-11",
            "redaccion-12",
            "redaccion-13",
            "redaccion-14"
          ]
        },
        {
          id: "redaccion-g3",
          encabezado: "Utilice el siguiente texto (Segmento III) para contestar los ejercicios del 15 al 20.",
          cuerpo: "(1) Los virus han desarrollado a lo largo de su evoluci\xF3n m\xFAltiples estrategias para penetrar en el cuerpo humano. (2) Nuestro cuerpo, por su parte, no asiste desvalido a esa invasi\xF3n. (3) En realidad, en comparaci\xF3n con la cantidad de agentes pat\xF3genos que nos circundan constantemente, enfermamos muy pocas veces. (4) Para nuestra defensa poseemos posibilidades de defensa generales y espec\xEDficas. (5) La nariz y el tracto bronquial tienen unas barreras infranqueables para muchos virus. (6) En nuestra nariz, los peque\xF1os cilios nasales interceptan los virus y las bacterias que se encuentran en el aire. (7) Los agentes que logran introducirse son transportados hacia el exterior por la mucosidad de los \xF3rganos respiratorios. (8) En un ataque masivo de agentes pat\xF3genos se incrementa la producci\xF3n de mucosidad: (9) el enfermo padece entonces tos y rinitis. (10) Los \xE1cidos g\xE1stricos, la piel y una capa de c\xE9lulas especiales que recubren el intestino combaten tambi\xE9n a los intrusos. (11) Si esta primera l\xEDnea defensiva fracasa, el sistema inmunol\xF3gico entra en acci\xF3n. (12) Se trata de una complicada malla, cuyo funcionamiento no se ha conocido con detalle hasta hace muy pocos a\xF1os. (13) La defensa inmunol\xF3gica destruye los virus intrusos (14) e incluso puede inmunizarnos contra un nuevo ataque de un virus del mismo tipo. (15) Los leucocitos cumplen una funci\xF3n determinante en la respuesta inmunol\xF3gica. (16) Circulan en la sangre (17) y se mantienen en contacto para coordinar m\xFAltiples efectos rec\xEDprocos. (18) Los fagocitos, un tipo de leucocitos como su nombre indica, devoran literalmente a los virus intrusos. (19) Los fagocitos no solo patrullan en la sangre, sino que tambi\xE9n localizan a los enemigos en el sistema linf\xE1tico. (20) Estas c\xE9lulas devoradoras constituyen una respuesta inmunol\xF3gica r\xE1pida y no espec\xEDfica. (21) Reaccionan a las pocas horas de la infecci\xF3n (22) y lo hacen antes de que la respuesta espec\xEDfica entre en acci\xF3n.",
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-15",
            "redaccion-16",
            "redaccion-17",
            "redaccion-18",
            "redaccion-19",
            "redaccion-20"
          ]
        },
        {
          id: "redaccion-g4",
          encabezado: "Utilice el siguiente texto (Segmento IV) para contestar los ejercicios del 21 al 25.",
          cuerpo: "(1) Cultura era ante todo hasta la segunda mitad del siglo XIX lo que no era naturaleza. (2) Hab\xEDa un dualismo entre naturaleza y cultura. (3) De un lado estaba el cuerpo, el animal humano, que deglute alimentos, respira; (4) de otro lado, los procesos mentales, la capacidad simb\xF3lica. (5) Pero cultura y naturaleza son conceptos que tienen que pensarse conjuntamente y no aislados como ha sido habitual durante la modernidad. (6) Son inconcebibles la una sin la otra. (7) Naturaleza y cultura no son ontol\xF3gicamente \xE1mbitos opuestos sino un todo, nuestra herencia. (8) Resulta insostenible, lo mismo que en todo determinismo o esencialismo cultural y biol\xF3gico, que no se integre la historia natural en la social, los actos naturales en conductas culturales. (9) Igual que el concepto de cultura, la noci\xF3n de naturaleza es ajena a su concepci\xF3n esencialista, homog\xE9nea, unitaria, sustantiva y delimitada, conjugables con las ideas ilustradas de progreso, civilizaci\xF3n y universal cultural, y con la idiosincrasia, tradici\xF3n y dimensi\xF3n colectiva que supuestamente marcan de forma sistem\xE1tica las \xE1reas culturales y las fronteras geogr\xE1ficas. (10) La naturaleza nos aporta unos recursos que los individuos y grupos compartimos y que adquirimos como herencia del pasado, transform\xE1ndolos durante nuestra vida, (11) volvi\xE9ndolos a transmitir a generaciones futuras con los cambios introducidos. (12) Estos recursos no son ajenos a las diversidades, los cambios, las transformaciones, los contactos, las coexistencias, las hibridaciones y los procesos identitarios que experimentan los sujetos sociales. (13) El ser humano no puede ser definido s\xF3lo por sus aptitudes innatas, ni \xFAnicamente por sus formas de conducta efectivas, conforme plantean en gran medida las ciencias sociales contempor\xE1neas, (14) sino que debe verse como el puente que integra ambos dominios. (15) El ser humano expresa el modo en que la naturaleza se transforma en cultura, (16) y se define por la forma en que sus potencialidades gen\xE9ricas se encarnan en su conducta, emociones y maneras de pensar.",
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-21",
            "redaccion-22",
            "redaccion-23",
            "redaccion-24",
            "redaccion-25"
          ]
        }
      ]
    },
    {
      id: "matematicas",
      numero: 3,
      titulo: "Matem\xE1ticas",
      area: "math",
      minutos: 60,
      ejercicios: 55,
      instrucciones: "**INSTRUCCIONES**\n\nResuelva cada problema de esta secci\xF3n. Use cualquier espacio disponible de la p\xE1gina para hacer c\xE1lculos y anotaciones. Indique luego la \xFAnica respuesta correcta en el espacio correspondiente de la hoja de respuestas. La siguiente informaci\xF3n es para su conveniencia al resolver algunos de los problemas.",
      referencia: "* **C\xEDrculo:** En un c\xEDrculo de radio $r$, el \xE1rea es igual a $\\pi r^2$. La circunferencia es igual a $2\\pi r$. El n\xFAmero de grados en la curva total de la circunferencia es igual a $360$.\n* **Tri\xE1ngulo:** La suma de las medidas en grados de los \xE1ngulos de un tri\xE1ngulo es $180$.\n\n**Definici\xF3n de s\xEDmbolos:**\n* $\\le$ es menor que o igual a\n* $\\ge$ es mayor que o igual a\n* $m\\angle$ medida del \xE1ngulo\n* $\\parallel$ es paralelo a\n* $\\perp$ es perpendicular a\n* $<$ es menor que\n* $>$ es mayor que\n* $\\ne$ no es igual\n* $15^\\circ$ significa $15$ grados\n\n**Propiedades del tri\xE1ngulo rect\xE1ngulo con altura sobre la hipotenusa:**\n*(Figura de referencia: Tri\xE1ngulo* $ABC$ *con v\xE9rtice superior* $C$*, base horizontal* $AB$*, y altura* $CD$ *perpendicular a* $AB$ *en el punto* $D$*).*\nSi el $\\angle CDA$ es un \xE1ngulo recto, entonces:\n1. $(AC)^2 = (AD)^2 + (DC)^2$\n2. el \xE1rea del $\\triangle ABC = \\frac{AB \\times CD}{2}$\n\n**NOTAS**\n1. Las figuras que acompa\xF1an a los ejercicios de esta prueba proveen informaci\xF3n \xFAtil para resolverlos. Est\xE1n dibujadas tan exactamente como ha sido posible, EXCEPTO cuando se dice en un problema espec\xEDfico que la figura no ha sido dibujada a escala. Todas las figuras son planas a menos que se indique lo contrario.\n2. Todos los n\xFAmeros que se usan son n\xFAmeros reales.\n3. El dominio de cualquier funci\xF3n $f$, que aparezca en esta prueba, es el conjunto de todos los n\xFAmeros reales $x$ para los cuales $f(x)$ es un n\xFAmero real.\n\n**F\xF3rmulas geom\xE9tricas ilustradas en el encabezado:**\n1. **C\xEDrculo** (de radio $r$):\n   $$A = \\pi r^2$$\n   $$C = 2\\pi r$$\n2. **Rect\xE1ngulo** (de largo $l$ y ancho $a$):\n   $$A = la$$\n3. **Tri\xE1ngulo** (de base $b$ y altura $h$):\n   $$A = \\frac{1}{2}bh$$\n4. **Prisma rectangular** (de largo $l$, ancho $a$ y altura $h$):\n   $$V = lah$$\n5. **Cilindro circular recto** (de radio $r$ y altura $h$):\n   $$V = \\pi r^2h$$\n6. **Teorema de Pit\xE1goras** (tri\xE1ngulo rect\xE1ngulo de catetos $a$, $b$ e hipotenusa $c$):\n   $$c^2 = a^2 + b^2$$\n7. **Tri\xE1ngulos rect\xE1ngulos especiales:**\n   * **Tri\xE1ngulo $30^\\circ - 60^\\circ - 90^\\circ$:** El lado opuesto a $30^\\circ$ mide $x$, el lado opuesto a $60^\\circ$ mide $\\sqrt{3}x$, y la hipotenusa (opuesta a $90^\\circ$) mide $2x$.\n   * **Tri\xE1ngulo $45^\\circ - 45^\\circ - 90^\\circ$:** Los dos catetos (opuestos a los \xE1ngulos de $45^\\circ$) miden $s$, y la hipotenusa mide $\\sqrt{2}s$.",
      figuraReferencia: "/simulacro/figuras/referencia-formulas.webp",
      grupos: [
        {
          id: "matematicas-g1",
          encabezado: "Ejercicios de selecci\xF3n m\xFAltiple (1 al 45)",
          notas: [],
          textos: [],
          preguntas: [
            "matematicas-1",
            "matematicas-2",
            "matematicas-3",
            "matematicas-4",
            "matematicas-5",
            "matematicas-6",
            "matematicas-7",
            "matematicas-8",
            "matematicas-9",
            "matematicas-10",
            "matematicas-11",
            "matematicas-12",
            "matematicas-13",
            "matematicas-14",
            "matematicas-15"
          ]
        },
        {
          id: "matematicas-g2",
          encabezado: "Utilice la siguiente gr\xE1fica para contestar los ejercicios 16 y 17.",
          figura: "/simulacro/figuras/matematicas-g2.webp",
          descripcionFigura: 'Gr\xE1fica de barras titulada "Cantidad de personas que visit\xF3 un club deportivo durante un a\xF1o". Eje vertical (Cantidad de personas): escala de $0$ a $6$ de uno en uno. Eje horizontal (Cantidad de visitas realizadas): categor\xEDas $1, 2, 3, 4, 5, 6$. Altura de cada barra: $1$ visita: $3$ personas $2$ visitas: $5$ personas $3$ visitas: $0$ personas (sin barra) $4$ visitas: $3$ personas $5$ visitas: $1$ persona $6$ visitas: $2$ personas *(Total de personas encuestadas =* $3 + 5 + 0 + 3 + 1 + 2 = 14$*).*',
          notas: [],
          textos: [],
          preguntas: [
            "matematicas-16",
            "matematicas-17"
          ]
        },
        {
          id: "matematicas-g3",
          notas: [],
          textos: [],
          preguntas: [
            "matematicas-18",
            "matematicas-19",
            "matematicas-20",
            "matematicas-21",
            "matematicas-22",
            "matematicas-23",
            "matematicas-24",
            "matematicas-25",
            "matematicas-26",
            "matematicas-27",
            "matematicas-28",
            "matematicas-29",
            "matematicas-30",
            "matematicas-31",
            "matematicas-32",
            "matematicas-33",
            "matematicas-34",
            "matematicas-35",
            "matematicas-36",
            "matematicas-37",
            "matematicas-38",
            "matematicas-39",
            "matematicas-40",
            "matematicas-41",
            "matematicas-42",
            "matematicas-43",
            "matematicas-44",
            "matematicas-45"
          ]
        },
        {
          id: "matematicas-g4",
          encabezado: "Ejercicios de suplir la respuesta (46 al 55)",
          instrucciones: "**NOTA**\n\nRecuerde que puede utilizar cualquier espacio del folleto para hacer c\xF3mputos o anotaciones.\n\n**INSTRUCCIONES**\n\nEn esta parte los ejercicios tienen un formato diferente. No se tienen opciones para escoger. Es necesario que usted resuelva el ejercicio y escriba su respuesta en los encasillados que se proveen en la hoja de respuestas. Luego, debe oscurecer en la columna correspondiente los c\xEDrculos con los n\xFAmeros y s\xEDmbolos que escribi\xF3 arriba. Escriba sus respuestas y oscurezca los espacios correspondientes a los n\xFAmeros y s\xEDmbolos en el encasillado que le pertenece a cada ejercicio.\n\nVea los siguientes ejemplos e ilustraciones. Es importante que siga las reglas.\n\n**Ejemplos de llenado en los encasillados de 4 columnas:**\n* **Respuesta: 2** $\\rightarrow$ Se escribe `2` en la \xFAltima columna de la derecha (o en cualquiera de las columnas) y se oscurece el c\xEDrculo `2` debajo.\n* **Respuesta: 23** $\\rightarrow$ Se escribe `2` y `3` en las dos \xFAltimas columnas y se oscurecen los c\xEDrculos correspondientes.\n* **Respuesta: 201** $\\rightarrow$ Se escribe `2`, `0`, `1` en tres columnas consecutivas y se oscurecen sus c\xEDrculos.\n* **Respuesta: 7/12** $\\rightarrow$ Se escribe `7`, `/`, `1`, `2` ocupando las cuatro columnas (el s\xEDmbolo `/` solo est\xE1 disponible en las columnas 2 y 3).\n* **Respuesta: 2.5** $\\rightarrow$ Se escribe `2`, `.`, `5` ocupando tres columnas (el punto decimal `.` est\xE1 disponible en las cuatro columnas).\n\nCuando registre las respuestas es necesario que siga las reglas y los ejemplos que se ilustran aqu\xED.\n* Las respuestas que son n\xFAmeros mixtos como $2\\frac{1}{2}$ deben registrarse como una expresi\xF3n decimal ($2.5$) o como una fracci\xF3n impropia ($\\frac{5}{2}$); de lo contrario la interpretaci\xF3n podr\xEDa resultar ambigua.\n* Si se oscurece m\xE1s de un c\xEDrculo en la misma columna se invalida la respuesta.\n* Solo se recibir\xE1 cr\xE9dito por las respuestas registradas correctamente en los c\xEDrculos de la hoja de respuestas. No se recibir\xE1 cr\xE9dito alguno por lo que se escriba en cualquier otra parte de la hoja de respuestas o del folleto de examen.\n* Debe registrarse una sola respuesta aunque haya otras (m\xE1s de una) respuestas correctas.\n* Registre las respuestas con precisi\xF3n decimal, si opta por usar esa notaci\xF3n. Por ejemplo, si la respuesta es $\\frac{2}{3}$, ser\xEDan aceptables las expresiones $.666$ y $.667$, pero $.66$ no ser\xEDa aceptable ni tampoco $.67$.\n\n**OBSERVACIONES**\n1. En el primer ejemplo, la respuesta $2$ se puede escribir tambi\xE9n en la primera columna o en la segunda o en la tercera. Todas estas formas de proveer la respuesta son correctas. De igual forma, en el segundo ejemplo, el $23$ se puede escribir utilizando las columnas 1 y 2 o 2 y 3.\n2. Los ejercicios no producen respuestas que consistan de n\xFAmeros con signos negativos, expresiones literales o radicales.\n3. Se excluyen tambi\xE9n los problemas que requieran m\xE1s de cuatro espacios para suplir la respuesta. Por ejemplo, $123.5$ y $12/19$ porque necesitan cinco espacios, ya que tienen cuatro d\xEDgitos, m\xE1s el punto decimal o el s\xEDmbolo de fracci\xF3n.",
          notas: [],
          textos: [],
          preguntas: [
            "matematicas-46",
            "matematicas-47",
            "matematicas-48",
            "matematicas-49",
            "matematicas-50",
            "matematicas-51",
            "matematicas-52",
            "matematicas-53",
            "matematicas-54",
            "matematicas-55"
          ]
        }
      ]
    }
  ],
  preguntas: {
    "lectura-1": {
      id: "lectura-1",
      parte: "lectura",
      numero: 1,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: 'En la lectura, la palabra "hurg\xF3" (l\xEDnea 2) se puede sustituir por',
      opciones: [
        {
          id: "A",
          texto: "persigui\xF3."
        },
        {
          id: "B",
          texto: "busc\xF3."
        },
        {
          id: "C",
          texto: "toc\xF3."
        },
        {
          id: "D",
          texto: "escondi\xF3."
        }
      ],
      clave: "B"
    },
    "lectura-2": {
      id: "lectura-2",
      parte: "lectura",
      numero: 2,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: 'Seg\xFAn la lectura, la palabra "raro" (l\xEDnea 36) se refiere a',
      opciones: [
        {
          id: "A",
          texto: "especial."
        },
        {
          id: "B",
          texto: "dif\xEDcil."
        },
        {
          id: "C",
          texto: "extra\xF1o."
        },
        {
          id: "D",
          texto: "escaso."
        }
      ],
      clave: "C"
    },
    "lectura-3": {
      id: "lectura-3",
      parte: "lectura",
      numero: 3,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: 'Seg\xFAn la lectura, la palabra "bamboleaban" (l\xEDnea 54) se refiere a',
      opciones: [
        {
          id: "A",
          texto: "trasladarse."
        },
        {
          id: "B",
          texto: "moverse."
        },
        {
          id: "C",
          texto: "detenerse."
        },
        {
          id: "D",
          texto: "inclinarse."
        }
      ],
      clave: "B"
    },
    "lectura-4": {
      id: "lectura-4",
      parte: "lectura",
      numero: 4,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las siguientes opciones resume MEJOR la lectura?",
      opciones: [
        {
          id: "A",
          texto: "El ni\xF1o que cazaba mariposas"
        },
        {
          id: "B",
          texto: "El comportamiento de un ni\xF1o diferente"
        },
        {
          id: "C",
          texto: "Las fantas\xEDas de Guillermo"
        },
        {
          id: "D",
          texto: "La aburrida espera en una oficina m\xE9dica"
        }
      ],
      clave: "B"
    },
    "lectura-5": {
      id: "lectura-5",
      parte: "lectura",
      numero: 5,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, se puede INFERIR que la m\xE1quina que usaba Guillermo era un",
      opciones: [
        {
          id: "A",
          texto: "juguete de la oficina con el que se entreten\xEDa mientras esperaba."
        },
        {
          id: "B",
          texto: "instrumento electr\xF3nico que utilizaba el padre para su trabajo."
        },
        {
          id: "C",
          texto: "procesador de palabras con el que jugaba todos los d\xEDas."
        },
        {
          id: "D",
          texto: "aparato que le permit\xEDa comunicarse porque no pod\xEDa hablar."
        }
      ],
      clave: "D"
    },
    "lectura-6": {
      id: "lectura-6",
      parte: "lectura",
      numero: 6,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: "De la lectura se puede INFERIR que Guillermo era un ni\xF1o que",
      opciones: [
        {
          id: "A",
          texto: "se mov\xEDa continuamente en su mundo imaginario."
        },
        {
          id: "B",
          texto: "ten\xEDa dificultad para comunicarse con sus hermanos."
        },
        {
          id: "C",
          texto: "todos los d\xEDas jugaba con un amigo inventado."
        },
        {
          id: "D",
          texto: "sufr\xEDa alucinaciones debido a los medicamentos."
        }
      ],
      clave: "A"
    },
    "lectura-7": {
      id: "lectura-7",
      parte: "lectura",
      numero: 7,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: 'L\xEDneas 4-5 ("Hab\xEDa bebido... los ojos")'
        },
        {
          id: "B",
          texto: 'L\xEDnea 8 ("Iiiiii... su \xFAnica oraci\xF3n")'
        },
        {
          id: "C",
          texto: 'L\xEDneas 19-23 ("Guillermo... volando")'
        },
        {
          id: "D",
          texto: 'L\xEDneas 26-28 ("su padre... historial")'
        }
      ],
      clave: "C"
    },
    "lectura-8": {
      id: "lectura-8",
      parte: "lectura",
      numero: 8,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: 'En la lectura, la expresi\xF3n "se le escapaban rayitos de sol por los ojos" (l\xEDnea 5) es un ejemplo de',
      opciones: [
        {
          id: "A",
          texto: "hip\xE9rbole."
        },
        {
          id: "B",
          texto: "personificaci\xF3n."
        },
        {
          id: "C",
          texto: "met\xE1fora."
        },
        {
          id: "D",
          texto: "onomatopeya."
        }
      ],
      clave: "D"
    },
    "lectura-9": {
      id: "lectura-9",
      parte: "lectura",
      numero: 9,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: 'En la lectura, la expresi\xF3n "nacido para despertar mariposas" (l\xEDnea 30) se refiere a que Guillermo',
      opciones: [
        {
          id: "A",
          texto: "tiene una sensibilidad especial con los animales."
        },
        {
          id: "B",
          texto: "posee una delicadeza y fragilidad especiales."
        },
        {
          id: "C",
          texto: "pasa inadvertido por su car\xE1cter t\xEDmido."
        },
        {
          id: "D",
          texto: "es un ni\xF1o con atributos diferentes a los dem\xE1s."
        }
      ],
      clave: "C"
    },
    "lectura-10": {
      id: "lectura-10",
      parte: "lectura",
      numero: 10,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, Guillermo repite el sonido porque",
      opciones: [
        {
          id: "A",
          texto: "quiere marcharse de la oficina."
        },
        {
          id: "B",
          texto: "le teme a la mujer que lo observa."
        },
        {
          id: "C",
          texto: "est\xE1 enojado con su padre."
        },
        {
          id: "D",
          texto: "pretende asustar a los otros ni\xF1os."
        }
      ],
      clave: "A"
    },
    "lectura-11": {
      id: "lectura-11",
      parte: "lectura",
      numero: 11,
      grupo: "lectura-g1",
      tipo: "opcion",
      enunciado: "La mujer que observa al ni\xF1o siente tanta ternura por \xE9l que quiere",
      opciones: [
        {
          id: "A",
          texto: "conocerlo."
        },
        {
          id: "B",
          texto: "abrazarlo."
        },
        {
          id: "C",
          texto: "besarlo."
        },
        {
          id: "D",
          texto: "protegerlo."
        }
      ],
      clave: "B"
    },
    "lectura-12": {
      id: "lectura-12",
      parte: "lectura",
      numero: 12,
      grupo: "lectura-g2",
      tipo: "opcion",
      enunciado: 'La expresi\xF3n "fauna malacol\xF3gica" (l\xEDnea 3) se refiere a',
      opciones: [
        {
          id: "A",
          texto: "los animales que habitan en el bosque."
        },
        {
          id: "B",
          texto: "los moluscos tanto de tierra como de agua."
        },
        {
          id: "C",
          texto: "los moluscos terrestres afectados por el fuego."
        },
        {
          id: "D",
          texto: "las especies adaptadas a ambientes secos."
        }
      ],
      clave: "B"
    },
    "lectura-13": {
      id: "lectura-13",
      parte: "lectura",
      numero: 13,
      grupo: "lectura-g2",
      tipo: "opcion",
      enunciado: 'La palabra "periferia" (l\xEDnea 6) significa',
      opciones: [
        {
          id: "A",
          texto: "l\xEDmite natural."
        },
        {
          id: "B",
          texto: "zona m\xE1s externa."
        },
        {
          id: "C",
          texto: "\xE1rea apartada."
        },
        {
          id: "D",
          texto: "parte m\xE1s vulnerable."
        }
      ],
      clave: "B"
    },
    "lectura-14": {
      id: "lectura-14",
      parte: "lectura",
      numero: 14,
      grupo: "lectura-g2",
      tipo: "opcion",
      enunciado: 'La expresi\xF3n "estaciones de control" (l\xEDnea 20) se refiere a',
      opciones: [
        {
          id: "A",
          texto: "lugares donde los cient\xEDficos estudiaron la recuperaci\xF3n forestal."
        },
        {
          id: "B",
          texto: "\xE1reas del bosque donde las autoridades lograron controlar el incendio."
        },
        {
          id: "C",
          texto: "puestos de observaci\xF3n del comportamiento de los moluscos terrestres."
        },
        {
          id: "D",
          texto: "zonas boscosas donde se encuentran la flora y la fauna en su h\xE1bitat."
        }
      ],
      clave: "C"
    },
    "lectura-15": {
      id: "lectura-15",
      parte: "lectura",
      numero: 15,
      grupo: "lectura-g2",
      tipo: "opcion",
      enunciado: 'En la lectura, la palabra "riqueza" (l\xEDnea 27) significa',
      opciones: [
        {
          id: "A",
          texto: "abundancia."
        },
        {
          id: "B",
          texto: "diversidad."
        },
        {
          id: "C",
          texto: "cantidad."
        },
        {
          id: "D",
          texto: "opulencia."
        }
      ],
      clave: "B"
    },
    "lectura-16": {
      id: "lectura-16",
      parte: "lectura",
      numero: 16,
      grupo: "lectura-g2",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, \xBFqu\xE9 les sucede a los moluscos en las zonas quemadas despu\xE9s de un incendio forestal?",
      opciones: [
        {
          id: "A",
          texto: "Desaparecen porque cambia la composici\xF3n del h\xE1bitat."
        },
        {
          id: "B",
          texto: "Modifican su composici\xF3n y recolonizan las zonas quemadas."
        },
        {
          id: "C",
          texto: "Al alterarse el h\xE1bitat, solo sobreviven los de ambiente seco."
        },
        {
          id: "D",
          texto: "Se reproducen contribuyendo as\xED a la recuperaci\xF3n forestal."
        }
      ],
      clave: "C"
    },
    "lectura-17": {
      id: "lectura-17",
      parte: "lectura",
      numero: 17,
      grupo: "lectura-g2",
      tipo: "opcion",
      enunciado: "De la lectura se INFIERE que cuanto",
      opciones: [
        {
          id: "A",
          texto: "mayor sea el da\xF1o causado por un incendio forestal, menos moluscos terrestres habr\xE1 en el bosque."
        },
        {
          id: "B",
          texto: "menos moluscos terrestres haya en el bosque, mayor ser\xE1 el incremento de especies de animales propias de ambientes secos."
        },
        {
          id: "C",
          texto: "m\xE1s diversidad de moluscos terrestres haya en el bosque, m\xE1s saludable ser\xE1 la vida de los animales que viven en \xE9l."
        },
        {
          id: "D",
          texto: "m\xE1s cantidad de moluscos terrestres haya en el bosque, m\xE1s alimento habr\xE1 para los animales que viven en \xE9l."
        }
      ],
      clave: "B"
    },
    "lectura-18": {
      id: "lectura-18",
      parte: "lectura",
      numero: 18,
      grupo: "lectura-g2",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: 'L\xEDneas 10-14 ("El fuego forestal... comunidad animal")'
        },
        {
          id: "B",
          texto: 'L\xEDneas 15-19 ("Seg\xFAn el equipo... vegetal")'
        },
        {
          id: "C",
          texto: 'L\xEDneas 23-26 ("En las zonas quemadas... m\xE1s secos")'
        },
        {
          id: "D",
          texto: 'L\xEDneas 26-28 ("Los bi\xF3logos... de moluscos")'
        }
      ],
      clave: "C"
    },
    "lectura-19": {
      id: "lectura-19",
      parte: "lectura",
      numero: 19,
      grupo: "lectura-g3",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, la contaminaci\xF3n ac\xFAstica es un problema que",
      opciones: [
        {
          id: "A",
          texto: "afecta principalmente a los habitantes de las grandes ciudades."
        },
        {
          id: "B",
          texto: "se debe a la densidad poblacional de las grandes ciudades."
        },
        {
          id: "C",
          texto: "afecta por igual a las personas de todas las edades."
        },
        {
          id: "D",
          texto: "se agrava por el crecimiento desmedido de las ciudades."
        }
      ],
      clave: "D"
    },
    "lectura-20": {
      id: "lectura-20",
      parte: "lectura",
      numero: 20,
      grupo: "lectura-g3",
      tipo: "opcion",
      enunciado: 'En la lectura, la palabra "nocivos" (l\xEDnea 12) significa',
      opciones: [
        {
          id: "A",
          texto: "desconocidos."
        },
        {
          id: "B",
          texto: "da\xF1inos."
        },
        {
          id: "C",
          texto: "peligrosos."
        },
        {
          id: "D",
          texto: "potenciales."
        }
      ],
      clave: "A"
    },
    "lectura-21": {
      id: "lectura-21",
      parte: "lectura",
      numero: 21,
      grupo: "lectura-g3",
      tipo: "opcion",
      enunciado: 'En la lectura, la frase "actividades l\xFAdicas" (l\xEDnea 37) se refiere a',
      opciones: [
        {
          id: "A",
          texto: "ceremonias religiosas."
        },
        {
          id: "B",
          texto: "juegos y espect\xE1culos."
        },
        {
          id: "C",
          texto: "actos oficiales o acad\xE9micos."
        },
        {
          id: "D",
          texto: "competencias deportivas."
        }
      ],
      clave: "B"
    },
    "lectura-22": {
      id: "lectura-22",
      parte: "lectura",
      numero: 22,
      grupo: "lectura-g3",
      tipo: "opcion",
      enunciado: "Seleccione la opci\xF3n que resume MEJOR el prop\xF3sito de la lectura.",
      opciones: [
        {
          id: "A",
          texto: "Definir el concepto de contaminaci\xF3n ac\xFAstica"
        },
        {
          id: "B",
          texto: "Identificar algunos efectos nocivos"
        },
        {
          id: "C",
          texto: "Describir la situaci\xF3n actual en varias ciudades"
        },
        {
          id: "D",
          texto: "Buscar soluciones viables al problema"
        }
      ],
      clave: "A"
    },
    "lectura-23": {
      id: "lectura-23",
      parte: "lectura",
      numero: 23,
      grupo: "lectura-g3",
      tipo: "opcion",
      enunciado: "Del diagrama que acompa\xF1a la lectura se desprende que",
      opciones: [
        {
          id: "A",
          texto: "las actividades industriales causan una d\xE9cima parte de la contaminaci\xF3n ac\xFAstica."
        },
        {
          id: "B",
          texto: "se desconocen las causas del $40\\%$ de la contaminaci\xF3n ac\xFAstica."
        },
        {
          id: "C",
          texto: "el porcentaje mayor de la contaminaci\xF3n ac\xFAstica se debe a los veh\xEDculos de motor."
        },
        {
          id: "D",
          texto: "la actividad humana provoca el $6\\%$ de la contaminaci\xF3n ac\xFAstica."
        }
      ],
      clave: "C"
    },
    "lectura-24": {
      id: "lectura-24",
      parte: "lectura",
      numero: 24,
      grupo: "lectura-g3",
      tipo: "opcion",
      enunciado: "Seg\xFAn el diagrama, \xBFqu\xE9 porcentaje de contaminaci\xF3n ac\xFAstica se debe, directa o indirectamente, a los veh\xEDculos de motor?",
      opciones: [
        {
          id: "A",
          texto: "$44\\%$"
        },
        {
          id: "B",
          texto: "$56\\%$"
        },
        {
          id: "C",
          texto: "$70\\%$"
        },
        {
          id: "D",
          texto: "$75\\%$"
        }
      ],
      clave: "D"
    },
    "lectura-25": {
      id: "lectura-25",
      parte: "lectura",
      numero: 25,
      grupo: "lectura-g3",
      tipo: "opcion",
      enunciado: "En la lectura predominan los discursos",
      opciones: [
        {
          id: "A",
          texto: "expositivo y argumentativo."
        },
        {
          id: "B",
          texto: "descriptivo y narrativo."
        },
        {
          id: "C",
          texto: "argumentativo y descriptivo."
        },
        {
          id: "D",
          texto: "narrativo y expositivo."
        }
      ],
      clave: "A"
    },
    "lectura-26": {
      id: "lectura-26",
      parte: "lectura",
      numero: 26,
      grupo: "lectura-g4",
      tipo: "opcion",
      enunciado: 'En el texto, la expresi\xF3n "Cuando mi pensamiento va hacia ti, se perfuma;" (verso 1) es un ejemplo de',
      opciones: [
        {
          id: "A",
          texto: "s\xEDmil."
        },
        {
          id: "B",
          texto: "hip\xE9rbole."
        },
        {
          id: "C",
          texto: "personificaci\xF3n."
        },
        {
          id: "D",
          texto: "met\xE1fora."
        }
      ],
      clave: "C"
    },
    "lectura-27": {
      id: "lectura-27",
      parte: "lectura",
      numero: 27,
      grupo: "lectura-g4",
      tipo: "opcion",
      enunciado: 'En el texto, la expresi\xF3n "se torna" (verso 2) significa',
      opciones: [
        {
          id: "A",
          texto: "se siente."
        },
        {
          id: "B",
          texto: "se da la vuelta."
        },
        {
          id: "C",
          texto: "se gira."
        },
        {
          id: "D",
          texto: "se vuelve."
        }
      ],
      clave: "D"
    },
    "lectura-28": {
      id: "lectura-28",
      parte: "lectura",
      numero: 28,
      grupo: "lectura-g4",
      tipo: "opcion",
      enunciado: 'Seg\xFAn el texto, la expresi\xF3n "tu mirar es tan dulce, que se torna profundo" (verso 2) se conoce como',
      opciones: [
        {
          id: "A",
          texto: "sinestesia."
        },
        {
          id: "B",
          texto: "personificaci\xF3n."
        },
        {
          id: "C",
          texto: "s\xEDmil."
        },
        {
          id: "D",
          texto: "hip\xE9rbole."
        }
      ],
      clave: "A"
    },
    "lectura-29": {
      id: "lectura-29",
      parte: "lectura",
      numero: 29,
      grupo: "lectura-g4",
      tipo: "opcion",
      enunciado: 'En el texto, la expresi\xF3n "compendias" (verso 4) significa',
      opciones: [
        {
          id: "A",
          texto: "comprendes."
        },
        {
          id: "B",
          texto: "guardas."
        },
        {
          id: "C",
          texto: "resumes."
        },
        {
          id: "D",
          texto: "encierras."
        }
      ],
      clave: "C"
    },
    "lectura-30": {
      id: "lectura-30",
      parte: "lectura",
      numero: 30,
      grupo: "lectura-g4",
      tipo: "opcion",
      enunciado: "El tema principal del texto es",
      opciones: [
        {
          id: "A",
          texto: "la tristeza ante la llegada del oto\xF1o."
        },
        {
          id: "B",
          texto: "lo ef\xEDmero del amor y de la vida."
        },
        {
          id: "C",
          texto: "la belleza eterna de la primavera."
        },
        {
          id: "D",
          texto: "el amor fuente de tristeza y alegr\xEDa."
        }
      ],
      clave: "B"
    },
    "lectura-31": {
      id: "lectura-31",
      parte: "lectura",
      numero: 31,
      grupo: "lectura-g4",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: 'Versos 1-2 ("Cuando mi pensamiento... se torna profundo")'
        },
        {
          id: "B",
          texto: 'Versos 3-4 ("Bajo tus pies... del mundo")'
        },
        {
          id: "C",
          texto: 'Versos 5-8 ("El amor pasajero... sobre la arena")'
        },
        {
          id: "D",
          texto: 'Versos 9-12 ("Las hojas amarillas... tus rosas")'
        }
      ],
      clave: "C"
    },
    "lectura-32": {
      id: "lectura-32",
      parte: "lectura",
      numero: 32,
      grupo: "lectura-g4",
      tipo: "opcion",
      enunciado: "\xBFDe qu\xE9 est\xE1 compuesto el texto?",
      opciones: [
        {
          id: "A",
          texto: "Versos y estrofas"
        },
        {
          id: "B",
          texto: "L\xEDneas y versos"
        },
        {
          id: "C",
          texto: "P\xE1rrafos y l\xEDneas"
        },
        {
          id: "D",
          texto: "Estrofas y p\xE1rrafos"
        }
      ],
      clave: "A"
    },
    "lectura-33": {
      id: "lectura-33",
      parte: "lectura",
      numero: 33,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: 'En la lectura A, la palabra "fundamento" (l\xEDnea 7) significa',
      opciones: [
        {
          id: "A",
          texto: "base."
        },
        {
          id: "B",
          texto: "apoyo."
        },
        {
          id: "C",
          texto: "teor\xEDa."
        },
        {
          id: "D",
          texto: "explicaci\xF3n."
        }
      ],
      clave: "A"
    },
    "lectura-34": {
      id: "lectura-34",
      parte: "lectura",
      numero: 34,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: 'En la lectura A, la palabra "sostiene" (l\xEDnea 18) se refiere a',
      opciones: [
        {
          id: "A",
          texto: "apoyar."
        },
        {
          id: "B",
          texto: "tolerar."
        },
        {
          id: "C",
          texto: "probar."
        },
        {
          id: "D",
          texto: "defender."
        }
      ],
      clave: "D"
    },
    "lectura-35": {
      id: "lectura-35",
      parte: "lectura",
      numero: 35,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: "De la lectura A se INFIERE que las matem\xE1ticas",
      opciones: [
        {
          id: "A",
          texto: "est\xE1n relacionadas con la creaci\xF3n musical."
        },
        {
          id: "B",
          texto: "est\xE1n presentes en las ciencias y en las artes."
        },
        {
          id: "C",
          texto: "se manifiestan especialmente en la arquitectura."
        },
        {
          id: "D",
          texto: "permiten el estudio exacto de la naturaleza."
        }
      ],
      clave: "B"
    },
    "lectura-36": {
      id: "lectura-36",
      parte: "lectura",
      numero: 36,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: 'L\xEDneas 4-6 ("Siglos despu\xE9s... matem\xE1ticos")'
        },
        {
          id: "B",
          texto: 'L\xEDneas 23-26 ("Seg\xFAn \xE9l... funciones")'
        },
        {
          id: "C",
          texto: 'L\xEDneas 33-38 ("Cita... probabilidades")'
        },
        {
          id: "D",
          texto: 'L\xEDneas 39-41 ("En definitiva... belleza suprema")'
        }
      ],
      clave: "D"
    },
    "lectura-37": {
      id: "lectura-37",
      parte: "lectura",
      numero: 37,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las siguientes opciones resume MEJOR la lectura A?",
      opciones: [
        {
          id: "A",
          texto: "La idea griega de belleza"
        },
        {
          id: "B",
          texto: "Las matem\xE1ticas en el Renacimiento"
        },
        {
          id: "C",
          texto: "La relaci\xF3n entre las matem\xE1ticas y las artes"
        },
        {
          id: "D",
          texto: "El sentido del universo"
        }
      ],
      clave: "C"
    },
    "lectura-38": {
      id: "lectura-38",
      parte: "lectura",
      numero: 38,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las opciones NO aparece en la lectura B?",
      opciones: [
        {
          id: "A",
          texto: "Se puede apreciar la belleza tanto en situaciones tristes como alegres."
        },
        {
          id: "B",
          texto: "Es imposible medir la percepci\xF3n de la belleza porque es subjetiva."
        },
        {
          id: "C",
          texto: "Para los matem\xE1ticos las f\xF3rmulas y ecuaciones presentan distinta belleza."
        },
        {
          id: "D",
          texto: "Contemplar un objeto bello activa el campo A1 de la corteza orbitofrontal media."
        }
      ],
      clave: "B"
    },
    "lectura-39": {
      id: "lectura-39",
      parte: "lectura",
      numero: 39,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura B, el placer que experimentamos al contemplar la belleza es",
      opciones: [
        {
          id: "A",
          texto: "f\xEDsico."
        },
        {
          id: "B",
          texto: "est\xE9tico."
        },
        {
          id: "C",
          texto: "psicol\xF3gico."
        },
        {
          id: "D",
          texto: "visual."
        }
      ],
      clave: "C"
    },
    "lectura-40": {
      id: "lectura-40",
      parte: "lectura",
      numero: 40,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura B, se puede INFERIR que la percepci\xF3n de la belleza es",
      opciones: [
        {
          id: "A",
          texto: "social."
        },
        {
          id: "B",
          texto: "cient\xEDfica."
        },
        {
          id: "C",
          texto: "subjetiva."
        },
        {
          id: "D",
          texto: "objetiva."
        }
      ],
      clave: "C"
    },
    "lectura-41": {
      id: "lectura-41",
      parte: "lectura",
      numero: 41,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: 'En la lectura B, la palabra "dotamos" (l\xEDnea 43) significa',
      opciones: [
        {
          id: "A",
          texto: "destacar."
        },
        {
          id: "B",
          texto: "interpretar."
        },
        {
          id: "C",
          texto: "atribuir."
        },
        {
          id: "D",
          texto: "privar."
        }
      ],
      clave: "C"
    },
    "lectura-42": {
      id: "lectura-42",
      parte: "lectura",
      numero: 42,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: 'En la lectura B, \xBFcu\xE1l de las siguientes opciones NO tiene el mismo significado que el de la palabra "ligada" (l\xEDnea 51)?',
      opciones: [
        {
          id: "A",
          texto: "Unida"
        },
        {
          id: "B",
          texto: "Vinculada"
        },
        {
          id: "C",
          texto: "Relegada"
        },
        {
          id: "D",
          texto: "Asociada"
        }
      ],
      clave: "C"
    },
    "lectura-43": {
      id: "lectura-43",
      parte: "lectura",
      numero: 43,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: "De las lecturas A y B se INFIERE que la",
      opciones: [
        {
          id: "A",
          texto: "arquitectura combina el arte y las matem\xE1ticas."
        },
        {
          id: "B",
          texto: "belleza es un concepto aplicable a las matem\xE1ticas."
        },
        {
          id: "C",
          texto: "resonancia magn\xE9tica sirve para medir la emoci\xF3n ante la belleza."
        },
        {
          id: "D",
          texto: "relaci\xF3n entre una obra de arte y una ecuaci\xF3n matem\xE1tica es imposible."
        }
      ],
      clave: "B"
    },
    "lectura-44": {
      id: "lectura-44",
      parte: "lectura",
      numero: 44,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: "En las lecturas A y B, se expresa que las matem\xE1ticas",
      opciones: [
        {
          id: "A",
          texto: "est\xE1n entre las ciencias y las artes."
        },
        {
          id: "B",
          texto: "se caracterizan por su precisi\xF3n y exactitud."
        },
        {
          id: "C",
          texto: "determinan la belleza del mundo f\xEDsico."
        },
        {
          id: "D",
          texto: "son la base de la arquitectura moderna."
        }
      ],
      clave: "A"
    },
    "lectura-45": {
      id: "lectura-45",
      parte: "lectura",
      numero: 45,
      grupo: "lectura-g5",
      tipo: "opcion",
      enunciado: "En las lecturas A y B, se recoge la opini\xF3n de",
      opciones: [
        {
          id: "A",
          texto: "cient\xEDficos."
        },
        {
          id: "B",
          texto: "psic\xF3logos."
        },
        {
          id: "C",
          texto: "matem\xE1ticos."
        },
        {
          id: "D",
          texto: "fil\xF3sofos."
        }
      ],
      clave: "C"
    },
    "redaccion-1": {
      id: "redaccion-1",
      parte: "redaccion",
      numero: 1,
      grupo: "redaccion-g1",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 7 del Segmento I tratan sobre el Teatro Guayama. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "... una de las edificaciones m\xE1s destacadas de este pueblo... (1)"
        },
        {
          id: "B",
          texto: "Es una antigua estructura... (2)"
        },
        {
          id: "C",
          texto: "Est\xE1 situado frente a la plaza p\xFAblica... (3)"
        },
        {
          id: "D",
          texto: "Fue construido en el 1938,... (5)"
        }
      ],
      clave: "B"
    },
    "redaccion-2": {
      id: "redaccion-2",
      parte: "redaccion",
      numero: 2,
      grupo: "redaccion-g1",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 7 del Segmento I tratan sobre el Teatro Guayama. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... situado frente a la plaza p\xFAblica... (3)"
        },
        {
          id: "B",
          texto: "... una de las calles del casco urbano del pueblo. (3)"
        },
        {
          id: "C",
          texto: "... remodelado en el a\xF1o 1993... (6)"
        },
        {
          id: "D",
          texto: "... y a\xFAn conserva su fachada original. (7)"
        }
      ],
      clave: "B"
    },
    "redaccion-3": {
      id: "redaccion-3",
      parte: "redaccion",
      numero: 3,
      grupo: "redaccion-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 1 al 7 del Segmento I sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "... Ciudad de los Brujos,... (1)"
        },
        {
          id: "B",
          texto: "... sobresale entre las abundantes construcciones... (2)"
        },
        {
          id: "C",
          texto: "... rompe con el patr\xF3n arquitect\xF3nico tradicional... (2)"
        },
        {
          id: "D",
          texto: "... parece haberse detenido el tiempo. (4)"
        }
      ],
      clave: "D"
    },
    "redaccion-4": {
      id: "redaccion-4",
      parte: "redaccion",
      numero: 4,
      grupo: "redaccion-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 7 del Segmento I?",
      opciones: [
        {
          id: "A",
          texto: "Historia del Teatro Guayama"
        },
        {
          id: "B",
          texto: "La zona hist\xF3rica de Guayama"
        },
        {
          id: "C",
          texto: "El Teatro Guayama, edificaci\xF3n singular"
        },
        {
          id: "D",
          texto: "Edificaciones del casco urbano de Guayama"
        }
      ],
      clave: "C"
    },
    "redaccion-5": {
      id: "redaccion-5",
      parte: "redaccion",
      numero: 5,
      grupo: "redaccion-g1",
      tipo: "opcion",
      enunciado: "Los enunciados del 8 al 15 del Segmento I describen el Teatro Guayama. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "La estructura externa del teatro es digna de admirarse. (8)"
        },
        {
          id: "B",
          texto: "La edificaci\xF3n posee dos niveles de gran elegancia. (9)"
        },
        {
          id: "C",
          texto: "... invita a examinar el resto de la estructura con detalle. (12)"
        },
        {
          id: "D",
          texto: "... porque conserva su atractiva construcci\xF3n en madera,... (14)"
        }
      ],
      clave: "A"
    },
    "redaccion-6": {
      id: "redaccion-6",
      parte: "redaccion",
      numero: 6,
      grupo: "redaccion-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 9 al 15 del Segmento I expresa INDIRECTAMENTE MEJOR la descripci\xF3n de la estructura del teatro?",
      opciones: [
        {
          id: "A",
          texto: "... dos niveles de gran elegancia. (9)"
        },
        {
          id: "B",
          texto: "... destaca el dise\xF1o utilizado en su decoraci\xF3n. (11)"
        },
        {
          id: "C",
          texto: "... su boleter\xEDa llama la atenci\xF3n... (14)"
        },
        {
          id: "D",
          texto: "... los secretos que guarda en el interior... (15)"
        }
      ],
      clave: "B"
    },
    "redaccion-7": {
      id: "redaccion-7",
      parte: "redaccion",
      numero: 7,
      grupo: "redaccion-g1",
      tipo: "opcion",
      enunciado: "Los enunciados del 8 al 15 del Segmento I describen la estructura del Teatro Guayama. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... de gran elegancia. (9)"
        },
        {
          id: "B",
          texto: "... visitante isle\xF1o o extranjero,... (10)"
        },
        {
          id: "C",
          texto: "... sobre todo,... (11)"
        },
        {
          id: "D",
          texto: "... en el estilo Art Deco. (14)"
        }
      ],
      clave: "C"
    },
    "redaccion-8": {
      id: "redaccion-8",
      parte: "redaccion",
      numero: 8,
      grupo: "redaccion-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 8 al 15 del Segmento I sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "... es digna de admirarse. (8)"
        },
        {
          id: "B",
          texto: "... la solidez de sus formas;... (10)"
        },
        {
          id: "C",
          texto: "... hacen gala de un armonioso contraste... (12)"
        },
        {
          id: "D",
          texto: "... de la amplitud del ventanal grande. (13)"
        }
      ],
      clave: "C"
    },
    "redaccion-9": {
      id: "redaccion-9",
      parte: "redaccion",
      numero: 9,
      grupo: "redaccion-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 15 del Segmento I?",
      opciones: [
        {
          id: "A",
          texto: "Elegancia de formas"
        },
        {
          id: "B",
          texto: "Recreo para la vista"
        },
        {
          id: "C",
          texto: "Admirable arquitectura"
        },
        {
          id: "D",
          texto: "Invitaci\xF3n al disfrute"
        }
      ],
      clave: "D"
    },
    "redaccion-10": {
      id: "redaccion-10",
      parte: "redaccion",
      numero: 10,
      grupo: "redaccion-g2",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 11 del Segmento II tratan sobre el caf\xE9 que se sirve en el quiosco de don Flori\xE1n. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "... me distraigo escuchando los pedidos de los clientes... (2)"
        },
        {
          id: "B",
          texto: "... son adecuados para enga\xF1ar al calor... (5)"
        },
        {
          id: "C",
          texto: "... sirven una gran variedad de mezclas de caf\xE9. (7)"
        },
        {
          id: "D",
          texto: "... atienden los pedidos especiales. (9)"
        }
      ],
      clave: "C"
    },
    "redaccion-11": {
      id: "redaccion-11",
      parte: "redaccion",
      numero: 11,
      grupo: "redaccion-g2",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 11 del Segmento II tratan sobre el caf\xE9 que se sirve en el quiosco de don Flori\xE1n. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... que se pueden ordenar de diferentes sabores... (4)"
        },
        {
          id: "B",
          texto: "Preparan cualquier combinaci\xF3n que el cliente exija. (8)"
        },
        {
          id: "C",
          texto: "... o de alg\xFAn otro de los m\xFAltiples consentidores del paladar. (10)"
        },
        {
          id: "D",
          texto: "... para menear la bebida y a\xF1adirle sabor. (11)"
        }
      ],
      clave: "B"
    },
    "redaccion-12": {
      id: "redaccion-12",
      parte: "redaccion",
      numero: 12,
      grupo: "redaccion-g2",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 1 al 11 del Segmento II sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "... humeante capuchino con canela,... (1)"
        },
        {
          id: "B",
          texto: "... para enga\xF1ar al calor en las c\xE1lidas noches veraniegas. (5)"
        },
        {
          id: "C",
          texto: 'Los intr\xE9pidos aventureros solicitan "el \xE9xtasis",... (6)'
        },
        {
          id: "D",
          texto: "... bautizan su caf\xE9 con un chorrito de vainilla,... (10)"
        }
      ],
      clave: "B"
    },
    "redaccion-13": {
      id: "redaccion-13",
      parte: "redaccion",
      numero: 13,
      grupo: "redaccion-g2",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 3 al 10 del Segmento II describe INDIRECTAMENTE MEJOR el gusto por las combinaciones a base de caf\xE9?",
      opciones: [
        {
          id: "A",
          texto: "Algunos nombres suenan raros... (3)"
        },
        {
          id: "B",
          texto: "... de diferentes sabores... (4)"
        },
        {
          id: "C",
          texto: "... mezcla de harinas arom\xE1ticas;... (6)"
        },
        {
          id: "D",
          texto: "... m\xFAltiples consentidores del paladar. (10)"
        }
      ],
      clave: "D"
    },
    "redaccion-14": {
      id: "redaccion-14",
      parte: "redaccion",
      numero: 14,
      grupo: "redaccion-g2",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 11 del Segmento II?",
      opciones: [
        {
          id: "A",
          texto: "El aroma del caf\xE9"
        },
        {
          id: "B",
          texto: "Batidos de caf\xE9 fr\xEDo"
        },
        {
          id: "C",
          texto: "Los sabores del caf\xE9"
        },
        {
          id: "D",
          texto: "Los caf\xE9s de don Flori\xE1n"
        }
      ],
      clave: "D"
    },
    "redaccion-15": {
      id: "redaccion-15",
      parte: "redaccion",
      numero: 15,
      grupo: "redaccion-g3",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 12 del Segmento III describen las defensas del sistema inmunol\xF3gico ante los virus. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "... poseemos posibilidades de defensa generales y espec\xEDficas. (4)"
        },
        {
          id: "B",
          texto: "Los agentes que logran introducirse son transportados hacia el exterior... (7)"
        },
        {
          id: "C",
          texto: "Los \xE1cidos g\xE1stricos, la piel y una capa de c\xE9lulas especiales que recubren el intestino combaten... (10)"
        },
        {
          id: "D",
          texto: "Se trata de una complicada malla, cuyo funcionamiento no se ha conocido... (12)"
        }
      ],
      clave: "A"
    },
    "redaccion-16": {
      id: "redaccion-16",
      parte: "redaccion",
      numero: 16,
      grupo: "redaccion-g3",
      tipo: "opcion",
      enunciado: "Los enunciados del 3 al 7 del Segmento III tratan de las defensas desarrolladas por el cuerpo ante los virus. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "En realidad,... (3)"
        },
        {
          id: "B",
          texto: "... para muchos virus. (5)"
        },
        {
          id: "C",
          texto: "En nuestra nariz,... (6)"
        },
        {
          id: "D",
          texto: "... de los \xF3rganos respiratorios. (7)"
        }
      ],
      clave: "C"
    },
    "redaccion-17": {
      id: "redaccion-17",
      parte: "redaccion",
      numero: 17,
      grupo: "redaccion-g3",
      tipo: "opcion",
      enunciado: "Los enunciados del 7 al 21 del Segmento III tratan de la protecci\xF3n del cuerpo humano ante los virus. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... que logran introducirse... (7)"
        },
        {
          id: "B",
          texto: "... de un virus del mismo tipo. (14)"
        },
        {
          id: "C",
          texto: "Circulan en la sangre... (16)"
        },
        {
          id: "D",
          texto: "Los fagocitos... (19)"
        }
      ],
      clave: "D"
    },
    "redaccion-18": {
      id: "redaccion-18",
      parte: "redaccion",
      numero: 18,
      grupo: "redaccion-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 1 al 17 del Segmento III sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "... m\xFAltiples estrategias para penetrar en el cuerpo humano. (1)"
        },
        {
          id: "B",
          texto: "... los peque\xF1os cilios nasales interceptan los virus... (6)"
        },
        {
          id: "C",
          texto: "Si esta primera l\xEDnea defensiva fracasa, el sistema inmunol\xF3gico entra en acci\xF3n. (11)"
        },
        {
          id: "D",
          texto: "... y se mantienen en contacto para coordinar m\xFAltiples efectos rec\xEDprocos. (17)"
        }
      ],
      clave: "C"
    },
    "redaccion-19": {
      id: "redaccion-19",
      parte: "redaccion",
      numero: 19,
      grupo: "redaccion-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 4 al 12 del Segmento III expresa INDIRECTAMENTE MEJOR la defensa del sistema inmunol\xF3gico ante los virus?",
      opciones: [
        {
          id: "A",
          texto: "... los peque\xF1os cilios nasales interceptan... (6)"
        },
        {
          id: "B",
          texto: "En un ataque masivo de agentes pat\xF3genos se incrementa... (8)"
        },
        {
          id: "C",
          texto: "Los \xE1cidos g\xE1stricos, la piel y una capa de c\xE9lulas especiales que recubren... (10)"
        },
        {
          id: "D",
          texto: "Se trata de una complicada malla,... (12)"
        }
      ],
      clave: "A"
    },
    "redaccion-20": {
      id: "redaccion-20",
      parte: "redaccion",
      numero: 20,
      grupo: "redaccion-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 22 del Segmento III?",
      opciones: [
        {
          id: "A",
          texto: "Las defensas inmunol\xF3gicas del cuerpo humano"
        },
        {
          id: "B",
          texto: "Las estrategias de los virus en el cuerpo humano"
        },
        {
          id: "C",
          texto: "Barreras del cuerpo ante los contagios"
        },
        {
          id: "D",
          texto: "Los ataques y las defensas del cuerpo"
        }
      ],
      clave: "B"
    },
    "redaccion-21": {
      id: "redaccion-21",
      parte: "redaccion",
      numero: 21,
      grupo: "redaccion-g4",
      tipo: "opcion",
      enunciado: "Los enunciados del 2 al 6 del Segmento IV tratan de la relaci\xF3n entre cultura y naturaleza. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "Hab\xEDa un dualismo entre naturaleza y cultura. (2)"
        },
        {
          id: "B",
          texto: "De un lado estaba el cuerpo,... (3)"
        },
        {
          id: "C",
          texto: "... como ha sido habitual durante la modernidad. (5)"
        },
        {
          id: "D",
          texto: "Son inconcebibles la una sin la otra. (6)"
        }
      ],
      clave: "D"
    },
    "redaccion-22": {
      id: "redaccion-22",
      parte: "redaccion",
      numero: 22,
      grupo: "redaccion-g4",
      tipo: "opcion",
      enunciado: "Los enunciados del 9 al 16 del Segmento IV tratan de la relaci\xF3n entre cultura y naturaleza. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... homog\xE9nea,... (9)"
        },
        {
          id: "B",
          texto: "... compartimos... (10)"
        },
        {
          id: "C",
          texto: "... las transformaciones,... (12)"
        },
        {
          id: "D",
          texto: "... emociones... (16)"
        }
      ],
      clave: "C"
    },
    "redaccion-23": {
      id: "redaccion-23",
      parte: "redaccion",
      numero: 23,
      grupo: "redaccion-g4",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 6 al 10 del Segmento IV expresa INDIRECTAMENTE MEJOR la relaci\xF3n de cultura con naturaleza?",
      opciones: [
        {
          id: "A",
          texto: "Son inconcebibles la una sin la otra. (6)"
        },
        {
          id: "B",
          texto: "Naturaleza y cultura no son ontol\xF3gicamente \xE1mbitos opuestos... (7)"
        },
        {
          id: "C",
          texto: "Igual que el concepto de cultura, la noci\xF3n de naturaleza es ajena a su concepci\xF3n esencialista,... (9)"
        },
        {
          id: "D",
          texto: "... supuestamente marcan de forma sistem\xE1tica las \xE1reas culturales... (9)"
        }
      ],
      clave: "C"
    },
    "redaccion-24": {
      id: "redaccion-24",
      parte: "redaccion",
      numero: 24,
      grupo: "redaccion-g4",
      tipo: "opcion",
      enunciado: "Los enunciados del 6 al 15 del Segmento IV describen la relaci\xF3n de la cultura con la naturaleza. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "Naturaleza y cultura no son ontol\xF3gicamente \xE1mbitos opuestos sino un todo,... (7)"
        },
        {
          id: "B",
          texto: "La naturaleza nos aporta unos recursos que los individuos y grupos compartimos... (10)"
        },
        {
          id: "C",
          texto: "El ser humano no puede ser definido s\xF3lo por sus aptitudes... (13)"
        },
        {
          id: "D",
          texto: "El ser humano expresa el modo en que la naturaleza se transforma en cultura,... (15)"
        }
      ],
      clave: "A"
    },
    "redaccion-25": {
      id: "redaccion-25",
      parte: "redaccion",
      numero: 25,
      grupo: "redaccion-g4",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 16 del Segmento IV?",
      opciones: [
        {
          id: "A",
          texto: "Dualismo entre naturaleza y cultura"
        },
        {
          id: "B",
          texto: "Naturaleza y cultura: t\xE9rminos aislados"
        },
        {
          id: "C",
          texto: "Diversidad en la naturaleza y cultura"
        },
        {
          id: "D",
          texto: "Naturaleza y cultura: nuestra herencia"
        }
      ],
      clave: "D"
    },
    "matematicas-1": {
      id: "matematicas-1",
      parte: "matematicas",
      numero: 1,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "En la figura anterior, \xBFcu\xE1l es el n\xFAmero que est\xE1 representado por el punto $A$?",
      opciones: [
        {
          id: "A",
          texto: "$\\frac{1}{2}$"
        },
        {
          id: "B",
          texto: "$1.2$"
        },
        {
          id: "C",
          texto: "$2 - \\frac{3}{4}$"
        },
        {
          id: "D",
          texto: "$\\frac{3}{2}$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-1.webp",
      descripcionFigura: "Se muestra una recta num\xE9rica horizontal con marcas principales en los enteros $-3, -2, -1, 0, 1, 2, 3$. Entre cada par de enteros consecutivos hay una marca intermedia que divide el intervalo en mitades. El punto $A$ es un punto s\xF3lido ubicado exactamente en la marca intermedia entre $1$ y $2$ (es decir, en $1.5$ o $\\frac{3}{2}$).",
      clave: "D"
    },
    "matematicas-2": {
      id: "matematicas-2",
      parte: "matematicas",
      numero: 2,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "Un boleto de la loter\xEDa cost\xF3 $\\$10$ y fue premiado con $\\$27,000$. Al pagar el boleto, Juan aport\xF3 $\\$2$, Andr\xE9s $\\$3$ y Pedro $\\$5$. El premio se dividi\xF3 proporcionalmente a lo aportado. \xBFCu\xE1nto recibi\xF3 Pedro?",
      opciones: [
        {
          id: "A",
          texto: "$\\$18,000$"
        },
        {
          id: "B",
          texto: "$\\$13,500$"
        },
        {
          id: "C",
          texto: "$\\$8,100$"
        },
        {
          id: "D",
          texto: "$\\$5,400$"
        }
      ],
      clave: "B"
    },
    "matematicas-3": {
      id: "matematicas-3",
      parte: "matematicas",
      numero: 3,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "Rosa distribuye la promoci\xF3n de un producto B a cada segunda persona en la fila para entrar a un concierto. Pablo distribuye la promoci\xF3n de un producto C en la misma fila a cada tercera persona. \xBFQu\xE9 n\xFAmero ocupar\xE1 en la fila la segunda persona que recibir\xE1 la promoci\xF3n de ambos productos?",
      opciones: [
        {
          id: "A",
          texto: "$5$"
        },
        {
          id: "B",
          texto: "$8$"
        },
        {
          id: "C",
          texto: "$10$"
        },
        {
          id: "D",
          texto: "$12$"
        }
      ],
      clave: "D"
    },
    "matematicas-4": {
      id: "matematicas-4",
      parte: "matematicas",
      numero: 4,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "Si $p$ es un n\xFAmero primo, $p > 2$, \xBFcu\xE1ntos factores positivos tiene $4p$?",
      opciones: [
        {
          id: "A",
          texto: "$3$"
        },
        {
          id: "B",
          texto: "$4$"
        },
        {
          id: "C",
          texto: "$5$"
        },
        {
          id: "D",
          texto: "$6$"
        }
      ],
      clave: "D"
    },
    "matematicas-5": {
      id: "matematicas-5",
      parte: "matematicas",
      numero: 5,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "$$\n\\begin{array}{r} p p \\\\ \\times \\quad p \\\\ \\hline q p 1 \\end{array}\n$$\n\nEn la multiplicaci\xF3n anterior $p$ y $q$ representan d\xEDgitos diferentes a $0$. \xBFCu\xE1l es el valor de $q$?",
      opciones: [
        {
          id: "A",
          texto: "$1$"
        },
        {
          id: "B",
          texto: "$2$"
        },
        {
          id: "C",
          texto: "$8$"
        },
        {
          id: "D",
          texto: "$9$"
        }
      ],
      clave: "C"
    },
    "matematicas-6": {
      id: "matematicas-6",
      parte: "matematicas",
      numero: 6,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "Si $1,200 = 2^4 \\times 3 \\times 5^2$, \xBFcu\xE1l de los siguientes es un m\xFAltiplo de $1,200$?",
      opciones: [
        {
          id: "A",
          texto: "$2^5 \\times 3^2 \\times 5^2$"
        },
        {
          id: "B",
          texto: "$2^2 \\times 3^2 \\times 5^3$"
        },
        {
          id: "C",
          texto: "$2^3 \\times 3^2 \\times 5^2$"
        },
        {
          id: "D",
          texto: "$2 \\times 3 \\times 5$"
        }
      ],
      clave: "A"
    },
    "matematicas-7": {
      id: "matematicas-7",
      parte: "matematicas",
      numero: 7,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "Un art\xEDculo tiene un $50\\%$ de descuento de su precio original. Adem\xE1s, tiene un $10\\%$ de descuento adicional sobre su precio especial. \xBFCu\xE1l es el porcentaje de descuento real que tiene el art\xEDculo?",
      opciones: [
        {
          id: "A",
          texto: "$45$"
        },
        {
          id: "B",
          texto: "$53$"
        },
        {
          id: "C",
          texto: "$55$"
        },
        {
          id: "D",
          texto: "$60$"
        }
      ],
      clave: "C"
    },
    "matematicas-8": {
      id: "matematicas-8",
      parte: "matematicas",
      numero: 8,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "Carmen compr\xF3 $5$ metros de alambre y utiliz\xF3 $\\frac{3}{4}$ partes. \xBFCu\xE1ntos metros de alambre le sobraron?",
      opciones: [
        {
          id: "A",
          texto: "$\\frac{1}{4}$"
        },
        {
          id: "B",
          texto: "$1\\frac{1}{4}$"
        },
        {
          id: "C",
          texto: "$1\\frac{3}{4}$"
        },
        {
          id: "D",
          texto: "$3\\frac{3}{4}$"
        }
      ],
      clave: "B"
    },
    "matematicas-9": {
      id: "matematicas-9",
      parte: "matematicas",
      numero: 9,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "El valor de $2 - 3(5 + 2)(5 - 8)$ es",
      opciones: [
        {
          id: "A",
          texto: "$-110$"
        },
        {
          id: "B",
          texto: "$-61$"
        },
        {
          id: "C",
          texto: "$21$"
        },
        {
          id: "D",
          texto: "$65$"
        }
      ],
      clave: "D"
    },
    "matematicas-10": {
      id: "matematicas-10",
      parte: "matematicas",
      numero: 10,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l es la simplificaci\xF3n de la expresi\xF3n $\\sqrt{50} + \\sqrt{72} - \\sqrt{2}$?",
      opciones: [
        {
          id: "A",
          texto: "$2\\sqrt{30}$"
        },
        {
          id: "B",
          texto: "$7\\sqrt{8}$"
        },
        {
          id: "C",
          texto: "$10\\sqrt{2}$"
        },
        {
          id: "D",
          texto: "$11\\sqrt{2}$"
        }
      ],
      clave: "C"
    },
    "matematicas-11": {
      id: "matematicas-11",
      parte: "matematicas",
      numero: 11,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "Al simplificar la expresi\xF3n $\\frac{2^3 + 3^0}{3^3 - 3}$ se obtiene",
      opciones: [
        {
          id: "A",
          texto: "$\\frac{7}{24}$"
        },
        {
          id: "B",
          texto: "$\\frac{3}{8}$"
        },
        {
          id: "C",
          texto: "$\\frac{11}{24}$"
        },
        {
          id: "D",
          texto: "$\\frac{8}{9}$"
        }
      ],
      clave: "B"
    },
    "matematicas-12": {
      id: "matematicas-12",
      parte: "matematicas",
      numero: 12,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "En una universidad, $35\\%$ de los estudiantes de primer a\xF1o toma el curso de espa\xF1ol, $20\\%$ toma el curso de ingl\xE9s y $10\\%$ toma ambos cursos. Si se selecciona al azar a uno de los estudiantes de primer a\xF1o, \xBFcu\xE1l es la probabilidad de que NO tome el curso de espa\xF1ol ni el de ingl\xE9s?",
      opciones: [
        {
          id: "A",
          texto: "$0.15$"
        },
        {
          id: "B",
          texto: "$0.35$"
        },
        {
          id: "C",
          texto: "$0.55$"
        },
        {
          id: "D",
          texto: "$0.65$"
        }
      ],
      clave: "C"
    },
    "matematicas-13": {
      id: "matematicas-13",
      parte: "matematicas",
      numero: 13,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "En la biblioteca de una escuela, tres estudiantes descubrieron que pod\xEDan colocar tres libros uno al lado de otro de $6$ formas diferentes. \xBFDe cu\xE1ntas formas diferentes, en total, se podr\xEDan acomodar $4$ libros, uno al lado del otro?",
      opciones: [
        {
          id: "A",
          texto: "$8$"
        },
        {
          id: "B",
          texto: "$10$"
        },
        {
          id: "C",
          texto: "$16$"
        },
        {
          id: "D",
          texto: "$24$"
        }
      ],
      clave: "D"
    },
    "matematicas-14": {
      id: "matematicas-14",
      parte: "matematicas",
      numero: 14,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l es el promedio de los factores primos de $105$?",
      opciones: [
        {
          id: "A",
          texto: "$3$"
        },
        {
          id: "B",
          texto: "$5$"
        },
        {
          id: "C",
          texto: "$7$"
        },
        {
          id: "D",
          texto: "$15$"
        }
      ],
      clave: "B"
    },
    "matematicas-15": {
      id: "matematicas-15",
      parte: "matematicas",
      numero: 15,
      grupo: "matematicas-g1",
      tipo: "opcion",
      enunciado: "La gr\xE1fica anterior representa la distribuci\xF3n de un conjunto de fichas de distintos colores. Si se escoge una de ellas al azar, \xBFcu\xE1l es la probabilidad de que esta sea amarilla?",
      opciones: [
        {
          id: "A",
          texto: "$0.3$"
        },
        {
          id: "B",
          texto: "$0.4$"
        },
        {
          id: "C",
          texto: "$0.6$"
        },
        {
          id: "D",
          texto: "$0.8$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-15.webp",
      descripcionFigura: "Gr\xE1fica de puntos (diagrama de frecuencias con marcas `x` apiladas verticalmente) sobre un eje horizontal con cuatro categor\xEDas de colores: azul: $3$ marcas `x` verde: $4$ marcas `x` rojo: $2$ marcas `x` amarillo: $6$ marcas `x` *(Total de fichas =* $3 + 4 + 2 + 6 = 15$*).*",
      clave: "B"
    },
    "matematicas-16": {
      id: "matematicas-16",
      parte: "matematicas",
      numero: 16,
      grupo: "matematicas-g2",
      tipo: "opcion",
      enunciado: "En la gr\xE1fica anterior, \xBFcu\xE1l es la moda de la cantidad de visitas realizadas al club deportivo?",
      opciones: [
        {
          id: "A",
          texto: "$1$"
        },
        {
          id: "B",
          texto: "$2$"
        },
        {
          id: "C",
          texto: "$3$"
        },
        {
          id: "D",
          texto: "$4$"
        }
      ],
      clave: "B"
    },
    "matematicas-17": {
      id: "matematicas-17",
      parte: "matematicas",
      numero: 17,
      grupo: "matematicas-g2",
      tipo: "opcion",
      enunciado: "En la gr\xE1fica anterior, \xBFcu\xE1l es la mediana de la cantidad de visitas realizadas al club deportivo?",
      opciones: [
        {
          id: "A",
          texto: "$2$"
        },
        {
          id: "B",
          texto: "$2.5$"
        },
        {
          id: "C",
          texto: "$3$"
        },
        {
          id: "D",
          texto: "$3.5$"
        }
      ],
      clave: "A"
    },
    "matematicas-18": {
      id: "matematicas-18",
      parte: "matematicas",
      numero: 18,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Una compa\xF1\xEDa de seguros quiere saber la proporci\xF3n de habitantes de cierta ciudad que tienen sus residencias aseguradas contra accidentes. Para ello, selecciona al azar $100$ habitantes de la ciudad y busca la proporci\xF3n deseada. \xBFCu\xE1l es la poblaci\xF3n del estudio?",
      opciones: [
        {
          id: "A",
          texto: "Los habitantes del pa\xEDs"
        },
        {
          id: "B",
          texto: "Los $100$ habitantes seleccionados"
        },
        {
          id: "C",
          texto: "Los habitantes de la ciudad con residencia"
        },
        {
          id: "D",
          texto: "Los habitantes de la ciudad con sus residencias aseguradas"
        }
      ],
      clave: "C"
    },
    "matematicas-19": {
      id: "matematicas-19",
      parte: "matematicas",
      numero: 19,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "En un examen de matem\xE1tica la media aritm\xE9tica fue $74$ con una desviaci\xF3n est\xE1ndar de $6$. Si la puntuaci\xF3n de un estudiante est\xE1 a $2$ desviaciones est\xE1ndar sobre la media aritm\xE9tica, \xBFqu\xE9 puntuaci\xF3n obtuvo este estudiante?",
      opciones: [
        {
          id: "A",
          texto: "$86$"
        },
        {
          id: "B",
          texto: "$76$"
        },
        {
          id: "C",
          texto: "$74$"
        },
        {
          id: "D",
          texto: "$62$"
        }
      ],
      clave: "A"
    },
    "matematicas-20": {
      id: "matematicas-20",
      parte: "matematicas",
      numero: 20,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "En la figura anterior se muestra un diagrama de tallo y hoja de las puntuaciones de una prueba de un m\xE1ximo de $60$ puntos para cualificar para un trabajo. \xBFCu\xE1ntos tienen la oportunidad de ser seleccionados si se requiere aprobar un $70\\%$ de la prueba?",
      opciones: [
        {
          id: "A",
          texto: "$5$"
        },
        {
          id: "B",
          texto: "$8$"
        },
        {
          id: "C",
          texto: "$11$"
        },
        {
          id: "D",
          texto: "$13$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-20.webp",
      descripcionFigura: "Diagrama de tallo y hoja con tallos verticales del $0$ al $6$ (el tallo representa las decenas y cada hoja representa las unidades): Tallo 0: *(vac\xEDo)* Tallo 1: $0, 0, 0, 1, 1, 2$ *(valores: 10, 10, 10, 11, 11, 12)* Tallo 2: $2, 2, 2, 3, 4, 4$ *(valores: 22, 22, 22, 23, 24, 24)* Tallo 3: $6, 6, 6, 6, 9, 9$ *(valores: 36, 36, 36, 36, 39, 39)* Tallo 4: $0, 0, 4, 4, 5, 5, 6, 7$ *(valores: 40, 40, 44, 44, 45, 45, 46, 47)* Tallo 5: $3, 3, 3, 8, 8$ *(valores: 53, 53, 53, 58, 58)* Tallo 6: *(vac\xEDo)*",
      clave: "C"
    },
    "matematicas-21": {
      id: "matematicas-21",
      parte: "matematicas",
      numero: 21,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las siguientes opciones es una soluci\xF3n de la ecuaci\xF3n $4x^2 - 8 = 56$?",
      opciones: [
        {
          id: "A",
          texto: "$4$"
        },
        {
          id: "B",
          texto: "$8$"
        },
        {
          id: "C",
          texto: "$16$"
        },
        {
          id: "D",
          texto: "$32$"
        }
      ],
      clave: "A"
    },
    "matematicas-22": {
      id: "matematicas-22",
      parte: "matematicas",
      numero: 22,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Mateo comienza una caminata en la estaci\xF3n A, cuya localizaci\xF3n se muestra en la figura anterior. Luego se mueve a la estaci\xF3n B que est\xE1 $3$ kil\xF3metros al norte. Para completar su caminata se mueve $5$ kil\xF3metros al oeste donde est\xE1 la estaci\xF3n C. \xBFCu\xE1les son las coordenadas de Mateo al finalizar la caminata?",
      opciones: [
        {
          id: "A",
          texto: "$(2, 2)$"
        },
        {
          id: "B",
          texto: "$(3, 2)$"
        },
        {
          id: "C",
          texto: "$(-3, 2)$"
        },
        {
          id: "D",
          texto: "$(3, -2)$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-22.webp",
      descripcionFigura: "Plano cartesiano est\xE1ndar con ejes $x$ (horizontal) e $y$ (vertical) graduados de $-5$ a $5$ en incrementos de $1$ unidad, con cuadr\xEDcula punteada. El punto etiquetado Estaci\xF3n A est\xE1 ubicado en el cuarto cuadrante en las coordenadas $(2, -1)$.",
      clave: "C"
    },
    "matematicas-23": {
      id: "matematicas-23",
      parte: "matematicas",
      numero: 23,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: 'La frase "cinco menos que el doble de un n\xFAmero $p$" se traduce algebraicamente como',
      opciones: [
        {
          id: "A",
          texto: "$5 - p^2$"
        },
        {
          id: "B",
          texto: "$2p - 5$"
        },
        {
          id: "C",
          texto: "$p^2 - 5$"
        },
        {
          id: "D",
          texto: "$5 - 2p$"
        }
      ],
      clave: "B"
    },
    "matematicas-24": {
      id: "matematicas-24",
      parte: "matematicas",
      numero: 24,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "El dominio de la funci\xF3n $f(x) = 2 + \\sqrt{x - 1}$ es",
      opciones: [
        {
          id: "A",
          texto: "$[0, \\infty)$"
        },
        {
          id: "B",
          texto: "$[-1, \\infty)$"
        },
        {
          id: "C",
          texto: "$[1, \\infty)$"
        },
        {
          id: "D",
          texto: "$[2, \\infty)$"
        }
      ],
      clave: "C"
    },
    "matematicas-25": {
      id: "matematicas-25",
      parte: "matematicas",
      numero: 25,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Si $f(x) = 3x^2 + 2x - 4$, \xBFcu\xE1nto es $f(3)$?",
      opciones: [
        {
          id: "A",
          texto: "$16$"
        },
        {
          id: "B",
          texto: "$20$"
        },
        {
          id: "C",
          texto: "$25$"
        },
        {
          id: "D",
          texto: "$29$"
        }
      ],
      clave: "D"
    },
    "matematicas-26": {
      id: "matematicas-26",
      parte: "matematicas",
      numero: 26,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "La figura anterior muestra la soluci\xF3n gr\xE1fica de",
      opciones: [
        {
          id: "A",
          texto: "$x + 2 > 0$"
        },
        {
          id: "B",
          texto: "$x + 2 < 0$"
        },
        {
          id: "C",
          texto: "$x - 2 < 0$"
        },
        {
          id: "D",
          texto: "$x - 2 > 0$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-26.webp",
      descripcionFigura: "Recta num\xE9rica graduada con enteros desde $-2$ hasta $5$. Sobre el n\xFAmero $2$ hay un c\xEDrculo abierto (sin rellenar) del cual parte una flecha gruesa que apunta hacia la derecha (hacia los valores mayores que $2$).",
      clave: "D"
    },
    "matematicas-27": {
      id: "matematicas-27",
      parte: "matematicas",
      numero: 27,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Norma lee un libro de la siguiente manera: el primer d\xEDa lee las primeras $5$ p\xE1ginas y en cada uno de los siguientes d\xEDas lee $3$ p\xE1ginas solamente. \xBFCu\xE1ntos d\xEDas se requieren para que Norma lea un libro que contiene $100$ p\xE1ginas?",
      opciones: [
        {
          id: "A",
          texto: "$34$"
        },
        {
          id: "B",
          texto: "$33$"
        },
        {
          id: "C",
          texto: "$32$"
        },
        {
          id: "D",
          texto: "$31$"
        }
      ],
      clave: "B"
    },
    "matematicas-28": {
      id: "matematicas-28",
      parte: "matematicas",
      numero: 28,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Si $4x = \\frac{5}{6}y$, entonces $5y =$",
      opciones: [
        {
          id: "A",
          texto: "$\\frac{1}{2}x$"
        },
        {
          id: "B",
          texto: "$\\frac{4}{6}x$"
        },
        {
          id: "C",
          texto: "$20x$"
        },
        {
          id: "D",
          texto: "$24x$"
        }
      ],
      clave: "D"
    },
    "matematicas-29": {
      id: "matematicas-29",
      parte: "matematicas",
      numero: 29,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Suponga que $x$ y $w$ var\xEDan inversamente, esto es, el producto entre $x$ y $w$ es constante. Adem\xE1s, cuando $w = 6$ entonces $x = 4$. \xBFCu\xE1l es el valor de $w$ cuando $x = 8$?",
      opciones: [
        {
          id: "A",
          texto: "$\\frac{1}{3}$"
        },
        {
          id: "B",
          texto: "$\\frac{3}{4}$"
        },
        {
          id: "C",
          texto: "$3$"
        },
        {
          id: "D",
          texto: "$24$"
        }
      ],
      clave: "C"
    },
    "matematicas-30": {
      id: "matematicas-30",
      parte: "matematicas",
      numero: 30,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "En una elecci\xF3n votaron $1.5$ millones de electores por dos candidatos. El Candidato II recibi\xF3 $15,000$ votos m\xE1s que el Candidato I. \xBFCu\xE1ntos votos recibi\xF3 el Candidato I?",
      opciones: [
        {
          id: "A",
          texto: "$1,515,000$"
        },
        {
          id: "B",
          texto: "$1,485,000$"
        },
        {
          id: "C",
          texto: "$757,500$"
        },
        {
          id: "D",
          texto: "$742,500$"
        }
      ],
      clave: "D"
    },
    "matematicas-31": {
      id: "matematicas-31",
      parte: "matematicas",
      numero: 31,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Si $f(x) = 2x + 3$ y $x$ aumenta $5$ unidades, \xBFcu\xE1ntas unidades aumenta $f(x)$?",
      opciones: [
        {
          id: "A",
          texto: "$5$"
        },
        {
          id: "B",
          texto: "$8$"
        },
        {
          id: "C",
          texto: "$10$"
        },
        {
          id: "D",
          texto: "$13$"
        }
      ],
      clave: "C"
    },
    "matematicas-32": {
      id: "matematicas-32",
      parte: "matematicas",
      numero: 32,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l es el valor para $b$ de manera que la ecuaci\xF3n $3 + 2\\left(\\frac{x+4}{x-1}\\right) = b$ tenga la misma soluci\xF3n que $\\frac{x+4}{x-1} = 6$?",
      opciones: [
        {
          id: "A",
          texto: "$6$"
        },
        {
          id: "B",
          texto: "$7$"
        },
        {
          id: "C",
          texto: "$15$"
        },
        {
          id: "D",
          texto: "$30$"
        }
      ],
      clave: "C"
    },
    "matematicas-33": {
      id: "matematicas-33",
      parte: "matematicas",
      numero: 33,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Si para cierto valor de $a$ la soluci\xF3n de la ecuaci\xF3n $\\sqrt{x} + a\\sqrt{x+3} = 3$ es $x = 1$, entonces para ese mismo valor de $a$, \xBFcu\xE1l es la soluci\xF3n de $a\\sqrt{x-3} = 1$?",
      opciones: [
        {
          id: "A",
          texto: "$-2$"
        },
        {
          id: "B",
          texto: "$-1$"
        },
        {
          id: "C",
          texto: "$2$"
        },
        {
          id: "D",
          texto: "$4$"
        }
      ],
      clave: "D"
    },
    "matematicas-34": {
      id: "matematicas-34",
      parte: "matematicas",
      numero: 34,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Halle la medida del lado $x$ del tri\xE1ngulo que se muestra en la figura anterior.",
      opciones: [
        {
          id: "A",
          texto: "$9\\sqrt{2}$"
        },
        {
          id: "B",
          texto: "$9\\sqrt{3}$"
        },
        {
          id: "C",
          texto: "$3\\sqrt{2}$"
        },
        {
          id: "D",
          texto: "$2\\sqrt{3}$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-34.webp",
      descripcionFigura: "Tri\xE1ngulo rect\xE1ngulo invertido (con el \xE1ngulo recto de $90^\\circ$ en el v\xE9rtice inferior). El lado superior horizontal es la hipotenusa y mide $x$. El cateto izquierdo mide $9$, y el \xE1ngulo interior derecho (opuesto al cateto de longitud $9$) mide $45^\\circ$.",
      clave: "A"
    },
    "matematicas-35": {
      id: "matematicas-35",
      parte: "matematicas",
      numero: 35,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "En la figura anterior, las tres rectas verticales son paralelas. \xBFCu\xE1l es el valor de $x$?",
      opciones: [
        {
          id: "A",
          texto: "$4$"
        },
        {
          id: "B",
          texto: "$5$"
        },
        {
          id: "C",
          texto: "$9$"
        },
        {
          id: "D",
          texto: "$18$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-35.webp",
      descripcionFigura: "Tres rectas verticales paralelas son cortadas por dos rectas transversales oblicuas que ascienden de izquierda a derecha (no son paralelas entre s\xED). En la transversal superior: el \xE1ngulo agudo formado a la derecha de la primera recta vertical (arriba de la transversal) mide $5x + 10y$; el \xE1ngulo agudo formado a la izquierda de la tercera recta vertical (debajo de la transversal) mide $70^\\circ$ *(son \xE1ngulos alternos internos entre paralelas, por lo que* $5x + 10y = 70$*)*. En la transversal inferior: el \xE1ngulo obtuso formado a la derecha de la segunda recta vertical (debajo de la transversal) mide $120^\\circ$; el \xE1ngulo obtuso formado a la derecha de la tercera recta vertical (debajo de la transversal) mide $25x + 4y$ *(son \xE1ngulos correspondientes entre paralelas, por lo que* $25x + 4y = 120$*)*.",
      clave: "D"
    },
    "matematicas-36": {
      id: "matematicas-36",
      parte: "matematicas",
      numero: 36,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Si dos \xE1ngulos son complementarios y sus medidas son $x$ y $x - 20$, \xBFcu\xE1l es el valor de $x$, en grados?",
      opciones: [
        {
          id: "A",
          texto: "$50$"
        },
        {
          id: "B",
          texto: "$55$"
        },
        {
          id: "C",
          texto: "$100$"
        },
        {
          id: "D",
          texto: "$110$"
        }
      ],
      clave: "B"
    },
    "matematicas-37": {
      id: "matematicas-37",
      parte: "matematicas",
      numero: 37,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "En la figura anterior, $\\overline{AB} \\cong \\overline{CD}$. \xBFCu\xE1l es la medida del arco $AB$?",
      opciones: [
        {
          id: "A",
          texto: "$54$"
        },
        {
          id: "B",
          texto: "$30$"
        },
        {
          id: "C",
          texto: "$27$"
        },
        {
          id: "D",
          texto: "$10$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-37.webp",
      descripcionFigura: "C\xEDrculo con dos cuerdas dibujadas en su interior: la cuerda $\\overline{AB}$ en la parte superior izquierda y la cuerda $\\overline{CD}$ en la parte inferior derecha. Ambas cuerdas tienen una marca transversal que indica que son congruentes ($\\overline{AB} \\cong \\overline{CD}$). El arco menor $AB$ est\xE1 etiquetado con la expresi\xF3n $6x - 20$, y el arco menor $CD$ est\xE1 etiquetado con la expresi\xF3n $2x$.",
      clave: "A"
    },
    "matematicas-38": {
      id: "matematicas-38",
      parte: "matematicas",
      numero: 38,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Un tanque de agua, con forma de prisma rectangular, mide $25$ metros de largo por $10$ metros de ancho por $5$ metros de alto. \xBFCu\xE1l es el volumen de este tanque, en metros c\xFAbicos?",
      opciones: [
        {
          id: "A",
          texto: "$1250$"
        },
        {
          id: "B",
          texto: "$1100$"
        },
        {
          id: "C",
          texto: "$940$"
        },
        {
          id: "D",
          texto: "$860$"
        }
      ],
      clave: "A"
    },
    "matematicas-39": {
      id: "matematicas-39",
      parte: "matematicas",
      numero: 39,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Si se duplica el radio del c\xEDrculo anterior, el n\xFAmero de veces que aumenta el \xE1rea del c\xEDrculo es",
      opciones: [
        {
          id: "A",
          texto: "$2$"
        },
        {
          id: "B",
          texto: "$4$"
        },
        {
          id: "C",
          texto: "$8$"
        },
        {
          id: "D",
          texto: "$16$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-39.webp",
      descripcionFigura: "C\xEDrculo con su centro marcado por un punto negro y un segmento radial dibujado desde el centro hasta la circunferencia etiquetado con el n\xFAmero $2$.",
      clave: "B"
    },
    "matematicas-40": {
      id: "matematicas-40",
      parte: "matematicas",
      numero: 40,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "La figura anterior muestra dos conos circulares. Si el volumen de un cono circular est\xE1 dado por $V = \\frac{\\pi}{3}r^2h$ donde $r$ es el radio y $h$ es la altura del cono, \xBFcu\xE1l es la raz\xF3n del volumen del cono peque\xF1o al volumen del cono mayor?",
      opciones: [
        {
          id: "A",
          texto: "$\\frac{1}{8}$"
        },
        {
          id: "B",
          texto: "$\\frac{\\pi}{24}$"
        },
        {
          id: "C",
          texto: "$\\frac{\\pi}{8}$"
        },
        {
          id: "D",
          texto: "$\\frac{1}{2}$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-40.webp",
      descripcionFigura: "Dos conos circulares rectos invertidos (con las bases circulares grises hacia arriba y los v\xE9rtices apuntando hacia abajo): Cono mayor (izquierda): di\xE1metro de la base $= 4\\text{ cm}$ (radio $= 2\\text{ cm}$), altura $= 6\\text{ cm}$. Cono menor (derecha): di\xE1metro de la base $= 2\\text{ cm}$ (radio $= 1\\text{ cm}$), altura $= 3\\text{ cm}$.",
      clave: "A"
    },
    "matematicas-41": {
      id: "matematicas-41",
      parte: "matematicas",
      numero: 41,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "En la figura anterior hay un c\xEDrculo inscrito en un cuadrado. \xBFCu\xE1ntas unidades cuadradas mide la parte sombreada?",
      opciones: [
        {
          id: "A",
          texto: "$3$"
        },
        {
          id: "B",
          texto: "$3\\pi$"
        },
        {
          id: "C",
          texto: "$9$"
        },
        {
          id: "D",
          texto: "$9\\pi$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-41.webp",
      descripcionFigura: "Un c\xEDrculo inscrito dentro de un cuadrado (tangente a los cuatro lados del cuadrado). Dos di\xE1metros perpendiculares dividen tanto al c\xEDrculo como al cuadrado en cuatro cuadrantes iguales. El radio horizontal derecho del c\xEDrculo est\xE1 etiquetado con el n\xFAmero $3$ (por lo que el lado del cuadrado mide $6$). Est\xE1n sombreadas en gris dos regiones: 1. El cuadrante circular superior izquierdo completo. 2. La regi\xF3n de la esquina inferior derecha comprendida entre el arco del c\xEDrculo y los lados del cuadrado. *(Nota geom\xE9trica: por simetr\xEDa, el \xE1rea de la esquina inferior derecha equivale a la diferencia entre un cuarto del cuadrado y un cuarto del c\xEDrculo; al sumarla al cuarto de c\xEDrculo sombreado, el \xE1rea sombreada total es exactamente igual a un cuarto del \xE1rea del cuadrado:* $3 \\times 3 = 9$*)*.",
      clave: "C"
    },
    "matematicas-42": {
      id: "matematicas-42",
      parte: "matematicas",
      numero: 42,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "El di\xE1metro de un c\xEDrculo es el triple del de otro c\xEDrculo m\xE1s peque\xF1o. \xBFCu\xE1l es la raz\xF3n del \xE1rea del c\xEDrculo m\xE1s grande al \xE1rea del c\xEDrculo m\xE1s peque\xF1o?",
      opciones: [
        {
          id: "A",
          texto: "$\\frac{9}{4}$"
        },
        {
          id: "B",
          texto: "$\\frac{3}{2}$"
        },
        {
          id: "C",
          texto: "$6$"
        },
        {
          id: "D",
          texto: "$9$"
        }
      ],
      clave: "D"
    },
    "matematicas-43": {
      id: "matematicas-43",
      parte: "matematicas",
      numero: 43,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "Se instala una verja a $7$ pies a la redonda del borde de una piscina circular de $10$ pies de di\xE1metro. \xBFCu\xE1l de las siguientes opciones expresa la longitud, en pies, de la verja?",
      opciones: [
        {
          id: "A",
          texto: "$12\\pi$"
        },
        {
          id: "B",
          texto: "$14\\pi$"
        },
        {
          id: "C",
          texto: "$17\\pi$"
        },
        {
          id: "D",
          texto: "$24\\pi$"
        }
      ],
      clave: "D"
    },
    "matematicas-44": {
      id: "matematicas-44",
      parte: "matematicas",
      numero: 44,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "La altura de un cilindro es $12$ metros y su base tiene un di\xE1metro de $10$ metros. \xBFCu\xE1ntos metros c\xFAbicos mide el volumen de este cilindro?",
      opciones: [
        {
          id: "A",
          texto: "$60\\pi$"
        },
        {
          id: "B",
          texto: "$120\\pi$"
        },
        {
          id: "C",
          texto: "$300\\pi$"
        },
        {
          id: "D",
          texto: "$360\\pi$"
        }
      ],
      clave: "C"
    },
    "matematicas-45": {
      id: "matematicas-45",
      parte: "matematicas",
      numero: 45,
      grupo: "matematicas-g3",
      tipo: "opcion",
      enunciado: "En la figura anterior, $m\\angle x =$",
      opciones: [
        {
          id: "A",
          texto: "$180 - a$"
        },
        {
          id: "B",
          texto: "$180 - b$"
        },
        {
          id: "C",
          texto: "$a + b$"
        },
        {
          id: "D",
          texto: "$180(a - b)$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-45.webp",
      descripcionFigura: "Un tri\xE1ngulo cuya base horizontal se prolonga hacia la derecha formando un rayo. Los dos \xE1ngulos interiores no adyacentes a dicha prolongaci\xF3n (izquierdo y superior) est\xE1n etiquetados como $a$ y $b$. El \xE1ngulo exterior formado en el v\xE9rtice derecho entre el lado derecho del tri\xE1ngulo y la prolongaci\xF3n de la base est\xE1 etiquetado como $x$.",
      clave: "C"
    },
    "matematicas-46": {
      id: "matematicas-46",
      parte: "matematicas",
      numero: 46,
      grupo: "matematicas-g4",
      tipo: "abierta",
      enunciado: "En una tienda se le aplic\xF3 un descuento de $40\\%$ al precio $P$ de un art\xEDculo. En otra tienda se le aplic\xF3 un $50\\%$ de descuento al precio $Q$ del mismo art\xEDculo. En ambas tiendas el precio final luego de aplicar el descuento fue de $\\$18$. \xBFCu\xE1l es la diferencia, en d\xF3lares, entre los precios $P$ y $Q$?",
      opciones: [],
      clave: "6",
      aceptadas: [
        "6"
      ]
    },
    "matematicas-47": {
      id: "matematicas-47",
      parte: "matematicas",
      numero: 47,
      grupo: "matematicas-g4",
      tipo: "abierta",
      enunciado: "El n\xFAmero de cinco d\xEDgitos $14K75$ es divisible por $3$. \xBFCu\xE1l es un posible valor de $K$?",
      opciones: [],
      clave: "1",
      aceptadas: [
        "1",
        "4",
        "7"
      ]
    },
    "matematicas-48": {
      id: "matematicas-48",
      parte: "matematicas",
      numero: 48,
      grupo: "matematicas-g4",
      tipo: "abierta",
      enunciado: "Al lanzar $2$ dados, \xBFcu\xE1l es la probabilidad de que sus $2$ caras sumen $5$ puntos?",
      opciones: [],
      clave: "1/9",
      aceptadas: [
        "1/9",
        ".111"
      ]
    },
    "matematicas-49": {
      id: "matematicas-49",
      parte: "matematicas",
      numero: 49,
      grupo: "matematicas-g4",
      tipo: "abierta",
      enunciado: "Determine la moda del conjunto de datos $\\{0, 3, 10, -3, 1, 3\\}$.",
      opciones: [],
      clave: "3",
      aceptadas: [
        "3"
      ]
    },
    "matematicas-50": {
      id: "matematicas-50",
      parte: "matematicas",
      numero: 50,
      grupo: "matematicas-g4",
      tipo: "abierta",
      enunciado: "Cuatro pedazos de pizza y dos refrescos cuestan $\\$7.90$. Dos refrescos cuestan $15$ centavos m\xE1s que un pedazo de pizza. \xBFCu\xE1nto cuesta, en d\xF3lares, un pedazo de pizza?",
      opciones: [],
      clave: "1.55",
      aceptadas: [
        "1.55"
      ]
    },
    "matematicas-51": {
      id: "matematicas-51",
      parte: "matematicas",
      numero: 51,
      grupo: "matematicas-g4",
      tipo: "abierta",
      enunciado: "La pendiente de la recta con ecuaci\xF3n $9x - 3y = 12$ es",
      opciones: [],
      clave: "3",
      aceptadas: [
        "3"
      ]
    },
    "matematicas-52": {
      id: "matematicas-52",
      parte: "matematicas",
      numero: 52,
      grupo: "matematicas-g4",
      tipo: "abierta",
      enunciado: "Si $4^n \\times 8^n = 2^{10}$, entonces $n =$",
      opciones: [],
      clave: "2",
      aceptadas: [
        "2"
      ]
    },
    "matematicas-53": {
      id: "matematicas-53",
      parte: "matematicas",
      numero: 53,
      grupo: "matematicas-g4",
      tipo: "abierta",
      enunciado: "En la figura anterior, $AC = BC$. \xBFCu\xE1l es la medida del \xE1ngulo $x$, en grados?",
      opciones: [],
      figura: "/simulacro/figuras/matematicas-53.webp",
      descripcionFigura: "Un tri\xE1ngulo $ABC$ con base horizontal $AB$ extendida en ambos extremos (hacia la izquierda pasando por $A$ y hacia la derecha pasando por $B$). El v\xE9rtice superior es $C$. El \xE1ngulo exterior en el v\xE9rtice $A$ (a la izquierda del lado $AC$) mide $70^\\circ$ *(por lo tanto, el \xE1ngulo interior* $\\angle CAB$ *mide* $110^\\circ$*)*. El \xE1ngulo exterior en el v\xE9rtice $B$ (a la derecha del lado $BC$) est\xE1 etiquetado como $x$. *(Nota: la figura no est\xE1 dibujada a escala respecto a los \xE1ngulos obtusos, pero el enunciado establece que* $AC = BC$*)*.",
      clave: "70",
      aceptadas: [
        "70"
      ]
    },
    "matematicas-54": {
      id: "matematicas-54",
      parte: "matematicas",
      numero: 54,
      grupo: "matematicas-g4",
      tipo: "abierta",
      enunciado: "En la figura anterior se muestran un cuadrado y un paralelogramo. Los v\xE9rtices del paralelogramo son: el centro del cuadrado, los puntos medios de dos de los lados del cuadrado y un v\xE9rtice de este. Si el \xE1rea del paralelogramo es $5$ cent\xEDmetros cuadrados, \xBFcu\xE1l es el \xE1rea del cuadrado, en cent\xEDmetros cuadrados?",
      opciones: [],
      figura: "/simulacro/figuras/matematicas-54.webp",
      descripcionFigura: "Un cuadrado grande que contiene un paralelogramo sombreado $DABC$ en su interior. Los cuatro v\xE9rtices del paralelogramo son: $D$: el v\xE9rtice inferior izquierdo del cuadrado. $A$: el punto medio del lado inferior del cuadrado. $B$: el punto medio del lado derecho del cuadrado. $C$: el centro geom\xE9trico del cuadrado.",
      clave: "20",
      aceptadas: [
        "20"
      ]
    },
    "matematicas-55": {
      id: "matematicas-55",
      parte: "matematicas",
      numero: 55,
      grupo: "matematicas-g4",
      tipo: "abierta",
      enunciado: "En la figura anterior, $BC = \\frac{1}{3}CD$. \xBFCu\xE1ntos cent\xEDmetros c\xFAbicos mide el volumen de la figura?",
      opciones: [],
      figura: "/simulacro/figuras/matematicas-55.webp",
      descripcionFigura: "Un prisma rectangular (caja tridimensional). En la cara frontal/base se indican las aristas: $AD = 8\\text{ cm}$ (largo horizontal inferior). $CD = 6\\text{ cm}$ (profundidad/ancho oblicuo hacia atr\xE1s a la derecha). $BC$ es la arista vertical posterior derecha (altura del prisma).",
      clave: "96",
      aceptadas: [
        "96"
      ]
    }
  }
};

// src/data/sprintsCatalog.ts
var ids = (parte, numeros) => numeros.map((n) => `${parte}-${n}`);
var rango = (desde, hasta) => Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
var SPRINTS_CATALOG = [
  {
    id: "sprint-m1",
    code: "M-01",
    title: "N\xFAmeros y operaciones",
    parte: "matematicas",
    mode: "sprint_math",
    durationMinutes: 15,
    description: "Recta num\xE9rica, proporciones, primos y factores, porcentajes, radicales y exponentes.",
    topics: ["Aritm\xE9tica", "Porcentajes", "Exponentes y radicales"],
    questionIds: ids("matematicas", [...rango(1, 11), 14, 46, 47])
  },
  {
    id: "sprint-m2",
    code: "M-02",
    title: "Datos, estad\xEDstica y probabilidad",
    parte: "matematicas",
    mode: "sprint_math",
    durationMinutes: 15,
    description: "Probabilidad, conteo, gr\xE1ficas, moda, mediana, desviaci\xF3n est\xE1ndar y tallo y hoja.",
    topics: ["Probabilidad", "Estad\xEDstica", "Gr\xE1ficas"],
    questionIds: ids("matematicas", [12, 13, ...rango(15, 20), 48, 49])
  },
  {
    id: "sprint-m3",
    code: "M-03",
    title: "\xC1lgebra y funciones",
    parte: "matematicas",
    mode: "sprint_math",
    durationMinutes: 15,
    description: "Ecuaciones, lenguaje algebraico, dominio y evaluaci\xF3n de funciones, pendiente y variaci\xF3n.",
    topics: ["Ecuaciones", "Funciones", "Modelos"],
    questionIds: ids("matematicas", [...rango(21, 33), 50, 51, 52])
  },
  {
    id: "sprint-m4",
    code: "M-04",
    title: "Geometr\xEDa y medici\xF3n",
    parte: "matematicas",
    mode: "sprint_math",
    durationMinutes: 15,
    description: "Tri\xE1ngulos, \xE1ngulos, c\xEDrculos, \xE1reas y vol\xFAmenes de cuerpos geom\xE9tricos.",
    topics: ["\xC1ngulos", "\xC1reas", "Vol\xFAmenes"],
    questionIds: ids("matematicas", [...rango(34, 45), 53, 54, 55])
  },
  {
    id: "sprint-r1",
    code: "R-01",
    title: "Redacci\xF3n: segmentos I y II",
    parte: "redaccion",
    mode: "sprint_reading",
    durationMinutes: 15,
    description: "Idea principal, enunciados que sobran, estilo y orden de un texto descriptivo.",
    topics: ["Cohesi\xF3n", "Estilo", "Orden de ideas"],
    questionIds: ids("redaccion", rango(1, 14))
  },
  {
    id: "sprint-r2",
    code: "R-02",
    title: "Redacci\xF3n: segmentos III y IV",
    parte: "redaccion",
    mode: "sprint_reading",
    durationMinutes: 15,
    description: "Conectores, concordancia, puntuaci\xF3n y precisi\xF3n del vocabulario.",
    topics: ["Conectores", "Normativa", "Vocabulario"],
    questionIds: ids("redaccion", rango(15, 25))
  },
  {
    id: "sprint-l1",
    code: "L-01",
    title: "Lectura: textos informativos",
    parte: "lectura",
    mode: "sprint_reading",
    durationMinutes: 15,
    description: "Dos textos de ciencia y sociedad: idea principal, vocabulario en contexto e inferencias.",
    topics: ["Idea principal", "Vocabulario", "Inferencia"],
    questionIds: ids("lectura", rango(12, 25))
  },
  {
    id: "sprint-l2",
    code: "L-02",
    title: "Lectura: lecturas comparadas",
    parte: "lectura",
    mode: "sprint_reading",
    durationMinutes: 15,
    description: "Dos lecturas sobre matem\xE1ticas y arte, y la relaci\xF3n entre ellas.",
    topics: ["Comparaci\xF3n", "Prop\xF3sito del autor", "Argumentaci\xF3n"],
    questionIds: ids("lectura", rango(33, 45))
  }
];

// src/legal/version.ts
var VERSION_LEGAL = "2026-12-12";
var MESES_DE_CONSERVACION = 4;
var INICIO_DEL_CONSENTIMIENTO = "2026-12-12T00:00:00Z";
var EDADES_DECLARADAS = ["mayor", "menor-con-permiso"];

// server/database.ts
var UPLOADS_DIR = getUploadsDir();
var dbInitPromise = null;
function createDbHttpError(message, statusCode, code) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (code) err.code = code;
  return err;
}
var CUENTAS_DE_EJEMPLO = [
  "tch-1",
  "tch-2",
  ...Array.from({ length: 12 }, (_, i) => `stu-${i + 1}`)
];
async function ensureDbReady() {
  if (!dbInitPromise) {
    dbInitPromise = initializeSchemaAndSeed().catch((err) => {
      dbInitPromise = null;
      throw err;
    });
  }
  return dbInitPromise;
}
async function initializeSchemaAndSeed() {
  await dbBatch([
    {
      sql: `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL CHECK(role IN ('student', 'teacher')),
        cohort TEXT NOT NULL,
        microsoft_oid TEXT,
        google_id TEXT,
        auth_provider TEXT DEFAULT 'local',
        terms_version TEXT,
        terms_accepted_at TEXT,
        terms_age TEXT,
        created_at TEXT NOT NULL
      )`
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS study_materials (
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
        created_at TEXT NOT NULL,
        FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
      )`
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS test_attempts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        mode TEXT NOT NULL CHECK(mode IN ('simulacro', 'sprint_reading', 'sprint_math')),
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
        completed_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS uploaded_files (
        filename TEXT PRIMARY KEY,
        mime_type TEXT NOT NULL,
        size INTEGER NOT NULL,
        data_base64 TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL
      )`
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        reset_at INTEGER NOT NULL
      )`
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_attempts_user_completed ON test_attempts(user_id, completed_at DESC)`
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_materials_section_created ON study_materials(section, created_at DESC)`
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at)`
    }
  ]);
  const mig = await dbGet(
    `SELECT version FROM schema_migrations WHERE version = 'v1_columns'`
  );
  if (!mig) {
    const migrationCols = [
      `ALTER TABLE users ADD COLUMN microsoft_oid TEXT`,
      `ALTER TABLE users ADD COLUMN auth_provider TEXT DEFAULT 'local'`,
      `ALTER TABLE users ADD COLUMN google_id TEXT`,
      `ALTER TABLE study_materials ADD COLUMN attachment_name TEXT`,
      `ALTER TABLE study_materials ADD COLUMN attachment_mime TEXT`,
      `ALTER TABLE study_materials ADD COLUMN attachment_size INTEGER`,
      `ALTER TABLE study_materials ADD COLUMN attachment_url TEXT`
    ];
    for (const sql of migrationCols) {
      try {
        await dbRun(sql);
      } catch {
      }
    }
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('v1_columns', ?)`,
      [(/* @__PURE__ */ new Date()).toISOString()]
    );
  }
  const migClearPw = await dbGet(
    `SELECT version FROM schema_migrations WHERE version = 'v2_clear_passwords'`
  );
  if (!migClearPw) {
    await dbRun(`UPDATE users SET password = '' WHERE password != ''`);
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('v2_clear_passwords', ?)`,
      [(/* @__PURE__ */ new Date()).toISOString()]
    );
  }
  const migTerms = await dbGet(
    `SELECT version FROM schema_migrations WHERE version = 'v3_terms'`
  );
  if (!migTerms) {
    for (const sql of [
      `ALTER TABLE users ADD COLUMN terms_version TEXT`,
      `ALTER TABLE users ADD COLUMN terms_accepted_at TEXT`
    ]) {
      try {
        await dbRun(sql);
      } catch {
      }
    }
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('v3_terms', ?)`,
      [(/* @__PURE__ */ new Date()).toISOString()]
    );
  }
  const migEdad = await dbGet(
    `SELECT version FROM schema_migrations WHERE version = 'v4_terms_age'`
  );
  if (!migEdad) {
    try {
      await dbRun(`ALTER TABLE users ADD COLUMN terms_age TEXT`);
    } catch {
    }
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('v4_terms_age', ?)`,
      [(/* @__PURE__ */ new Date()).toISOString()]
    );
  }
  if (isTursoConfigured()) {
    return;
  }
  await seedDatabaseIfEmpty();
  const isCleanLocalSeed = (process.env.VITE_ENABLE_DEMO_ACCOUNTS || "true").trim().toLowerCase() === "false";
  if (!isCleanLocalSeed) {
    await ensureScaleSampleData();
    if (!isProdAuthEnforced()) {
      await dbRun(
        `UPDATE users SET terms_version = ?, terms_accepted_at = ?
         WHERE id IN (${CUENTAS_DE_EJEMPLO.map(() => "?").join(",")}) AND COALESCE(terms_version, '') != ?`,
        [VERSION_LEGAL, (/* @__PURE__ */ new Date()).toISOString(), ...CUENTAS_DE_EJEMPLO, VERSION_LEGAL]
      );
    }
  }
}
async function acceptTerms(userId, version, edad = null) {
  await ensureDbReady();
  await dbRun(`UPDATE users SET terms_version = ?, terms_accepted_at = ?, terms_age = ? WHERE id = ?`, [
    version,
    (/* @__PURE__ */ new Date()).toISOString(),
    edad,
    userId
  ]);
  return getUserById(userId);
}
var INITIAL_FACULTY_TEACHERS = [
  [
    "tch-1",
    "Dr. Roberto M\xE9ndez",
    "roberto.mendez@keyinstitute.edu.sv",
    "",
    "teacher",
    "Departamento de Matem\xE1ticas y F\xEDsica Aplicada",
    "ms-oid-roberto-101",
    "microsoft",
    "2026-10-01T08:00:00Z"
  ],
  [
    "tch-2",
    "Mtra. Elena Valladares",
    "elena.valladares@keyinstitute.edu.sv",
    "",
    "teacher",
    "Coordinaci\xF3n de Lectura Cr\xEDtica y Comunicaci\xF3n Cient\xEDfica",
    "ms-oid-elena-102",
    "microsoft",
    "2026-10-01T08:05:00Z"
  ]
];
var INITIAL_STUDY_MATERIALS = [
  [
    "mat-1",
    "Gu\xEDa Esencial: Relaciones de Vol\xFAmenes y Tri\xE1ngulos Especiales en la PAA",
    "math",
    "Geometr\xEDa y Trigonometr\xEDa",
    "Domina la comparaci\xF3n r\xE1pida entre cilindros, conos y esferas, as\xED como las razones exactas en tri\xE1ngulos 30\xB0-60\xB0-90\xB0 y 45\xB0-45\xB0-90\xB0.",
    `En la secci\xF3n de Matem\xE1ticas de la PAA, muchos problemas geom\xE9tricos se resuelven sin necesidad de largos c\xE1lculos decimales si identificas las proporciones estructurales entre figuras.

1) Proporci\xF3n Cilindro vs. Cono con igual base y altura:
El volumen de un cilindro circular recto es $V_{\\text{cil}} = \\pi r^2 h$, mientras que el volumen de un cono circular recto es $V_{\\text{cono}} = \\frac{1}{3}\\pi r^2 h$.
$$\\frac{V_{\\text{cilindro}}}{V_{\\text{cono}}} = 3$$
Por lo tanto, si un l\xEDquido llena un cilindro de altura $h = 10\\text{ cm}$ y se traslada a un cono del mismo radio, el cono necesitar\xE1 el triple de altura ($H = 30\\text{ cm}$) para alojar el mismo volumen.

2) Tri\xE1ngulos Rect\xE1ngulos Especiales:
\u2022 Tri\xE1ngulo $30^\\circ\\text{-}60^\\circ\\text{-}90^\\circ$: Si el cateto menor (opuesto a $30^\\circ$) mide $x$, el cateto adyacente (opuesto a $60^\\circ$) mide $x\\sqrt{3}$ y la hipotenusa mide exactamente $2x$.
\u2022 Tri\xE1ngulo $45^\\circ\\text{-}45^\\circ\\text{-}90^\\circ$: Los dos catetos son iguales ($s$) y la diagonal o hipotenusa mide $s\\sqrt{2}$. Si un cuadrado est\xE1 inscrito en un c\xEDrculo de radio $r$, su diagonal es igual al di\xE1metro $d = 2r = s\\sqrt{2}$.`,
    7,
    "tch-1",
    "Dr. Roberto M\xE9ndez",
    "2026-10-20T10:00:00Z"
  ],
  [
    "mat-2",
    "\xC1lgebra Estrat\xE9gica: Diferencia de Cuadrados y Forma Can\xF3nica Cuadr\xE1tica",
    "math",
    "\xC1lgebra y Funciones",
    "Aprende a reconocer atajos algebraicos en sistemas de ecuaciones y a leer el v\xE9rtice m\xE1ximo o m\xEDnimo de una par\xE1bola por inspecci\xF3n.",
    `El tiempo en la PAA es un recurso cr\xEDtico. Antes de despejar variables individuales en un sistema, observa qu\xE9 expresi\xF3n te pide realmente la pregunta.

1) Factorizaci\xF3n por Diferencia de Cuadrados:
Siempre que veas la expresi\xF3n $x^2 - y^2$, escr\xEDbela mentalmente como:
$$x^2 - y^2 = (x + y)(x - y)$$
Si el problema te entrega directamente $x + y = 14$ y $x - y = 6$, no necesitas hallar $x$ ni $y$ por separado: basta multiplicar $(14)(6) = 84$.

2) Forma Can\xF3nica (V\xE9rtice) de una Funci\xF3n Cuadr\xE1tica:
Una par\xE1bola expresada en la forma:
$$f(t) = a(t - h)^2 + k$$
tiene su v\xE9rtice exactamente en el punto $(h, k)$.
\u2022 Si $a < 0$, la par\xE1bola abre hacia abajo y alcanza su valor m\xE1ximo $k$ cuando $t = h$.
\u2022 Por ejemplo, en $h(t) = -5(t - 4)^2 + 120$, la altura m\xE1xima es $120\\text{ m}$ y ocurre en $t = 4\\text{ s}$.`,
    6,
    "tch-1",
    "Dr. Roberto M\xE9ndez",
    "2026-10-22T15:30:00Z"
  ],
  [
    "mat-3",
    "Lectura Cr\xEDtica por L\xEDneas Citadas: Vocabulario en Contexto e Inferencia",
    "reading",
    "Comprensi\xF3n de Lectura",
    "Estrategia de lectura en ventana (\xB13 l\xEDneas alrededor de la cita) para responder preguntas de vocabulario contextual y funci\xF3n estructural.",
    `En la vista dividida de Lectura de la PAA, los pasajes tienen sus l\xEDneas numeradas de 5 en 5 en el margen izquierdo. Aprovecha esta numeraci\xF3n aplicando la t\xE9cnica de ventana contextual:

1) Vocabulario en Contexto:
Cuando una pregunta cita las l\xEDneas 10\u201311 (por ejemplo, \xABfrugalidad creativa\xBB), nunca elijas la definici\xF3n literal de diccionario aislada. Lee desde dos l\xEDneas antes hasta dos l\xEDneas despu\xE9s: si el texto habla de dise\xF1ar sat\xE9lites modulares de $10\\text{ cm}$ y $1\\text{ kg}$ que redujeron costos en un orden de magnitud, \xABfrugalidad creativa\xBB significa maximizar la innovaci\xF3n con recursos f\xEDsicos y financieros m\xEDnimos.

2) Funci\xF3n de un P\xE1rrafo en la Estructura Global:
Observa siempre el conector inicial del p\xE1rrafo citado. Expresiones adversativas como \xABNo obstante,\xBB, \xABSin embargo,\xBB o \xABPor el contrario,\xBB indican un giro argumentativo o la introducci\xF3n de una advertencia/l\xEDmite t\xE9cnico frente a la tesis previa.`,
    5,
    "tch-2",
    "Mtra. Elena Valladares",
    "2026-10-21T11:20:00Z"
  ],
  [
    "mat-4",
    "Redacci\xF3n Indirecta PAA: Econom\xEDa Verbal, Que\xEDsmo y Conectores L\xF3gicos",
    "reading",
    "Redacci\xF3n y Estilo",
    "C\xF3mo identificar redundancias, giros perifr\xE1sticos (\xABDebido a esto, es que...\xBB) y elegir el conector l\xF3gico preciso.",
    `La secci\xF3n de Redacci\xF3n Indirecta de la PAA eval\xFAa tres pilares: concisi\xF3n (econom\xEDa verbal), precisi\xF3n normativa y cohesi\xF3n l\xF3gica entre oraciones.

1) Eliminaci\xF3n de Per\xEDfrasis Redundantes:
En espa\xF1ol acad\xE9mico se deben evitar construcciones pesadas como \xABDebido a esto, es que...\xBB, \xABEs por esta raz\xF3n que...\xBB o \xABA causa de esto es por lo que...\xBB. Sustit\xFAyelas por conectores causales limpios y directos como \xABPor ello,\xBB, \xABPor consiguiente,\xBB o \xABEn consecuencia,\xBB.

2) Uso del Punto y Coma con Conectores Adversativos:
Cuando dos proposiciones independientes contrastan capacidades complementarias \u2014por ejemplo, la velocidad de c\xE1lculo de una computadora frente al juicio \xE9tico humano\u2014, el uso de punto y coma seguido de \xAB; en cambio,\xBB o \xAB; sin embargo,\xBB establece un contraste equilibrado sin romper la unidad tem\xE1tica del p\xE1rrafo.`,
    6,
    "tch-2",
    "Mtra. Elena Valladares",
    "2026-10-23T09:45:00Z"
  ]
];
async function seedDatabaseIfEmpty() {
  const countRow = await dbGet("SELECT COUNT(*) as total FROM users");
  if (countRow && Number(countRow.total) > 0) return;
  const isCleanLocalSeed = (process.env.VITE_ENABLE_DEMO_ACCOUNTS || "true").trim().toLowerCase() === "false";
  const demoStudents = isCleanLocalSeed ? [] : [
    [
      "stu-1",
      "Sof\xEDa Mart\xEDnez",
      "sofia.martinez@keyinstitute.edu.sv",
      "",
      "student",
      "Ingenier\xEDa en Ciencias de la Computaci\xF3n \xB7 Admisi\xF3n 2027",
      "ms-oid-sofia-001",
      "microsoft",
      "2026-10-15T08:30:00Z"
    ],
    [
      "stu-2",
      "Diego Alejandro Rivas",
      "diego.rivas@keyinstitute.edu.sv",
      "",
      "student",
      "Ingenier\xEDa Mecatr\xF3nica y Rob\xF3tica \xB7 Admisi\xF3n 2027",
      "ms-oid-diego-002",
      "microsoft",
      "2026-10-16T09:15:00Z"
    ],
    [
      "stu-3",
      "Valeria C\xE1ceres",
      "valeria.caceres@keyinstitute.edu.sv",
      "",
      "student",
      "Ingenier\xEDa Aeroespacial y Ciencias Aplicadas \xB7 Admisi\xF3n 2027",
      "ms-oid-valeria-003",
      "microsoft",
      "2026-10-18T14:00:00Z"
    ]
  ];
  const users = [...demoStudents, ...INITIAL_FACULTY_TEACHERS];
  const statements = [];
  for (const u of users) {
    statements.push({
      sql: `INSERT OR IGNORE INTO users (id, name, email, password, role, cohort, microsoft_oid, auth_provider, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: u
    });
  }
  for (const m of INITIAL_STUDY_MATERIALS) {
    statements.push({
      sql: `INSERT OR IGNORE INTO study_materials (
              id, title, section, category, summary, content,
              reading_time_minutes, author_id, author_name, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: m
    });
  }
  if (!isCleanLocalSeed) {
    const sampleAttempts = [
      [
        "att-1",
        "stu-1",
        "simulacro",
        "Simulacro Oficial PAA (Test Completo)",
        5,
        5,
        4,
        5,
        9,
        10,
        90,
        1480,
        740,
        JSON.stringify({
          "read-1": "B",
          "read-2": "C",
          "read-3": "B",
          "read-4": "A",
          "read-5": "B",
          "math-1": "C",
          "math-2": "A",
          "math-3": "C",
          "math-4": "A",
          "math-5": "A"
        }),
        "2026-10-26T16:20:00Z"
      ],
      [
        "att-2",
        "stu-1",
        "sprint_math",
        "Sprint de Matem\xE1ticas (Test Corto)",
        0,
        0,
        5,
        5,
        5,
        5,
        100,
        800,
        245,
        JSON.stringify({
          "math-1": "C",
          "math-2": "A",
          "math-3": "C",
          "math-4": "A",
          "math-5": "B"
        }),
        "2026-10-27T18:10:00Z"
      ],
      [
        "att-3",
        "stu-2",
        "simulacro",
        "Simulacro Oficial PAA (Test Completo)",
        3,
        5,
        4,
        5,
        7,
        10,
        70,
        1240,
        890,
        JSON.stringify({
          "read-1": "B",
          "read-2": "A",
          "read-3": "B",
          "read-4": "B",
          "read-5": "B",
          "math-1": "C",
          "math-2": "A",
          "math-3": "C",
          "math-4": "B",
          "math-5": "B"
        }),
        "2026-10-27T11:40:00Z"
      ],
      [
        "att-4",
        "stu-2",
        "sprint_reading",
        "Sprint de Lectura y Redacci\xF3n (Test Corto)",
        4,
        5,
        0,
        0,
        4,
        5,
        80,
        680,
        210,
        JSON.stringify({
          "read-1": "B",
          "read-2": "C",
          "read-3": "B",
          "read-4": "A",
          "read-5": "A"
        }),
        "2026-10-28T09:15:00Z"
      ],
      [
        "att-5",
        "stu-3",
        "simulacro",
        "Simulacro Oficial PAA (Test Completo)",
        4,
        5,
        5,
        5,
        9,
        10,
        90,
        1480,
        685,
        JSON.stringify({
          "read-1": "B",
          "read-2": "C",
          "read-3": "A",
          "read-4": "A",
          "read-5": "B",
          "math-1": "C",
          "math-2": "A",
          "math-3": "C",
          "math-4": "A",
          "math-5": "B"
        }),
        "2026-10-28T15:05:00Z"
      ]
    ];
    for (const att of sampleAttempts) {
      statements.push({
        sql: `INSERT OR IGNORE INTO test_attempts (
                id, user_id, mode, mode_title,
                reading_correct, reading_total, math_correct, math_total,
                total_correct, total_questions, percentage, scaled_score,
                duration_seconds, answers_json, completed_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: att
      });
    }
  }
  await dbBatch(statements);
}
async function ensureScaleSampleData() {
  const stuCountRow = await dbGet(
    "SELECT COUNT(*) as total FROM users WHERE role = 'student'"
  );
  if (stuCountRow && Number(stuCountRow.total) >= 10) return;
  const statements = [
    {
      sql: "UPDATE users SET cohort = ? WHERE id = 'stu-1'",
      args: ["Ingenier\xEDa en Ciencias de la Computaci\xF3n \xB7 Admisi\xF3n 2027"]
    },
    {
      sql: "UPDATE users SET cohort = ? WHERE id = 'stu-2'",
      args: ["Ingenier\xEDa Mecatr\xF3nica y Rob\xF3tica \xB7 Admisi\xF3n 2027"]
    },
    {
      sql: "UPDATE users SET cohort = ? WHERE id = 'stu-3'",
      args: ["Ingenier\xEDa Aeroespacial y Ciencias Aplicadas \xB7 Admisi\xF3n 2027"]
    }
  ];
  const extraStudents = [
    [
      "stu-4",
      "Mateo Hern\xE1ndez Lemus",
      "mateo.hernandez@keyinstitute.edu.sv",
      "Ingenier\xEDa en Ciencias de la Computaci\xF3n \xB7 Admisi\xF3n 2027",
      "ms-oid-mateo-004",
      "2026-10-19T10:00:00Z"
    ],
    [
      "stu-5",
      "Camila Beatriz Sol\xEDs",
      "camila.solis@keyinstitute.edu.sv",
      "Ingenier\xEDa Industrial y de Sistemas \xB7 Admisi\xF3n 2027",
      "ms-oid-camila-005",
      "2026-10-19T11:30:00Z"
    ],
    [
      "stu-6",
      "Andr\xE9s Emiliano Pineda",
      "andres.pineda@keyinstitute.edu.sv",
      "Ingenier\xEDa Mecatr\xF3nica y Rob\xF3tica \xB7 Admisi\xF3n 2027",
      "ms-oid-andres-006",
      "2026-10-20T09:00:00Z"
    ],
    [
      "stu-7",
      "Luc\xEDa Fernanda Zelaya",
      "lucia.zelaya@keyinstitute.edu.sv",
      "Ingenier\xEDa en Energ\xEDa y Sostenibilidad \xB7 Admisi\xF3n 2027",
      "ms-oid-lucia-007",
      "2026-10-20T14:20:00Z"
    ],
    [
      "stu-8",
      "Gabriel Ernesto \xC1vila",
      "gabriel.avila@keyinstitute.edu.sv",
      "Ingenier\xEDa Aeroespacial y Ciencias Aplicadas \xB7 Admisi\xF3n 2027",
      "ms-oid-gabriel-008",
      "2026-10-21T08:45:00Z"
    ],
    [
      "stu-9",
      "Mariana Isabel Orellana",
      "mariana.orellana@keyinstitute.edu.sv",
      "Ingenier\xEDa en Ciencias de la Computaci\xF3n \xB7 Admisi\xF3n 2027",
      "ms-oid-mariana-009",
      "2026-10-21T16:10:00Z"
    ],
    [
      "stu-10",
      "Sebasti\xE1n Rodrigo Portillo",
      "sebastian.portillo@keyinstitute.edu.sv",
      "Ingenier\xEDa Industrial y de Sistemas \xB7 Admisi\xF3n 2027",
      "ms-oid-sebastian-010",
      "2026-10-22T10:05:00Z"
    ],
    [
      "stu-11",
      "Daniela Alejandra Mena",
      "daniela.mena@keyinstitute.edu.sv",
      "Ingenier\xEDa en Energ\xEDa y Sostenibilidad \xB7 Admisi\xF3n 2027",
      "ms-oid-daniela-011",
      "2026-10-22T13:40:00Z"
    ],
    [
      "stu-12",
      "Javier Alejandro Mel\xE9ndez",
      "javier.melendez@keyinstitute.edu.sv",
      "Ingenier\xEDa Mecatr\xF3nica y Rob\xF3tica \xB7 Admisi\xF3n 2027",
      "ms-oid-javier-012",
      "2026-10-23T09:15:00Z"
    ]
  ];
  for (const s of extraStudents) {
    statements.push({
      sql: `INSERT OR IGNORE INTO users (id, name, email, password, role, cohort, microsoft_oid, auth_provider, created_at)
            VALUES (?, ?, ?, '', 'student', ?, ?, 'microsoft', ?)`,
      args: s
    });
  }
  await dbBatch(statements);
}
async function getUserById(userId) {
  await ensureDbReady();
  return dbGet(
    `SELECT
       id,
       name,
       email,
       role,
       cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE id = ?`,
    [userId]
  );
}
async function getAllUsers() {
  await ensureDbReady();
  return dbAll(
    `SELECT
       id,
       name,
       email,
       role,
       cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     ORDER BY role ASC, name ASC`
  );
}
async function updateUserCohort(userId, cohort, options) {
  await ensureDbReady();
  const existingUser = await dbGet(`SELECT id, role, cohort, name FROM users WHERE id = ?`, [userId]);
  if (!existingUser) {
    throw createDbHttpError("Usuario no encontrado.", 404);
  }
  const isTeacher = options?.allowOverride || options?.updatedByRole === "teacher";
  if (!isTeacher && existingUser.role === "student" && existingUser.cohort && existingUser.cohort.trim() !== "") {
    throw createDbHttpError(
      "El ciclo de admisi\xF3n ya ha sido definido y no puede ser modificado por el estudiante.",
      403,
      "COHORT_ALREADY_SET"
    );
  }
  const newCohort = typeof cohort === "string" ? cohort.trim() : existingUser.cohort;
  const newName = isTeacher && typeof options?.name === "string" && options.name.trim() !== "" ? options.name.trim() : existingUser.name;
  await dbRun(`UPDATE users SET cohort = ?, name = ? WHERE id = ?`, [newCohort, newName, userId]);
  return dbGet(
    `SELECT
       id,
       name,
       email,
       role,
       cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE id = ?`,
    [userId]
  );
}
function decodeJwtPayload(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const json = Buffer.from(parts[1], "base64url").toString("utf-8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}
function isEmailDomainAllowed(email) {
  const rawRule = (process.env.ALLOWED_EMAIL_DOMAINS || "*").trim();
  if (!rawRule || rawRule === "*") {
    return { allowed: true, allowedList: ["*"] };
  }
  const allowedList = rawRule.split(",").map((d) => d.trim().toLowerCase().replace(/^@/, "")).filter(Boolean);
  const emailDomain = email.split("@")[1]?.toLowerCase() || "";
  return {
    allowed: allowedList.includes(emailDomain),
    allowedList
  };
}
function isTeacherInstitutionalDomain(email) {
  const rawRule = (process.env.TEACHER_EMAIL_DOMAINS || "keyinstitute.edu.sv").trim();
  const allowedList = rawRule.split(",").map((d) => d.trim().toLowerCase().replace(/^@/, "")).filter(Boolean);
  const emailDomain = email.split("@")[1]?.toLowerCase() || "";
  return {
    allowed: allowedList.includes(emailDomain),
    allowedList
  };
}
async function verifyTokenWithMicrosoftGraph(accessToken) {
  const response = await fetch("https://graph.microsoft.com/v1.0/me", {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });
  if (!response.ok) {
    throw createDbHttpError(
      "Microsoft Graph rechaz\xF3 el token de acceso. Autenticaci\xF3n no v\xE1lida.",
      401
    );
  }
  const profile = await response.json();
  return {
    microsoftOid: profile.id || "",
    name: profile.displayName || profile.givenName || "",
    email: (profile.mail || profile.userPrincipalName || "").toLowerCase()
  };
}
async function authenticateMicrosoftUser(payload) {
  await ensureDbReady();
  if (isProdAuthEnforced() && !payload.accessToken) {
    throw createDbHttpError(
      "Se requiere un token de acceso OAuth v\xE1lido.",
      401,
      "TOKEN_REQUIRED"
    );
  }
  let verifiedEmail = (payload.email || "").trim().toLowerCase();
  let verifiedName = (payload.name || "").trim();
  let verifiedOid = payload.microsoftOid || "";
  if (payload.accessToken) {
    const graphProfile = await verifyTokenWithMicrosoftGraph(payload.accessToken);
    verifiedEmail = graphProfile.email || verifiedEmail;
    verifiedName = graphProfile.name || verifiedName;
    verifiedOid = graphProfile.microsoftOid || verifiedOid;
  } else if (payload.idToken) {
    const claims = decodeJwtPayload(payload.idToken);
    if (!claims) {
      throw createDbHttpError("El token devuelto por Microsoft Entra ID es inv\xE1lido.", 401);
    }
    if (claims.exp && Date.now() >= claims.exp * 1e3) {
      throw createDbHttpError("La sesi\xF3n de Microsoft ha expirado. Vuelve a intentarlo.", 401);
    }
    verifiedEmail = (claims.preferred_username || claims.email || claims.upn || verifiedEmail).trim().toLowerCase();
    verifiedName = (claims.name || verifiedName).trim();
    verifiedOid = claims.oid || claims.sub || verifiedOid;
  }
  if (!verifiedEmail || !verifiedEmail.includes("@")) {
    throw createDbHttpError("Microsoft no devolvi\xF3 un correo institucional v\xE1lido.", 400);
  }
  if (!verifiedName) {
    verifiedName = verifiedEmail.split("@")[0].replace(/[._]/g, " ");
  }
  const domainCheck = isEmailDomainAllowed(verifiedEmail);
  if (!domainCheck.allowed) {
    throw createDbHttpError(
      `El correo ${verifiedEmail} no pertenece a los dominios institucionales autorizados (${domainCheck.allowedList.map((d) => `@${d}`).join(", ")}).`,
      403
    );
  }
  const existingUser = await dbGet(
    `SELECT
       id, name, email, role, cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE LOWER(email) = ?`,
    [verifiedEmail]
  );
  const teacherDomainCheck = isTeacherInstitutionalDomain(verifiedEmail);
  const isTeacher = teacherDomainCheck.allowed;
  const requirePin = (process.env.ALWAYS_REQUIRE_TEACHER_PIN || "false").trim().toLowerCase() === "true";
  if (isTeacher && requirePin && !verifyTeacherPinConstantTime(payload.teacherPin)) {
    throw createDbHttpError("C\xF3digo de c\xE1tedra docente inv\xE1lido.", 403, "INVALID_TEACHER_PIN");
  }
  if (isTeacher) {
    if (existingUser) {
      const updatedCohort = existingUser.role === "teacher" ? existingUser.cohort : "C\xE1tedra Key Institute \xB7 Microsoft 365";
      await dbRun(
        `UPDATE users
         SET role = 'teacher',
             name = ?,
             cohort = ?,
             microsoft_oid = COALESCE(NULLIF(?, ''), microsoft_oid),
             auth_provider = CASE WHEN auth_provider = 'google' THEN 'hybrid' ELSE 'microsoft' END
         WHERE id = ?`,
        [verifiedName, updatedCohort, verifiedOid, existingUser.id]
      );
    } else {
      const id = `tch-${crypto2.randomUUID().slice(0, 8)}`;
      const createdAt = (/* @__PURE__ */ new Date()).toISOString();
      const cohort = "C\xE1tedra Key Institute \xB7 Microsoft 365";
      await dbRun(
        `INSERT INTO users (id, name, email, password, role, cohort, microsoft_oid, auth_provider, created_at)
         VALUES (?, ?, ?, '', 'teacher', ?, ?, 'microsoft', ?)`,
        [id, verifiedName, verifiedEmail, cohort, verifiedOid || `ms-${id}`, createdAt]
      );
    }
  } else {
    if (existingUser) {
      const updatedCohort = existingUser.cohort || payload.cohort?.trim() || "";
      await dbRun(
        `UPDATE users
         SET role = 'student',
             name = ?,
             cohort = ?,
             microsoft_oid = COALESCE(NULLIF(?, ''), microsoft_oid),
             auth_provider = CASE WHEN auth_provider = 'google' THEN 'hybrid' ELSE 'microsoft' END
         WHERE id = ?`,
        [verifiedName, updatedCohort, verifiedOid, existingUser.id]
      );
    } else {
      const id = `stu-${crypto2.randomUUID().slice(0, 8)}`;
      const createdAt = (/* @__PURE__ */ new Date()).toISOString();
      const cohort = payload.cohort?.trim() || "";
      await dbRun(
        `INSERT INTO users (id, name, email, password, role, cohort, microsoft_oid, auth_provider, created_at)
         VALUES (?, ?, ?, '', 'student', ?, ?, 'microsoft', ?)`,
        [id, verifiedName, verifiedEmail, cohort, verifiedOid || `ms-${id}`, createdAt]
      );
    }
  }
  return dbGet(
    `SELECT
       id, name, email, role, cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE LOWER(email) = ?`,
    [verifiedEmail]
  );
}
async function verifyGoogleAccessToken(accessToken) {
  const response = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });
  if (!response.ok) {
    throw createDbHttpError(
      "Google rechaz\xF3 el token de acceso. Autenticaci\xF3n no v\xE1lida.",
      401
    );
  }
  const profile = await response.json();
  return {
    googleId: profile.sub || "",
    name: profile.name || profile.given_name || "",
    email: (profile.email || "").toLowerCase()
  };
}
async function authenticateGoogleUser(payload) {
  await ensureDbReady();
  const enforceProd = isProdAuthEnforced();
  if (enforceProd && !payload.accessToken) {
    throw createDbHttpError(
      "Se requiere un token de acceso OAuth v\xE1lido.",
      401,
      "TOKEN_REQUIRED"
    );
  }
  let verifiedEmail = (payload.email || "").trim().toLowerCase();
  let verifiedName = (payload.name || "").trim();
  let verifiedGoogleId = payload.googleId || "";
  if (payload.accessToken) {
    try {
      const gProfile = await verifyGoogleAccessToken(payload.accessToken);
      verifiedEmail = gProfile.email || verifiedEmail;
      verifiedName = gProfile.name || verifiedName;
      verifiedGoogleId = gProfile.googleId || verifiedGoogleId;
    } catch (e) {
      if (enforceProd || !verifiedEmail) throw e;
    }
  } else if (payload.idToken) {
    const claims = decodeJwtPayload(payload.idToken);
    if (claims) {
      verifiedEmail = (claims.email || verifiedEmail).trim().toLowerCase();
      verifiedName = (claims.name || verifiedName).trim();
      verifiedGoogleId = claims.sub || verifiedGoogleId;
    }
  }
  if (!verifiedEmail || !verifiedEmail.includes("@")) {
    throw createDbHttpError("Google no devolvi\xF3 un correo v\xE1lido.", 400);
  }
  if (!verifiedName) {
    verifiedName = verifiedEmail.split("@")[0].replace(/[._]/g, " ");
  }
  const domainCheck = isEmailDomainAllowed(verifiedEmail);
  if (!domainCheck.allowed) {
    throw createDbHttpError(
      `El correo ${verifiedEmail} no pertenece a los dominios autorizados (${domainCheck.allowedList.map((d) => `@${d}`).join(", ")}).`,
      403
    );
  }
  const existingUser = await dbGet(
    `SELECT
       id, name, email, role, cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE LOWER(email) = ?`,
    [verifiedEmail]
  );
  if (existingUser) {
    const updatedCohort = existingUser.cohort || payload.cohort?.trim() || "";
    await dbRun(
      `UPDATE users
       SET role = 'student',
           name = ?,
           cohort = ?,
           google_id = COALESCE(NULLIF(?, ''), google_id),
           auth_provider = CASE WHEN auth_provider = 'microsoft' THEN 'hybrid' ELSE 'google' END
       WHERE id = ?`,
      [verifiedName, updatedCohort, verifiedGoogleId, existingUser.id]
    );
  } else {
    const id = `stu-${crypto2.randomUUID().slice(0, 8)}`;
    const createdAt = (/* @__PURE__ */ new Date()).toISOString();
    const cohort = payload.cohort?.trim() || "";
    await dbRun(
      `INSERT INTO users (id, name, email, password, role, cohort, google_id, auth_provider, created_at)
       VALUES (?, ?, ?, '', 'student', ?, ?, 'google', ?)`,
      [id, verifiedName, verifiedEmail, cohort, verifiedGoogleId || `goog-${id}`, createdAt]
    );
  }
  return dbGet(
    `SELECT
       id, name, email, role, cohort,
       microsoft_oid as microsoftOid,
       google_id as googleId,
       auth_provider as authProvider,
       terms_version as termsVersion,
       created_at as createdAt
     FROM users
     WHERE LOWER(email) = ?`,
    [verifiedEmail]
  );
}
async function getAllStudyMaterials() {
  await ensureDbReady();
  return dbAll(
    `SELECT
       id,
       title,
       section,
       category,
       summary,
       content,
       reading_time_minutes as readingTimeMinutes,
       author_id as authorId,
       author_name as authorName,
       attachment_name as attachmentName,
       attachment_mime as attachmentMime,
       attachment_size as attachmentSize,
       attachment_url as attachmentUrl,
       created_at as createdAt
     FROM study_materials
     ORDER BY datetime(created_at) DESC`
  );
}
async function getUploadedFileFromDb(filename) {
  await ensureDbReady();
  const row = await dbGet(
    `SELECT mime_type as mimeType, size, data_base64 as dataBase64
     FROM uploaded_files
     WHERE filename = ?`,
    [filename]
  );
  if (!row || !row.dataBase64) return null;
  const buffer = Buffer.from(row.dataBase64, "base64");
  return {
    mimeType: row.mimeType || "application/octet-stream",
    size: Number(row.size) || buffer.length,
    buffer
  };
}
async function removeStoredAttachmentByUrl(attachmentUrl) {
  if (!attachmentUrl || !attachmentUrl.startsWith("/api/uploads/")) return;
  const raw = attachmentUrl.replace("/api/uploads/", "").trim();
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  const filename = path2.basename(decoded).trim();
  if (!filename || filename === "." || filename === "..") return;
  await dbRun("DELETE FROM uploaded_files WHERE filename = ?", [filename]);
  try {
    const filePath = path2.join(UPLOADS_DIR, filename);
    if (fs2.existsSync(filePath)) {
      fs2.unlinkSync(filePath);
    }
  } catch {
  }
}
async function saveBase64AttachmentIfPresent(payload) {
  if (payload.attachmentDataBase64 && payload.attachmentName) {
    const safeName = payload.attachmentName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uniqueFileName = `${Date.now()}-${crypto2.randomUUID().slice(0, 6)}-${safeName}`;
    const base64Clean = payload.attachmentDataBase64.includes("base64,") ? payload.attachmentDataBase64.split("base64,")[1] : payload.attachmentDataBase64;
    const buffer = Buffer.from(base64Clean, "base64");
    const mimeType = payload.attachmentMime || "application/octet-stream";
    const byteSize = payload.attachmentSize || buffer.length;
    try {
      const filePath = path2.join(UPLOADS_DIR, uniqueFileName);
      fs2.writeFileSync(filePath, buffer);
    } catch {
    }
    await dbRun(
      `INSERT OR REPLACE INTO uploaded_files (filename, mime_type, size, data_base64, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [uniqueFileName, mimeType, byteSize, base64Clean, (/* @__PURE__ */ new Date()).toISOString()]
    );
    return {
      attachmentName: payload.attachmentName,
      attachmentMime: mimeType,
      attachmentSize: byteSize,
      attachmentUrl: `/api/uploads/${encodeURIComponent(uniqueFileName)}`
    };
  }
  return {
    attachmentName: payload.attachmentName ?? null,
    attachmentMime: payload.attachmentMime ?? null,
    attachmentSize: payload.attachmentSize ?? null,
    attachmentUrl: payload.attachmentUrl ?? null
  };
}
async function createStudyMaterial(payload) {
  await ensureDbReady();
  const id = `mat-${crypto2.randomUUID().slice(0, 8)}`;
  const createdAt = (/* @__PURE__ */ new Date()).toISOString();
  const att = await saveBase64AttachmentIfPresent(payload);
  await dbRun(
    `INSERT INTO study_materials (
       id, title, section, category, summary, content,
       reading_time_minutes, author_id, author_name,
       attachment_name, attachment_mime, attachment_size, attachment_url,
       created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      payload.title.trim(),
      payload.section,
      payload.category.trim(),
      payload.summary.trim(),
      payload.content.trim(),
      Number(payload.readingTimeMinutes) || 5,
      payload.authorId,
      payload.authorName,
      att.attachmentName,
      att.attachmentMime,
      att.attachmentSize,
      att.attachmentUrl,
      createdAt
    ]
  );
  const all = await getAllStudyMaterials();
  return all.find((m) => m.id === id);
}
async function updateStudyMaterial(id, payload) {
  await ensureDbReady();
  const allBefore = await getAllStudyMaterials();
  const existing = allBefore.find((m) => m.id === id);
  let att = {
    attachmentName: existing?.attachmentName ?? null,
    attachmentMime: existing?.attachmentMime ?? null,
    attachmentSize: existing?.attachmentSize ?? null,
    attachmentUrl: existing?.attachmentUrl ?? null
  };
  if (payload.removeAttachment) {
    await removeStoredAttachmentByUrl(existing?.attachmentUrl);
    att = {
      attachmentName: null,
      attachmentMime: null,
      attachmentSize: null,
      attachmentUrl: null
    };
  } else if (payload.attachmentDataBase64 && payload.attachmentName) {
    att = await saveBase64AttachmentIfPresent(payload);
    if (existing?.attachmentUrl && existing.attachmentUrl !== att.attachmentUrl) {
      await removeStoredAttachmentByUrl(existing.attachmentUrl);
    }
  }
  await dbRun(
    `UPDATE study_materials
     SET title = ?,
         section = ?,
         category = ?,
         summary = ?,
         content = ?,
         reading_time_minutes = ?,
         attachment_name = ?,
         attachment_mime = ?,
         attachment_size = ?,
         attachment_url = ?
     WHERE id = ?`,
    [
      payload.title.trim(),
      payload.section,
      payload.category.trim(),
      payload.summary.trim(),
      payload.content.trim(),
      Number(payload.readingTimeMinutes) || 5,
      att.attachmentName,
      att.attachmentMime,
      att.attachmentSize,
      att.attachmentUrl,
      id
    ]
  );
  const allAfter = await getAllStudyMaterials();
  return allAfter.find((m) => m.id === id);
}
async function deleteStudyMaterial(id) {
  await ensureDbReady();
  const existing = await dbGet(
    "SELECT attachment_url as attachmentUrl FROM study_materials WHERE id = ?",
    [id]
  );
  await removeStoredAttachmentByUrl(existing?.attachmentUrl);
  await dbRun("DELETE FROM study_materials WHERE id = ?", [id]);
  return { deletedId: id };
}
var ATTEMPT_SELECT_SQL = `
  SELECT
    t.id,
    t.user_id as userId,
    u.name as userName,
    u.email as userEmail,
    u.cohort as userCohort,
    t.mode,
    t.mode_title as modeTitle,
    t.reading_correct as readingCorrect,
    t.reading_total as readingTotal,
    t.math_correct as mathCorrect,
    t.math_total as mathTotal,
    t.total_correct as totalCorrect,
    t.total_questions as totalQuestions,
    t.percentage,
    t.scaled_score as scaledScore,
    t.duration_seconds as durationSeconds,
    t.answers_json as answersJson,
    t.completed_at as completedAt
  FROM test_attempts t
  JOIN users u ON u.id = t.user_id
`;
function mapAttemptRow(row) {
  const { answersJson, ...rest } = row;
  let answers = {};
  try {
    answers = JSON.parse(answersJson || "{}");
  } catch {
    answers = {};
  }
  return {
    ...rest,
    answers
  };
}
async function getAllTestAttempts(userId) {
  await ensureDbReady();
  const rows = userId ? await dbAll(
    `${ATTEMPT_SELECT_SQL} WHERE t.user_id = ? ORDER BY datetime(t.completed_at) DESC`,
    [userId]
  ) : await dbAll(`${ATTEMPT_SELECT_SQL} ORDER BY datetime(t.completed_at) DESC`);
  return rows.map(mapAttemptRow);
}
async function getTestAttemptById(attemptId) {
  await ensureDbReady();
  const row = await dbGet(
    `${ATTEMPT_SELECT_SQL} WHERE t.id = ? LIMIT 1`,
    [attemptId]
  );
  return row ? mapAttemptRow(row) : null;
}
var serverQuestionsMap = simulacroPaa_default.preguntas;
function normalizeOpenAnswer(text) {
  return text.trim().replace(/\s+/g, "").replace(",", ".");
}
function parseOpenNumericValue(text) {
  const t = normalizeOpenAnswer(text);
  if (!t || t.length > 4 || t.startsWith("/") || t.startsWith("-")) return null;
  if (!/^[0-9./]+$/.test(t)) return null;
  const fraction = t.match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    return denominator === 0 ? null : Number(fraction[1]) / denominator;
  }
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}
function isServerAnswerCorrect(q, answer) {
  if (!answer) return false;
  if (q.tipo === "opcion") return answer === q.clave;
  const accepted = q.aceptadas?.length ? q.aceptadas : [q.clave];
  const r = normalizeOpenAnswer(answer);
  if (accepted.some((a) => normalizeOpenAnswer(a) === r)) return true;
  const v = parseOpenNumericValue(answer);
  return v !== null && accepted.some((a) => {
    const va = parseOpenNumericValue(a);
    return va !== null && Math.abs(va - v) < 1e-3;
  });
}
function scaleAreaScore(correct, total) {
  if (total <= 0) return 200;
  return Math.round(200 + correct / total * 600);
}
function gradeAttemptAuthoritatively(payload) {
  const answers = payload.answers ?? {};
  let questionIds = null;
  if (payload.mode === "simulacro") {
    questionIds = Object.keys(serverQuestionsMap);
  } else {
    const codeMatch = payload.modeTitle.match(/^Sprint ([A-Z]-\d{2}):/);
    const sprint = codeMatch ? SPRINTS_CATALOG.find((s) => s.code === codeMatch[1]) : void 0;
    if (sprint) {
      questionIds = sprint.questionIds;
    }
  }
  if (!questionIds) {
    return {
      readingCorrect: payload.readingCorrect,
      readingTotal: payload.readingTotal,
      mathCorrect: payload.mathCorrect,
      mathTotal: payload.mathTotal,
      totalCorrect: payload.totalCorrect,
      totalQuestions: payload.totalQuestions,
      percentage: payload.percentage,
      scaledScore: payload.scaledScore
    };
  }
  const questions = questionIds.map((id) => serverQuestionsMap[id]).filter((q) => Boolean(q));
  const lectura = questions.filter((q) => q.parte !== "matematicas");
  const mate = questions.filter((q) => q.parte === "matematicas");
  const readingCorrect = lectura.filter((q) => isServerAnswerCorrect(q, answers[q.id])).length;
  const mathCorrect = mate.filter((q) => isServerAnswerCorrect(q, answers[q.id])).length;
  const readingTotal = lectura.length;
  const mathTotal = mate.length;
  const totalCorrect = readingCorrect + mathCorrect;
  const totalQuestions = questions.length;
  const percentage = totalQuestions > 0 ? Math.round(totalCorrect / totalQuestions * 100) : 0;
  const lecturaEscala = readingTotal ? scaleAreaScore(readingCorrect, readingTotal) : 0;
  const mateEscala = mathTotal ? scaleAreaScore(mathCorrect, mathTotal) : 0;
  const scaledScore = payload.mode === "simulacro" ? lecturaEscala + mateEscala : lecturaEscala || mateEscala;
  return {
    readingCorrect,
    readingTotal,
    mathCorrect,
    mathTotal,
    totalCorrect,
    totalQuestions,
    percentage,
    scaledScore
  };
}
async function createTestAttempt(payload) {
  await ensureDbReady();
  const id = `att-${crypto2.randomUUID().slice(0, 8)}`;
  const completedAt = (/* @__PURE__ */ new Date()).toISOString();
  const graded = gradeAttemptAuthoritatively(payload);
  await dbRun(
    `INSERT INTO test_attempts (
       id, user_id, mode, mode_title,
       reading_correct, reading_total, math_correct, math_total,
       total_correct, total_questions, percentage, scaled_score,
       duration_seconds, answers_json, completed_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      payload.userId,
      payload.mode,
      payload.modeTitle,
      graded.readingCorrect,
      graded.readingTotal,
      graded.mathCorrect,
      graded.mathTotal,
      graded.totalCorrect,
      graded.totalQuestions,
      graded.percentage,
      graded.scaledScore,
      payload.durationSeconds,
      JSON.stringify(payload.answers ?? {}),
      completedAt
    ]
  );
  const all = await getAllTestAttempts(payload.userId);
  return all.find((item) => item.id === id);
}
async function consumeRateLimit(key, limit, windowMs) {
  await ensureDbReady();
  const now = Date.now();
  const nextReset = now + windowMs;
  const row = await dbGet(
    `INSERT INTO rate_limits (key, count, reset_at)
     VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
       reset_at = CASE WHEN rate_limits.reset_at <= ? THEN ? ELSE rate_limits.reset_at END
     RETURNING count, reset_at as resetAt`,
    [key, nextReset, now, now, nextReset]
  );
  const count = Number(row?.count ?? 1);
  const resetAt = Number(row?.resetAt ?? nextReset);
  const allowed = count <= limit;
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1e3));
  if (Math.random() < 0.05) {
    void dbRun(`DELETE FROM rate_limits WHERE reset_at <= ?`, [now]).catch(() => {
    });
  }
  return { allowed, count, retryAfterSeconds };
}
async function deleteStudentAccount(userId) {
  await ensureDbReady();
  const user = await getUserById(userId);
  if (!user || user.role !== "student") return false;
  await dbBatch([
    { sql: `DELETE FROM test_attempts WHERE user_id = ?`, args: [userId] },
    { sql: `DELETE FROM users WHERE id = ? AND role = 'student'`, args: [userId] }
  ]);
  return true;
}
async function exportUserData(userId) {
  await ensureDbReady();
  const usuario = await getUserById(userId);
  if (!usuario) return null;
  const aceptacion = await dbGet(
    `SELECT terms_accepted_at as fecha, terms_age as edad FROM users WHERE id = ?`,
    [userId]
  );
  return {
    generado: (/* @__PURE__ */ new Date()).toISOString(),
    usuario,
    terminos: {
      version: usuario.termsVersion ?? null,
      aceptadosEl: aceptacion?.fecha ?? null,
      edadDeclarada: aceptacion?.edad ?? null
    },
    intentos: await getAllTestAttempts(userId)
  };
}
var DIAS_SIN_ACEPTAR = 7;
async function purgeExpiredStudents(ahora = /* @__PURE__ */ new Date()) {
  await ensureDbReady();
  const limite = new Date(ahora);
  limite.setUTCMonth(limite.getUTCMonth() - MESES_DE_CONSERVACION);
  const sinAceptar = new Date(ahora.getTime() - DIAS_SIN_ACEPTAR * 864e5);
  const vencidos = await dbAll(
    `SELECT id FROM users WHERE role = 'student' AND (
       datetime(created_at) < datetime(?)
       OR (terms_version IS NULL AND datetime(created_at) < datetime(?) AND datetime(created_at) >= datetime(?))
     )`,
    [limite.toISOString(), sinAceptar.toISOString(), INICIO_DEL_CONSENTIMIENTO]
  );
  if (vencidos.length === 0) return 0;
  const CHUNK_SIZE = 100;
  for (let i = 0; i < vencidos.length; i += CHUNK_SIZE) {
    const ids2 = vencidos.slice(i, i + CHUNK_SIZE).map((v) => v.id);
    const placeholders = ids2.map(() => "?").join(",");
    await dbBatch([
      { sql: `DELETE FROM test_attempts WHERE user_id IN (${placeholders})`, args: ids2 },
      { sql: `DELETE FROM users WHERE id IN (${placeholders}) AND role = 'student'`, args: ids2 }
    ]);
  }
  return vencidos.length;
}

// src/estado/puntaje.ts
var NIVELES = [
  { id: "emergente", nombre: "Emergente", desde: 400, hasta: 799 },
  { id: "desarrollo", nombre: "En desarrollo", desde: 800, hasta: 1099 },
  { id: "satisfactorio", nombre: "Satisfactorio", desde: 1100, hasta: 1299 },
  { id: "competente", nombre: "Competente", desde: 1300, hasta: 1600 }
];
var PUNTAJE_MAXIMO = 1600;
function escalaArea(correctas, total) {
  if (total <= 0) return 200;
  return Math.round(200 + correctas / total * 600);
}
function nivelDe(puntaje) {
  return NIVELES.find((n) => puntaje <= n.hasta) ?? NIVELES[NIVELES.length - 1];
}
function puntajeDeIntento(intento) {
  if (intento.mode === "simulacro") return { puntaje: intento.scaledScore, estimado: false };
  return { puntaje: Math.min(PUNTAJE_MAXIMO, intento.scaledScore * 2), estimado: true };
}
var contestadas = (respuestas) => Object.values(respuestas ?? {}).filter((r) => r !== void 0 && r !== null && String(r).trim() !== "").length;
var NIVEL_NINGUNO = "A\xFAn sin nivel";
function nombreNivelDeIntento(intento) {
  if (contestadas(intento.answers) === 0) return NIVEL_NINGUNO;
  return nivelDe(puntajeDeIntento(intento).puntaje).nombre;
}

// server/xlsx.ts
import { deflateRawSync } from "node:zlib";
var textEncoder = new TextEncoder();
var CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 3988292384 ^ c >>> 1 : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();
function crc32(bytes) {
  let crc = 4294967295;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 255] ^ crc >>> 8;
  }
  return (crc ^ 4294967295) >>> 0;
}
function getDosTimestamp(date) {
  const year = Math.max(1980, date.getFullYear());
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);
  const dosTime = (hours & 31) << 11 | (minutes & 63) << 5 | seconds & 31;
  const dosDate = (year - 1980 & 127) << 9 | (month & 15) << 5 | day & 31;
  return { dosTime, dosDate };
}
function buildZipBuffer(entries) {
  const { dosTime, dosDate } = getDosTimestamp(/* @__PURE__ */ new Date());
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBytes = textEncoder.encode(entry.name);
    const rawBytes = textEncoder.encode(entry.content);
    const compressedBytes = deflateRawSync(rawBytes);
    const checksum = crc32(rawBytes);
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 67324752, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 2048, true);
    lv.setUint16(8, 8, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, compressedBytes.length, true);
    lv.setUint32(22, rawBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);
    localChunks.push(localHeader, compressedBytes);
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 33639248, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 2048, true);
    cv.setUint16(10, 8, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, compressedBytes.length, true);
    cv.setUint32(24, rawBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);
    centralChunks.push(centralHeader);
    offset += localHeader.length + compressedBytes.length;
  }
  let centralSize = 0;
  for (const chunk of centralChunks) centralSize += chunk.length;
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 101010256, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);
  return Buffer.concat([...localChunks, ...centralChunks, eocd]);
}
function stripIllegalXmlChars(value) {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const valid = code === 9 || code === 10 || code === 13 || code >= 32 && code !== 127;
    if (valid) out += value[i];
  }
  return out;
}
function escapeXml(value) {
  return stripIllegalXmlChars(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function sanitizeExcelFormula(value) {
  if (!value) return "";
  const first = value[0];
  if (first === "=" || first === "+" || first === "-" || first === "@" || first === "	" || first === "\r") {
    return `'${value}`;
  }
  return value;
}
function sanitizeSheetName(raw) {
  const cleaned = stripIllegalXmlChars(raw).replace(/[\\/*?:[\]]/g, " ").replace(/\s+/g, " ").trim();
  const sliced = cleaned.slice(0, 31).trim();
  return sliced || "Datos";
}
function toExcelColName(zeroBasedIndex) {
  let n = zeroBasedIndex + 1;
  let col = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}
function formatCellXml(ref, value, styleIndex, isDataCell) {
  if (value === null || value === void 0 || value === "") {
    return `<c r="${ref}" s="${styleIndex}"/>`;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return `<c r="${ref}" s="${styleIndex}" t="n"><v>${value}</v></c>`;
  }
  const rawStr = String(value);
  const safeStr = isDataCell ? sanitizeExcelFormula(rawStr) : rawStr;
  return `<c r="${ref}" s="${styleIndex}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(
    safeStr
  )}</t></is></c>`;
}
function computeColumnWidths(columns, rows) {
  return columns.map((col, colIdx) => {
    let maxLen = col.header.length;
    for (const row of rows) {
      const cell = row[colIdx];
      if (cell !== null && cell !== void 0) {
        const len = String(cell).length;
        if (len > maxLen) maxLen = len;
      }
    }
    const autoWidth = Math.min(48, Math.max(12, maxLen + 4));
    return col.width ?? autoWidth;
  });
}
function buildWorksheetXml(columns, rows) {
  const colCount = Math.max(1, columns.length);
  const lastCol = toExcelColName(colCount - 1);
  const lastRow = rows.length + 1;
  const dimensionRef = `A1:${lastCol}${lastRow}`;
  const widths = computeColumnWidths(columns, rows);
  const colsXml = widths.map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`).join("");
  const headerCells = columns.map((col, colIdx) => formatCellXml(`${toExcelColName(colIdx)}1`, col.header, 1, false)).join("");
  const headerRowXml = `<row r="1" ht="24" customHeight="1">${headerCells}</row>`;
  const bodyRowsXml = rows.map((row, rowOffset) => {
    const rowNum = rowOffset + 2;
    const cellsXml = columns.map(
      (_, colIdx) => formatCellXml(`${toExcelColName(colIdx)}${rowNum}`, row[colIdx], 0, true)
    ).join("");
    return `<row r="${rowNum}">${cellsXml}</row>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="${dimensionRef}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/><cols>${colsXml}</cols><sheetData>${headerRowXml}${bodyRowsXml}</sheetData><autoFilter ref="A1:${lastCol}1"/></worksheet>`;
}
var CONTENT_TYPES_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>';
var ROOT_RELS_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
var WORKBOOK_RELS_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
var STYLES_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><color rgb="FF111111"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF111111"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF5F7FA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FF111111"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf></cellXfs></styleSheet>';
function buildWorkbookXml(sheetName) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(sanitizeSheetName(sheetName))}" sheetId="1" r:id="rId1"/></sheets></workbook>`;
}
function buildXlsxBuffer(options) {
  return buildZipBuffer([
    { name: "[Content_Types].xml", content: CONTENT_TYPES_XML },
    { name: "_rels/.rels", content: ROOT_RELS_XML },
    { name: "xl/workbook.xml", content: buildWorkbookXml(options.sheetName) },
    { name: "xl/_rels/workbook.xml.rels", content: WORKBOOK_RELS_XML },
    { name: "xl/styles.xml", content: STYLES_XML },
    {
      name: "xl/worksheets/sheet1.xml",
      content: buildWorksheetXml(options.columns, options.rows)
    }
  ]);
}

// server/exportExcel.ts
var SV_DATE_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/El_Salvador",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
});
function extractDateParts(date) {
  const parts = {};
  for (const part of SV_DATE_PARTS.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  return parts;
}
function formatDateYmd(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const p = extractDateParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}
function formatDateTimeYmdHm(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const p = extractDateParts(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}
function exportDateStamp(now = /* @__PURE__ */ new Date()) {
  const p = extractDateParts(now);
  return `${p.year}-${p.month}-${p.day}`;
}
function matchesLevelFilter(score, nivel) {
  if (!nivel || nivel === "all") return true;
  if (score === null) return nivel === "sin";
  return nivelDe(score).id === nivel;
}
function buildStudentsWorkbook(users, attempts, filters = {}) {
  const texto = (filters.q ?? "").trim().toLowerCase();
  const ciclo = (filters.ciclo ?? "all").trim() || "all";
  const nivel = (filters.nivel ?? "all").trim() || "all";
  const attemptsByUser = /* @__PURE__ */ new Map();
  for (const attempt of attempts) {
    const list = attemptsByUser.get(attempt.userId) ?? [];
    list.push(attempt);
    attemptsByUser.set(attempt.userId, list);
  }
  const summaries = users.filter((u) => u.role === "student").sort((a, b) => a.name.localeCompare(b.name, "es")).map((student) => {
    const studentAttempts = (attemptsByUser.get(student.id) ?? []).sort(
      (a, b) => b.completedAt.localeCompare(a.completedAt)
    );
    const simulacros = studentAttempts.filter(
      (a) => a.mode === "simulacro" && contestadas(a.answers) > 0
    );
    const latestSimulacro = simulacros[0];
    const puntaje = latestSimulacro ? latestSimulacro.scaledScore : null;
    const lectura = latestSimulacro && latestSimulacro.readingTotal ? escalaArea(latestSimulacro.readingCorrect, latestSimulacro.readingTotal) : null;
    const matematicas = latestSimulacro && latestSimulacro.mathTotal ? escalaArea(latestSimulacro.mathCorrect, latestSimulacro.mathTotal) : null;
    return {
      student,
      attemptsCount: studentAttempts.length,
      puntaje,
      lectura,
      matematicas,
      lastAttemptAt: studentAttempts[0]?.completedAt ?? null
    };
  });
  const filtered = summaries.filter(({ student, puntaje }) => {
    if (texto && !student.name.toLowerCase().includes(texto) && !student.email.toLowerCase().includes(texto)) {
      return false;
    }
    if (ciclo !== "all") {
      const hasCohort = Boolean(student.cohort && student.cohort.trim() !== "");
      if (ciclo === "sin-ciclo") {
        if (hasCohort) return false;
      } else if (student.cohort !== ciclo) {
        return false;
      }
    }
    return matchesLevelFilter(puntaje, nivel);
  });
  const rows = filtered.map(
    ({ student, attemptsCount, puntaje, lectura, matematicas, lastAttemptAt }) => [
      student.name,
      student.email,
      student.cohort && student.cohort.trim() !== "" ? student.cohort : "Sin ciclo",
      "Sin definir",
      puntaje !== null ? puntaje : "Sin simulacro",
      puntaje !== null ? nivelDe(puntaje).nombre : "Sin simulacro",
      attemptsCount,
      lectura !== null ? lectura : "Sin dato",
      matematicas !== null ? matematicas : "Sin dato",
      lastAttemptAt ? formatDateYmd(lastAttemptAt) : "Sin pruebas"
    ]
  );
  return buildXlsxBuffer({
    sheetName: "Estudiantes",
    columns: [
      { header: "Nombre", width: 28 },
      { header: "Correo", width: 34 },
      { header: "Ciclo", width: 18 },
      { header: "Carrera", width: 16 },
      { header: "\xDAltimo puntaje", width: 16 },
      { header: "Nivel", width: 16 },
      { header: "N\xFAmero de intentos", width: 20 },
      { header: "Lectura y Redacci\xF3n", width: 20 },
      { header: "Matem\xE1ticas", width: 15 },
      { header: "\xDAltima actividad", width: 18 }
    ],
    rows
  });
}
function buildAttemptsWorkbook(attempts, filters = {}) {
  const texto = (filters.q ?? "").trim().toLowerCase();
  const prueba = (filters.prueba ?? "all").trim() || "all";
  const nivel = (filters.nivel ?? "all").trim() || "all";
  const ordered = [...attempts].sort(
    (a, b) => b.completedAt.localeCompare(a.completedAt)
  );
  const filtered = ordered.filter((a) => {
    if (texto && !a.userName.toLowerCase().includes(texto) && !a.userEmail.toLowerCase().includes(texto)) {
      return false;
    }
    if (prueba.startsWith("code:")) {
      if (!a.modeTitle.startsWith(prueba.slice(5))) return false;
    } else if (prueba !== "all" && a.mode !== prueba) {
      return false;
    }
    const levelScore = contestadas(a.answers) === 0 ? null : puntajeDeIntento(a).puntaje;
    return matchesLevelFilter(levelScore, nivel);
  });
  const rows = filtered.map((a) => {
    const answered = contestadas(a.answers);
    const tipo = a.mode === "simulacro" ? "Simulacro completo" : "Sprint";
    const scoreCell = a.mode !== "simulacro" ? "Solo en simulacro" : answered > 0 ? a.scaledScore : "Sin respuestas";
    return [
      a.userName,
      a.userEmail,
      a.userCohort && a.userCohort.trim() !== "" ? a.userCohort : "Sin ciclo",
      a.modeTitle,
      tipo,
      formatDateTimeYmdHm(a.completedAt),
      `${a.totalCorrect}/${a.totalQuestions}`,
      scoreCell,
      nombreNivelDeIntento(a),
      Math.round(a.durationSeconds / 60 * 10) / 10
    ];
  });
  return buildXlsxBuffer({
    sheetName: "Intentos",
    columns: [
      { header: "Estudiante", width: 28 },
      { header: "Correo", width: 34 },
      { header: "Ciclo", width: 18 },
      { header: "Prueba", width: 34 },
      { header: "Tipo", width: 20 },
      { header: "Fecha", width: 18 },
      { header: "Correctas", width: 14 },
      { header: "Puntaje", width: 18 },
      { header: "Nivel", width: 18 },
      { header: "Duraci\xF3n (min)", width: 16 }
    ],
    rows
  });
}

// server/apiPlugin.ts
function createApiError(message, statusCode, code) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (code) err.code = code;
  return err;
}
function matchesBearerSecret(authHeader, secret) {
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(authHeader, "utf-8");
  const b = Buffer.from(expected, "utf-8");
  if (a.length !== b.length) return false;
  return crypto3.timingSafeEqual(a, b);
}
function readJsonBody(req) {
  if (req.body !== void 0 && req.body !== null) {
    if (typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
      return Promise.resolve(req.body);
    }
    if (typeof req.body === "string") {
      try {
        return Promise.resolve(req.body.trim() ? JSON.parse(req.body) : {});
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        return Promise.reject(
          createApiError(`Formato JSON inv\xE1lido en el cuerpo de la petici\xF3n: ${msg}`, 400, "INVALID_JSON_BODY")
        );
      }
    }
    if (Buffer.isBuffer(req.body)) {
      try {
        return Promise.resolve(JSON.parse(req.body.toString("utf-8")));
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        return Promise.reject(
          createApiError(`Formato JSON inv\xE1lido en el cuerpo de la petici\xF3n: ${msg}`, 400, "INVALID_JSON_BODY")
        );
      }
    }
  }
  if (req.readableEnded) {
    return Promise.resolve({});
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on?.("data", (chunk) => {
      if (Buffer.isBuffer(chunk)) {
        chunks.push(chunk);
      } else if (chunk instanceof Uint8Array) {
        chunks.push(Buffer.from(chunk));
      } else if (typeof chunk === "string") {
        chunks.push(Buffer.from(chunk, "utf-8"));
      }
    });
    req.on?.("end", () => {
      if (chunks.length === 0) return resolve({});
      try {
        const raw = Buffer.concat(chunks).toString("utf-8");
        resolve(raw.trim() ? JSON.parse(raw) : {});
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        reject(
          createApiError(`Formato JSON inv\xE1lido en el cuerpo de la petici\xF3n: ${msg}`, 400, "INVALID_JSON_BODY")
        );
      }
    });
    req.on?.("error", (err) => {
      reject(err instanceof Error ? err : new Error(String(err)));
    });
  });
}
function sendJson(res, statusCode, payload) {
  if (res.writableEnded) return;
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}
function sendExcelBuffer(res, filename, buffer) {
  if (res.writableEnded) return;
  res.statusCode = 200;
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Content-Length", buffer.length);
  res.setHeader("Cache-Control", "no-store");
  res.end(buffer);
}
function getQueryParam(req, urlObj, key) {
  const raw = req.query?.[key];
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw) && typeof raw[0] === "string") return raw[0];
  return urlObj.searchParams.get(key) || "";
}
function getHeaderString(req, key) {
  const val = req.headers?.[key];
  if (typeof val === "string") return val;
  if (Array.isArray(val) && typeof val[0] === "string") return val[0];
  return "";
}
function getClientIp(req) {
  const forwarded = getHeaderString(req, "x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = getHeaderString(req, "x-real-ip").trim();
  if (realIp) return realIp;
  const remote = req.socket?.remoteAddress?.trim();
  return remote || "unknown";
}
function normalizeOrigin(origin) {
  return origin.trim().replace(/\/+$/, "");
}
function getAllowedOrigins(prodEnforced) {
  const allowed = /* @__PURE__ */ new Set();
  const rawList = process.env.ALLOWED_ORIGINS || "";
  for (const item of rawList.split(",")) {
    const clean = normalizeOrigin(item);
    if (clean) allowed.add(clean);
  }
  const siteUrl = process.env.VITE_SITIO_URL ? normalizeOrigin(process.env.VITE_SITIO_URL) : "";
  if (siteUrl) allowed.add(siteUrl);
  const prodUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prodUrl) allowed.add(normalizeOrigin(`https://${prodUrl}`));
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) allowed.add(normalizeOrigin(`https://${vercelUrl}`));
  if (!prodEnforced) {
    allowed.add("http://localhost:5173");
    allowed.add("http://localhost:5174");
  }
  return allowed;
}
function getMimeTypeByExtension(filename) {
  const ext = path3.extname(filename).toLowerCase();
  const map = {
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".ppt": "application/vnd.ms-powerpoint",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".csv": "text/csv; charset=utf-8",
    ".txt": "text/plain; charset=utf-8"
  };
  return map[ext] || "application/octet-stream";
}
function isInlinePreviewableMime(mime) {
  const normalized = mime.split(";")[0].trim().toLowerCase();
  return normalized === "application/pdf" || normalized.startsWith("image/") && normalized !== "image/svg+xml";
}
function applyApiSecurityHeaders(res, pathname, prodEnforced) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (prodEnforced) {
    res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  }
  if (pathname.startsWith("/api/uploads/")) {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; img-src 'self'; object-src 'self'; frame-ancestors 'self'"
    );
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
  } else {
    res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    res.setHeader("X-Frame-Options", "DENY");
  }
}
var MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;
var MAX_ATTACHMENT_BASE64_CHARS = 43e5;
function isAttachmentTooLarge(body) {
  const size = Number(body.attachmentSize) || 0;
  const base64Len = typeof body.attachmentDataBase64 === "string" ? body.attachmentDataBase64.length : 0;
  return size > MAX_ATTACHMENT_BYTES || base64Len > MAX_ATTACHMENT_BASE64_CHARS;
}
var ultimaRevisionPurga = 0;
async function handleApiRequest(req, res) {
  const urlObj = new URL(req.url || "/", "http://localhost");
  const queryParam = req.query?.__pathname;
  const queryPathname = typeof queryParam === "string" && queryParam || Array.isArray(queryParam) && typeof queryParam[0] === "string" && queryParam[0] || urlObj.searchParams.get("__pathname");
  const catchAllParam = req.query?.path;
  const catchAllPath = Array.isArray(catchAllParam) ? catchAllParam.join("/") : typeof catchAllParam === "string" ? catchAllParam : "";
  const catchAllPathname = catchAllPath ? catchAllPath.startsWith("/api") ? catchAllPath : "/api/" + (catchAllPath.startsWith("/") ? catchAllPath.slice(1) : catchAllPath) : "";
  const rawCandidate = queryPathname || catchAllPathname || getHeaderString(req, "x-forwarded-uri") || getHeaderString(req, "x-matched-path") || (typeof req.originalUrl === "string" ? req.originalUrl : "") || urlObj.pathname || "/";
  let pathname = rawCandidate.split("?")[0].split("#")[0].trim() || "/";
  pathname = pathname.replace(/\/+/g, "/");
  if (pathname === "/" || pathname === "") {
    pathname = "/api";
  } else if (!pathname.startsWith("/api")) {
    pathname = "/api" + (pathname.startsWith("/") ? pathname : "/" + pathname);
  }
  while (pathname.length > 4 && pathname.endsWith("/")) {
    pathname = pathname.slice(0, -1);
  }
  if (pathname === "/api/index" || pathname === "/api/index.js" || pathname === "/api/[...path]" || pathname === "/api/[...path].js") {
    pathname = "/api";
  }
  const method = (req.method || "GET").toUpperCase();
  const prodEnforced = isProdAuthEnforced();
  if (typeof res.setHeader === "function") {
    applyApiSecurityHeaders(res, pathname, prodEnforced);
    const requestOrigin = normalizeOrigin(getHeaderString(req, "origin"));
    if (requestOrigin) {
      res.setHeader("Vary", "Origin");
      if (getAllowedOrigins(prodEnforced).has(requestOrigin)) {
        res.setHeader("Access-Control-Allow-Origin", requestOrigin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader(
          "Access-Control-Allow-Methods",
          "GET, POST, PUT, DELETE, OPTIONS"
        );
        res.setHeader(
          "Access-Control-Allow-Headers",
          getHeaderString(req, "access-control-request-headers") || "Content-Type, Authorization, X-Requested-With, Accept, X-KTest-Dev-User"
        );
        res.setHeader("Access-Control-Max-Age", "86400");
      }
    }
  }
  if (method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return true;
  }
  try {
    if (method === "GET" && (pathname === "/api/health" || pathname === "/api")) {
      const turso = isTursoConfigured();
      sendJson(res, 200, {
        status: "ok",
        databaseMode: turso ? "turso" : "local-sqlite",
        tursoConfigured: turso,
        environment: process.env.NODE_ENV || "production",
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
      return true;
    }
    let session = readSessionFromRequest(req);
    if (!session && !prodEnforced) {
      const devUserId = getHeaderString(req, "x-ktest-dev-user").trim();
      if (devUserId) {
        const devUser = await getUserById(devUserId);
        if (devUser) {
          session = {
            userId: devUser.id,
            role: devUser.role,
            email: devUser.email,
            exp: Date.now() + 864e5
          };
          res.setHeader(
            "Set-Cookie",
            createSessionCookieHeader({
              userId: devUser.id,
              role: devUser.role,
              email: devUser.email
            })
          );
        }
      }
    }
    const requireAuth = () => {
      if (prodEnforced && !session) {
        sendJson(res, 401, { error: "Sesi\xF3n requerida.", code: "UNAUTHENTICATED" });
        return true;
      }
      return false;
    };
    const requireTeacher = () => {
      if (requireAuth()) return true;
      if (session && session.role !== "teacher") {
        sendJson(res, 403, {
          error: "Solo los docentes pueden modificar el material de estudio.",
          code: "FORBIDDEN_ROLE"
        });
        return true;
      }
      return false;
    };
    const enforceRateLimit = async (bucket, identifier, limit, windowMs) => {
      const result = await consumeRateLimit(`${bucket}:${identifier}`, limit, windowMs);
      if (!result.allowed) {
        res.setHeader("Retry-After", String(result.retryAfterSeconds));
        sendJson(res, 429, {
          error: "Demasiadas solicitudes. Intenta de nuevo en un momento.",
          code: "RATE_LIMIT_EXCEEDED",
          retryAfterSeconds: result.retryAfterSeconds
        });
        return true;
      }
      return false;
    };
    if (isTursoConfigured() && Date.now() - ultimaRevisionPurga > 36e5) {
      ultimaRevisionPurga = Date.now();
      try {
        if ((await consumeRateLimit("purga:diaria", 1, 864e5)).allowed) await purgeExpiredStudents();
      } catch (err) {
        console.error("No se pudo borrar las cuentas vencidas:", err);
      }
    }
    if (method === "GET" && pathname === "/api/cron/purge") {
      const secreto = process.env.CRON_SECRET?.trim();
      if (!secreto || !matchesBearerSecret(getHeaderString(req, "authorization"), secreto)) {
        sendJson(res, 401, { error: "No autorizado.", code: "UNAUTHENTICATED" });
        return true;
      }
      sendJson(res, 200, { borrados: await purgeExpiredStudents() });
      return true;
    }
    if (pathname === "/api/me/export" && method === "GET") {
      if (!session) {
        sendJson(res, 401, { error: "Sesi\xF3n requerida.", code: "UNAUTHENTICATED" });
        return true;
      }
      if (await enforceRateLimit("read:export", session.userId, 10, 6e4)) return true;
      const datos = await exportUserData(session.userId);
      if (datos) res.setHeader("Cache-Control", "no-store");
      sendJson(res, datos ? 200 : 404, datos ?? { error: "Usuario no encontrado." });
      return true;
    }
    if (method === "GET" && (pathname === "/api/export/students" || pathname === "/api/export/attempts")) {
      if (!session) {
        sendJson(res, 401, { error: "Sesi\xF3n requerida.", code: "UNAUTHENTICATED" });
        return true;
      }
      if (session.role !== "teacher") {
        sendJson(res, 403, {
          error: "Solo los docentes pueden exportar datos de estudiantes e intentos.",
          code: "FORBIDDEN_ROLE"
        });
        return true;
      }
      if (await enforceRateLimit("read:export", session.userId, 20, 6e4)) return true;
      const stamp = exportDateStamp();
      if (pathname === "/api/export/students") {
        const [users, attempts2] = await Promise.all([getAllUsers(), getAllTestAttempts()]);
        const buffer2 = buildStudentsWorkbook(users, attempts2, {
          q: getQueryParam(req, urlObj, "q"),
          ciclo: getQueryParam(req, urlObj, "ciclo"),
          nivel: getQueryParam(req, urlObj, "nivel")
        });
        sendExcelBuffer(res, `ktest-estudiantes-${stamp}.xlsx`, buffer2);
        return true;
      }
      const attempts = await getAllTestAttempts();
      const buffer = buildAttemptsWorkbook(attempts, {
        q: getQueryParam(req, urlObj, "q"),
        prueba: getQueryParam(req, urlObj, "prueba"),
        nivel: getQueryParam(req, urlObj, "nivel")
      });
      sendExcelBuffer(res, `ktest-intentos-${stamp}.xlsx`, buffer);
      return true;
    }
    if (pathname === "/api/me" && method === "DELETE") {
      if (!session) {
        sendJson(res, 401, { error: "Sesi\xF3n requerida.", code: "UNAUTHENTICATED" });
        return true;
      }
      if (await enforceRateLimit("write:users", session.userId, 30, 6e4)) return true;
      if (!await deleteStudentAccount(session.userId)) {
        sendJson(res, 403, {
          error: "Solo las cuentas de estudiante se borran desde aqu\xED.",
          code: "FORBIDDEN_ROLE"
        });
        return true;
      }
      res.setHeader("Set-Cookie", createLogoutCookieHeader());
      sendJson(res, 200, { ok: true });
      return true;
    }
    if (method === "DELETE" && pathname.startsWith("/api/users/")) {
      if (!session || session.role !== "teacher") {
        sendJson(res, session ? 403 : 401, {
          error: "Solo un docente puede eliminar estudiantes.",
          code: session ? "FORBIDDEN_ROLE" : "UNAUTHENTICATED"
        });
        return true;
      }
      if (await enforceRateLimit("write:users", session.userId, 30, 6e4)) return true;
      const rawUserId = pathname.replace("/api/users/", "");
      let userId = "";
      try {
        userId = decodeURIComponent(rawUserId).trim();
      } catch {
        userId = rawUserId.trim();
      }
      if (!userId || !await deleteStudentAccount(userId)) {
        sendJson(res, 404, { error: "Estudiante no encontrado." });
        return true;
      }
      const [users, attempts] = await Promise.all([getAllUsers(), getAllTestAttempts()]);
      sendJson(res, 200, { users, attempts });
      return true;
    }
    const requireTerms = async () => {
      if (session?.role !== "student") return false;
      const user = await getUserById(session.userId);
      if (user?.termsVersion === VERSION_LEGAL) return false;
      sendJson(res, 403, {
        error: "Acepta los t\xE9rminos y la pol\xEDtica de privacidad para continuar.",
        code: "TERMS_REQUIRED"
      });
      return true;
    };
    if (method === "GET" && pathname.startsWith("/api/uploads/")) {
      if (requireAuth() || await requireTerms()) return true;
      const encodedName = pathname.replace("/api/uploads/", "").trim();
      if (!encodedName) {
        sendJson(res, 400, { error: "Nombre de archivo requerido" });
        return true;
      }
      let decodedName;
      try {
        decodedName = decodeURIComponent(encodedName);
      } catch {
        decodedName = encodedName;
      }
      const fileName = path3.basename(decodedName).trim();
      if (!fileName || fileName === "." || fileName === "..") {
        sendJson(res, 400, { error: "Nombre de archivo inv\xE1lido" });
        return true;
      }
      const filePath = path3.join(UPLOADS_DIR, fileName);
      if (fs3.existsSync(filePath)) {
        const mime2 = getMimeTypeByExtension(fileName);
        const stat = fs3.statSync(filePath);
        res.statusCode = 200;
        res.setHeader("Content-Type", mime2);
        res.setHeader("Content-Length", stat.size);
        const isInlinePreviewable2 = isInlinePreviewableMime(mime2);
        res.setHeader(
          "Content-Disposition",
          `${isInlinePreviewable2 ? "inline" : "attachment"}; filename="${encodeURIComponent(
            fileName
          )}"`
        );
        const stream = fs3.createReadStream(filePath);
        stream.pipe(res);
        return true;
      }
      const dbFile = await getUploadedFileFromDb(fileName);
      if (!dbFile) {
        sendJson(res, 404, { error: "Archivo adjunto no encontrado" });
        return true;
      }
      const mime = dbFile.mimeType || getMimeTypeByExtension(fileName);
      res.statusCode = 200;
      res.setHeader("Content-Type", mime);
      res.setHeader("Content-Length", dbFile.buffer.length);
      const isInlinePreviewable = isInlinePreviewableMime(mime);
      res.setHeader(
        "Content-Disposition",
        `${isInlinePreviewable ? "inline" : "attachment"}; filename="${encodeURIComponent(
          fileName
        )}"`
      );
      res.end(dbFile.buffer);
      return true;
    }
    if (method === "GET" && pathname === "/api/bootstrap") {
      const authConfig = {
        alwaysRequireTeacherPin: (process.env.ALWAYS_REQUIRE_TEACHER_PIN || "false").trim().toLowerCase() === "true",
        allowedDomains: process.env.ALLOWED_EMAIL_DOMAINS || "*"
      };
      if (session) {
        const currentUser = await getUserById(session.userId);
        if (!currentUser) {
          sendJson(res, 200, {
            user: null,
            users: [],
            materials: [],
            attempts: [],
            authConfig
          });
          return true;
        }
        const [users2, materials2, attempts2] = await Promise.all([
          currentUser.role === "teacher" ? getAllUsers() : Promise.resolve([currentUser]),
          getAllStudyMaterials(),
          currentUser.role === "teacher" ? getAllTestAttempts() : getAllTestAttempts(currentUser.id)
        ]);
        const pendiente = currentUser.role === "student" && currentUser.termsVersion !== VERSION_LEGAL;
        sendJson(res, 200, {
          user: currentUser,
          users: users2,
          materials: pendiente ? [] : materials2,
          attempts: attempts2,
          authConfig
        });
        return true;
      }
      if (prodEnforced) {
        sendJson(res, 200, {
          user: null,
          users: [],
          materials: [],
          attempts: [],
          authConfig
        });
        return true;
      }
      const [users, materials, attempts] = await Promise.all([
        getAllUsers(),
        getAllStudyMaterials(),
        getAllTestAttempts()
      ]);
      sendJson(res, 200, {
        user: null,
        users,
        materials,
        attempts,
        authConfig
      });
      return true;
    }
    if (method === "POST" && pathname === "/api/auth/logout") {
      res.setHeader("Set-Cookie", createLogoutCookieHeader());
      sendJson(res, 200, { ok: true });
      return true;
    }
    if (method === "POST" && pathname === "/api/auth/microsoft") {
      if (await enforceRateLimit("auth", getClientIp(req), 10, 6e4)) return true;
      const body = await readJsonBody(req);
      const user = await authenticateMicrosoftUser({
        name: body.name || "",
        email: body.email || "",
        microsoftOid: body.microsoftOid,
        idToken: body.idToken,
        accessToken: body.accessToken,
        requestedRole: body.requestedRole === "teacher" ? "teacher" : "student",
        teacherPin: body.teacherPin,
        cohort: body.cohort
      });
      if (user) {
        res.setHeader(
          "Set-Cookie",
          createSessionCookieHeader({ userId: user.id, role: user.role, email: user.email })
        );
      }
      const users = prodEnforced && user?.role === "student" ? [user] : user ? await getAllUsers() : [];
      sendJson(res, 200, { user, users });
      return true;
    }
    if (method === "POST" && pathname === "/api/auth/google") {
      if (await enforceRateLimit("auth", getClientIp(req), 10, 6e4)) return true;
      const body = await readJsonBody(req);
      const user = await authenticateGoogleUser({
        name: body.name || "",
        email: body.email || "",
        googleId: body.googleId,
        idToken: body.idToken,
        accessToken: body.accessToken,
        requestedRole: body.requestedRole === "teacher" ? "teacher" : "student",
        teacherPin: body.teacherPin,
        cohort: body.cohort
      });
      if (user) {
        res.setHeader(
          "Set-Cookie",
          createSessionCookieHeader({ userId: user.id, role: user.role, email: user.email })
        );
      }
      const users = prodEnforced && user?.role === "student" ? [user] : user ? await getAllUsers() : [];
      sendJson(res, 200, { user, users });
      return true;
    }
    if (method === "POST" && (pathname === "/api/auth/login" || pathname === "/api/auth/register")) {
      sendJson(res, 403, {
        error: "El acceso por contrase\xF1a local est\xE1 deshabilitado. Usa Google o Microsoft.",
        code: "LOCAL_AUTH_DISABLED"
      });
      return true;
    }
    if (method === "POST" && pathname === "/api/consent") {
      if (!session) {
        sendJson(res, 401, { error: "Sesi\xF3n requerida.", code: "UNAUTHENTICATED" });
        return true;
      }
      if (await enforceRateLimit("write:consent", session.userId, 10, 6e4)) return true;
      const body = await readJsonBody(req);
      if (body.acepta !== true || body.version !== VERSION_LEGAL || session.role === "student" && !EDADES_DECLARADAS.includes(body.edad)) {
        sendJson(res, 400, { error: "Falta aceptar los t\xE9rminos vigentes.", code: "INVALID_CONSENT" });
        return true;
      }
      const user = await acceptTerms(session.userId, VERSION_LEGAL, session.role === "student" ? body.edad ?? null : null);
      if (!user) {
        sendJson(res, 404, { error: "Usuario no encontrado." });
        return true;
      }
      sendJson(res, 200, { user });
      return true;
    }
    if (method === "PUT" && pathname.startsWith("/api/users/") && pathname.endsWith("/cohort")) {
      if (requireAuth() || await requireTerms()) return true;
      if (await enforceRateLimit("write:users", session?.userId || getClientIp(req), 30, 6e4)) {
        return true;
      }
      const match = pathname.match(/^\/api\/users\/(.+)\/cohort$/);
      let userId = "";
      if (match && match[1]) {
        try {
          userId = decodeURIComponent(match[1]).trim();
        } catch {
          userId = match[1].trim();
        }
      }
      if (!userId) {
        sendJson(res, 400, { error: "Identificador de usuario obligatorio" });
        return true;
      }
      if (session && session.role === "student" && session.userId !== userId) {
        sendJson(res, 403, {
          error: "No autorizado para modificar otro usuario.",
          code: "FORBIDDEN_ROLE"
        });
        return true;
      }
      const body = await readJsonBody(req);
      if (body.cohort === void 0 || body.cohort === null) {
        sendJson(res, 400, { error: "La cohorte es obligatoria" });
        return true;
      }
      const updatedUser = await updateUserCohort(userId, body.cohort, {
        allowOverride: session ? session.role === "teacher" : body.allowOverride === true,
        updatedByRole: session ? session.role : body.updatedByRole,
        name: body.name
      });
      const isStudentSession = session?.role === "student";
      const [users, attempts] = await Promise.all([
        isStudentSession ? Promise.resolve(updatedUser ? [updatedUser] : []) : getAllUsers(),
        isStudentSession ? getAllTestAttempts(userId) : getAllTestAttempts()
      ]);
      sendJson(res, 200, {
        user: updatedUser,
        users,
        attempts
      });
      return true;
    }
    if (method === "GET" && pathname === "/api/materials") {
      if (requireAuth() || await requireTerms()) return true;
      const materials = await getAllStudyMaterials();
      sendJson(res, 200, { materials });
      return true;
    }
    if (method === "POST" && pathname === "/api/materials") {
      if (requireTeacher()) return true;
      if (await enforceRateLimit("write:materials", session?.userId || getClientIp(req), 30, 6e4)) {
        return true;
      }
      const body = await readJsonBody(req);
      if (body.attachmentDataBase64 && await enforceRateLimit("write:uploads", session?.userId || getClientIp(req), 10, 6e4)) {
        return true;
      }
      if (isAttachmentTooLarge(body)) {
        sendJson(res, 413, {
          error: "El archivo adjunto supera el l\xEDmite permitido de 3 MB.",
          code: "ATTACHMENT_TOO_LARGE"
        });
        return true;
      }
      const created = await createStudyMaterial({
        title: body.title || "",
        section: body.section === "reading" ? "reading" : "math",
        category: body.category || "",
        summary: body.summary || "",
        content: body.content || "",
        readingTimeMinutes: Number(body.readingTimeMinutes) || 5,
        authorId: session ? session.userId : body.authorId || "",
        authorName: body.authorName || "",
        attachmentName: body.attachmentName,
        attachmentMime: body.attachmentMime,
        attachmentSize: body.attachmentSize,
        attachmentDataBase64: body.attachmentDataBase64
      });
      const materials = await getAllStudyMaterials();
      sendJson(res, 201, {
        material: created,
        materials
      });
      return true;
    }
    if (method === "PUT" && pathname.startsWith("/api/materials/")) {
      if (requireTeacher()) return true;
      if (await enforceRateLimit("write:materials", session?.userId || getClientIp(req), 30, 6e4)) {
        return true;
      }
      let id = "";
      try {
        id = decodeURIComponent(pathname.replace("/api/materials/", "")).trim();
      } catch {
        id = pathname.replace("/api/materials/", "").trim();
      }
      if (!id) {
        sendJson(res, 400, { error: "Identificador de material obligatorio" });
        return true;
      }
      const body = await readJsonBody(req);
      if (body.attachmentDataBase64 && await enforceRateLimit("write:uploads", session?.userId || getClientIp(req), 10, 6e4)) {
        return true;
      }
      if (isAttachmentTooLarge(body)) {
        sendJson(res, 413, {
          error: "El archivo adjunto supera el l\xEDmite permitido de 3 MB.",
          code: "ATTACHMENT_TOO_LARGE"
        });
        return true;
      }
      const updated = await updateStudyMaterial(id, {
        title: body.title || "",
        section: body.section === "reading" ? "reading" : "math",
        category: body.category || "",
        summary: body.summary || "",
        content: body.content || "",
        readingTimeMinutes: Number(body.readingTimeMinutes) || 5,
        attachmentName: body.attachmentName,
        attachmentMime: body.attachmentMime,
        attachmentSize: body.attachmentSize,
        attachmentDataBase64: body.attachmentDataBase64,
        attachmentUrl: body.attachmentUrl,
        removeAttachment: body.removeAttachment
      });
      const materials = await getAllStudyMaterials();
      sendJson(res, 200, {
        material: updated,
        materials
      });
      return true;
    }
    if (method === "DELETE" && pathname.startsWith("/api/materials/")) {
      if (requireTeacher()) return true;
      if (await enforceRateLimit("write:materials", session?.userId || getClientIp(req), 30, 6e4)) {
        return true;
      }
      let id = "";
      try {
        id = decodeURIComponent(pathname.replace("/api/materials/", "")).trim();
      } catch {
        id = pathname.replace("/api/materials/", "").trim();
      }
      if (!id) {
        sendJson(res, 400, { error: "Identificador de material obligatorio" });
        return true;
      }
      await deleteStudyMaterial(id);
      const materials = await getAllStudyMaterials();
      sendJson(res, 200, { materials });
      return true;
    }
    if (method === "GET" && pathname.startsWith("/api/attempts/")) {
      if (requireAuth()) return true;
      let attemptId = "";
      try {
        attemptId = decodeURIComponent(pathname.replace("/api/attempts/", "")).trim();
      } catch {
        attemptId = pathname.replace("/api/attempts/", "").trim();
      }
      if (!attemptId) {
        sendJson(res, 400, { error: "Identificador de intento obligatorio" });
        return true;
      }
      const attempt = await getTestAttemptById(attemptId);
      if (!attempt) {
        sendJson(res, 404, { error: "Intento no encontrado.", code: "ATTEMPT_NOT_FOUND" });
        return true;
      }
      if (session && session.role === "student" && session.userId !== attempt.userId) {
        sendJson(res, 403, {
          error: "No autorizado para consultar intentos de otro estudiante.",
          code: "FORBIDDEN_ROLE"
        });
        return true;
      }
      sendJson(res, 200, { attempt });
      return true;
    }
    if (method === "GET" && pathname === "/api/attempts") {
      if (requireAuth()) return true;
      const queryUserId = req.query?.userId;
      const rawUserId = typeof queryUserId === "string" && queryUserId || Array.isArray(queryUserId) && typeof queryUserId[0] === "string" && queryUserId[0] || urlObj.searchParams.get("userId") || void 0;
      let userId = void 0;
      if (rawUserId) {
        try {
          userId = decodeURIComponent(rawUserId).trim() || void 0;
        } catch {
          userId = rawUserId.trim() || void 0;
        }
      }
      if (session && session.role === "student") {
        userId = session.userId;
      }
      const attempts = await getAllTestAttempts(userId);
      sendJson(res, 200, { attempts });
      return true;
    }
    if (method === "POST" && pathname === "/api/attempts") {
      if (requireAuth() || await requireTerms()) return true;
      if (await enforceRateLimit("write:attempts", session?.userId || getClientIp(req), 30, 6e4)) {
        return true;
      }
      const body = await readJsonBody(req);
      const mode = body.mode === "sprint_reading" || body.mode === "sprint_math" ? body.mode : "simulacro";
      const targetUserId = session && session.role === "student" ? session.userId : body.userId || session?.userId || "";
      const attempt = await createTestAttempt({
        userId: targetUserId,
        mode,
        modeTitle: body.modeTitle || "",
        readingCorrect: Number(body.readingCorrect) || 0,
        readingTotal: Number(body.readingTotal) || 0,
        mathCorrect: Number(body.mathCorrect) || 0,
        mathTotal: Number(body.mathTotal) || 0,
        totalCorrect: Number(body.totalCorrect) || 0,
        totalQuestions: Number(body.totalQuestions) || 0,
        percentage: Number(body.percentage) || 0,
        scaledScore: Number(body.scaledScore) || 0,
        durationSeconds: Number(body.durationSeconds) || 0,
        answers: body.answers || {}
      });
      const attempts = session && session.role === "student" ? await getAllTestAttempts(session.userId) : await getAllTestAttempts();
      sendJson(res, 201, {
        attempt,
        attempts
      });
      return true;
    }
    sendJson(res, 404, {
      error: `Ruta API no encontrada (${method} ${pathname})`
    });
    return true;
  } catch (err) {
    const httpErr = err;
    const status = httpErr?.statusCode || 500;
    sendJson(res, status, {
      error: httpErr?.message || "Error interno en el servidor de base de datos",
      code: httpErr?.code
    });
    return true;
  }
}

// server/vercelHandler.ts
if (typeof process !== "undefined" && typeof process.on === "function") {
  process.removeAllListeners("warning");
  process.on("warning", (rawWarning) => {
    const warning = rawWarning;
    if (warning && warning.name === "DeprecationWarning" && (warning.code === "DEP0169" || warning.message && warning.message.includes("url.parse"))) {
      return;
    }
    console.warn(rawWarning);
  });
}
var config = {
  api: {
    bodyParser: {
      sizeLimit: "15mb"
    }
  }
};
async function handler(req, res) {
  try {
    const handled = await handleApiRequest(req, res);
    if (!handled && !res.writableEnded) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: `Ruta API no encontrada en el servidor (${req.method || "GET"} ${req.url || "/"})`
        })
      );
    }
  } catch (err) {
    console.error("Unhandled Serverless Error:", err);
    const httpErr = err;
    if (!res.writableEnded) {
      res.statusCode = httpErr?.statusCode || 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: httpErr?.message || "Error interno en la funci\xF3n serverless",
          code: httpErr?.code
        })
      );
    }
  }
}
export {
  config,
  handler as default
};
