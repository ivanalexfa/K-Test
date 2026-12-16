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
  titulo: "Simulacro de la PAA",
  fuente: "Lectura y Redacci\xF3n: pruebas de Key Institute con textos reales (skills paa-lectura y paa-redaccion) \xB7 Matem\xE1ticas: Prueba de pr\xE1ctica de la PAA, College Board Puerto Rico y Am\xE9rica Latina",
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
          id: "lectura-key1-g1",
          encabezado: "Los ejercicios del 1 al 11 se basan en la siguiente lectura:",
          notas: [],
          textos: [],
          preguntas: [
            "lectura-key1-1",
            "lectura-key1-2",
            "lectura-key1-3",
            "lectura-key1-4",
            "lectura-key1-5",
            "lectura-key1-6",
            "lectura-key1-7",
            "lectura-key1-8",
            "lectura-key1-9",
            "lectura-key1-10",
            "lectura-key1-11"
          ],
          introduccion: "La lectura trata sobre Diamante, un caballo de una mina.",
          cuerpo: "El caballo permaneci\xF3 en el mismo sitio, inm\xF3vil, sin cambiar de postura. El acompasado y l\xE1nguido vaiv\xE9n de sus orejas y el movimiento de los p\xE1rpados eran los \xFAnicos signos de vida de aquel cuerpo lleno de lacras y (5) protuberancias asquerosas. Deslumbrado y ciego por la v\xEDvida claridad que la transparencia del aire hac\xEDa m\xE1s radiante e intensa, agach\xF3 la cabeza, buscando entre sus patas delanteras un refugio contra las luminosas saetas que her\xEDan sus pupilas de nict\xE1lope, incapaces de soportar (10) otra luz que la d\xE9bil y mortecina de las l\xE1mparas de seguridad.\n\nPero aquel resplandor estaba en todas partes y penetraba victorioso a trav\xE9s de sus ca\xEDdos p\xE1rpados, ceg\xE1ndolo cada vez m\xE1s; atontado dio algunos pasos (15) hacia adelante, y su cabeza choc\xF3 contra la valla de tablas que limitaba la plataforma. Pareci\xF3 sorprendido ante el obst\xE1culo y enderezando las orejas olfate\xF3 el muro, lanzando breves resoplidos de inquietud; retrocedi\xF3 buscando una salida, y nuevos obst\xE1culos se interpusieron (20) a su paso; iba y ven\xEDa entre las pilas de madera, las vagonetas y las vigas de la cabr\xEDa como un ciego que ha perdido su lazarillo. Al andar levantaba los cascos doblando los jarretes como si caminase a\xFAn entre las traviesas de la v\xEDa de un t\xFAnel de arrastre; y un enjambre (25) de moscas que zumbaban a su alrededor sin inquietarse de las bruscas contracciones de la piel y el febril volteo del desnudo rabo, acos\xE1balo encarnizadamente, multiplicando sus feroces ataques.\n\nPor su cerebro de bestia deb\xEDa cruzar la vaga idea de (30) que estaba en un rinc\xF3n de la mina que a\xFAn no conoc\xEDa y donde un impenetrable velo rojo le ocultaba los objetos que le eran familiares.\n\nSu estad\xEDa all\xED termin\xF3 bien pronto: un caballerizo se present\xF3 con un rollo de cuerdas debajo del brazo y (35) yendo en derechura hacia \xE9l, lo at\xF3 por el cuello y, tirando del ronzal, tom\xF3 seguido del caballo la carretera cuya negra cinta iba a perderse en la abrasada llanura que dilataba por todas partes su \xE1rida superficie hacia el l\xEDmite del horizonte.\n\n(40) Diamante cojeaba atrozmente y por su vieja y oscura piel corr\xEDa un estremecimiento doloroso producido por el contacto de los rayos del sol, que desde la comba azulada de los cielos parec\xEDa complacerse en alumbrar aquel andrajo de carne palpitante para que pudieran sin duda (45) distinguirlo los voraces buitres que, como puntos casi imperceptibles perdidos en el vac\xEDo, acechaban ya aquella presa que les deparaba su buena estrella.\n\nEl conductor se detuvo al borde de una depresi\xF3n del terreno. Deshizo el nudo que oprim\xEDa el fl\xE1ccido cuello (50) del prisionero, imparti\xF3 una fuerte palmada en el anca para obligarlo a continuar adelante, dio media vuelta y se march\xF3 por donde hab\xEDa venido.\n\nAquella hondonada era cubierta por una capa de agua en la \xE9poca de las lluvias, pero los calores del est\xEDo la (55) evaporaban r\xE1pidamente. En las partes bajas conserv\xE1base alg\xFAn resto de humedad donde crec\xEDan peque\xF1os arbustos espinosos y uno que otro manojo de yerba reseca y polvorienta. En sitios ocultos hab\xEDa diminutas charcas de agua cenagosa, pero inaccesibles (60) para cualquier animal por \xE1gil y vigoroso que fuese.",
          fuente: "Fuente: Baldomero Lillo, \u201CLos inv\xE1lidos\u201D. Fragmento (p\xE1rrafos 19-25 del cuento), sin modificaciones, verificable en: https://ciudadseva.com/texto/los-invalidos/"
        },
        {
          id: "lectura-key1-g2",
          encabezado: "Los ejercicios del 12 al 18 se basan en la siguiente lectura:",
          notas: [
            "\xB9 *Magma: masa de roca fundida que se encuentra en el interior de la Tierra.*"
          ],
          textos: [],
          preguntas: [
            "lectura-key1-12",
            "lectura-key1-13",
            "lectura-key1-14",
            "lectura-key1-15",
            "lectura-key1-16",
            "lectura-key1-17",
            "lectura-key1-18"
          ],
          introduccion: "La lectura trata sobre una colaboraci\xF3n entre la NASA y el Instituto Smithsonian.",
          cuerpo: "Los cient\xEDficos saben que el cambio en las hojas de los \xE1rboles puede indicar el momento en que un volc\xE1n cercano se est\xE1 volviendo m\xE1s activo y podr\xEDa entrar en erupci\xF3n. En una nueva colaboraci\xF3n entre la NASA y el (5) Instituto Smithsonian, un grupo de cient\xEDficos ahora cree que es posible detectar estos cambios desde el espacio.\n\nA medida que el magma\xB9 volc\xE1nico asciende a trav\xE9s de la corteza terrestre, libera di\xF3xido de carbono y otros gases que suben a la superficie. Los \xE1rboles que absorben (10) el di\xF3xido de carbono se vuelven m\xE1s verdes y frondosos. Estos cambios son visibles en im\xE1genes de sat\xE9lites de la NASA como el Landsat 8, junto con instrumentos aerotransportados que forman parte del Experimento Unificado de Validaci\xF3n desde el Aire: de la Tierra al (15) Oc\xE9ano (AVUELO, por sus siglas en ingl\xE9s).\n\nEl diez por ciento de la poblaci\xF3n mundial vive en zonas susceptibles a riesgos ocasionados por los volcanes. Los pobladores que viven o trabajan a pocos kil\xF3metros de una erupci\xF3n se enfrentan a peligros que (20) incluyen la expulsi\xF3n de rocas y polvo y oleadas de gases calientes y t\xF3xicos. A mayor distancia, los residentes y las propiedades son vulnerables a deslizamientos de tierra, lluvia de cenizas y tsunamis que pueden ocurrir despu\xE9s de las explosiones volc\xE1nicas. No hay forma de prevenir (25) las erupciones de los volcanes, lo que hace que las primeras se\xF1ales de actividad volc\xE1nica sean cruciales para la seguridad p\xFAblica. Seg\xFAn el Servicio Geol\xF3gico de Estados Unidos, socio de la misi\xF3n Landsat de la NASA, Estados Unidos es uno de los pa\xEDses con mayor actividad (30) volc\xE1nica del mundo.",
          fuente: "Fuente: Equipo de redacci\xF3n de Ciencia de la NASA (James Riordon), \u201CIm\xE1genes satelitales de la NASA podr\xEDan proporcionar alertas tempranas de volcanes\u201D, NASA Ciencia. Fragmento (p\xE1rrafos 1-3), sin modificaciones, verificable en: https://ciencia.nasa.gov/ciencias-terrestres/imagenes-satelitales-de-la-nasa-podrian-proporcionar-alertas-tempranas-de-volcanes/"
        },
        {
          id: "lectura-key1-g3",
          encabezado: "Los ejercicios del 19 al 25 se basan en la siguiente lectura:",
          notas: [
            "\xB9 *Eucariotas: organismos cuyas c\xE9lulas tienen en su interior un n\xFAcleo celular diferenciado.*"
          ],
          textos: [],
          preguntas: [
            "lectura-key1-19",
            "lectura-key1-20",
            "lectura-key1-21",
            "lectura-key1-22",
            "lectura-key1-23",
            "lectura-key1-24",
            "lectura-key1-25"
          ],
          introduccion: "La lectura trata sobre un descubrimiento cient\xEDfico en un parque nacional de California.",
          cuerpo: "Cient\xEDficos financiados por la NASA han descubierto un organismo que vive a temperaturas extremas, condiciones que antes se consideraban imposibles para las formas de vida complejas. Las altas temperaturas pueden causar la (5) destrucci\xF3n de componentes celulares esenciales, lo cual representa un gran problema para las c\xE9lulas que poseen estructuras complejas, como un n\xFAcleo que contiene informaci\xF3n gen\xE9tica delicada.\n\nEn las aguas c\xE1lidas del Parque Nacional Volc\xE1nico (10) Lassen, en California, un equipo de cient\xEDficos observ\xF3 una ameba capaz de reproducirse por divisi\xF3n a una sorprendente temperatura de 63 grados Celsius (145 grados Fahrenheit), estableciendo as\xED un r\xE9cord del l\xEDmite superior de temperatura para todos los eucariotas\xB9 (15) conocidos. La Incendiamoeba cascadensis, tambi\xE9n conocida como ameba de fuego, deja de reproducirse por encima de los 63 grados cent\xEDgrados, pero permanece activa y se desplaza en busca de alimento a temperaturas de hasta 64 grados cent\xEDgrados (147 Fahrenheit). El l\xEDmite (20) previo para los eucariotas, establecido en 60 grados Celsius (140 Fahrenheit), correspond\xEDa a unas pocas especies de hongos y algas rojas. Los resultados fueron publicados el martes en la revista cient\xEDfica Cell.\n\nDesde hace mucho tiempo, los astrobi\xF3logos han (25) estudiado los l\xEDmites de la supervivencia de la vida en la Tierra para determinar c\xF3mo podr\xEDan vivir los organismos en otros mundos, como Marte, donde las condiciones son menos hospitalarias que en nuestro planeta natal. Los organismos que sobreviven en los l\xEDmites de la (30) habitabilidad \u2014soportando temperaturas y niveles de pH extremos, radiaci\xF3n y otras condiciones ambientales adversas\u2014 se conocen como extrem\xF3filos. Estudiarlos ayuda a los cient\xEDficos a comprender de qu\xE9 es capaz la vida tal como la conocemos. Adem\xE1s, los extrem\xF3filos (35) producen prote\xEDnas \xFAnicas que pueden tener aplicaciones prometedoras en biotecnolog\xEDa, abarcando desde usos industriales hasta la medicina.",
          fuente: "Fuente: Equipo de redacci\xF3n de Ciencia de la NASA, \u201CInvestigaci\xF3n financiada por la NASA descubre vida compleja que desaf\xEDa un calor r\xE9cord\u201D, NASA Ciencia. Fragmento (p\xE1rrafos 1-3), sin modificaciones, verificable en: https://ciencia.nasa.gov/ciencias-terrestres/investigacion-financiada-por-la-nasa-descubre-vida-compleja-que-desafia-un-calor-record/",
          figura: "/simulacro/figuras/lectura-key1-g3.svg",
          descripcionFigura: "Temperaturas de referencia y l\xEDmites de la ameba de fuego. Gr\xE1fica de barras horizontales en \xB0C, con un eje de 0 a 70: Umbral para considerar term\xF3filo a un organismo, 45 \xB0C; R\xE9cord de hongos y algas rojas, 60 \xB0C; Ameba de fuego: se reproduce hasta, 63 \xB0C; Ameba de fuego: se mantiene activa hasta, 64 \xB0C. Datos tomados del mismo art\xEDculo de NASA Ciencia."
        },
        {
          id: "lectura-key1-g4",
          encabezado: "Los ejercicios del 26 al 32 se basan en el siguiente texto:",
          notas: [],
          textos: [],
          preguntas: [
            "lectura-key1-26",
            "lectura-key1-27",
            "lectura-key1-28",
            "lectura-key1-29",
            "lectura-key1-30",
            "lectura-key1-31",
            "lectura-key1-32"
          ],
          introduccion: "La lectura es un poema en el que el hablante se dirige a la Vida.",
          cuerpo: "Muy cerca de mi ocaso, yo te bendigo, Vida,\nporque nunca me diste ni esperanza fallida,\nni trabajos injustos, ni pena inmerecida;\nporque veo al final de mi rudo camino\n(5) que yo fui el arquitecto de mi propio destino;\nque si extraje la miel o la hiel de las cosas,\nfue porque en ellas puse hiel o mieles sabrosas:\ncuando plant\xE9 rosales cosech\xE9 siempre rosas.\n\nCierto, a mis lozan\xEDas va a seguir el invierno:\n(10) \xA1mas t\xFA no me dijiste que mayo fuese eterno!\n\nHall\xE9 sin duda largas las noches de mis penas;\nmas no me prometiste tan s\xF3lo noches buenas;\ny en cambio tuve algunas santamente serenas\u2026\n\nAm\xE9, fui amado, el sol acarici\xF3 mi faz.\n(15) \xA1Vida, nada me debes! \xA1Vida, estamos en paz!",
          fuente: "Fuente: Amado Nervo, \u201CEn paz\u201D (poema completo (sin el ep\xEDgrafe)), sin modificaciones, verificable en: https://ciudadseva.com/texto/en-paz/"
        },
        {
          id: "lectura-key1-g5",
          encabezado: "Los ejercicios del 33 al 45 se basan en las siguientes lecturas y la relaci\xF3n entre ellas:",
          notas: [],
          textos: [
            {
              titulo: "Lectura A",
              introduccion: "La lectura A es un fragmento de un art\xEDculo sobre la educaci\xF3n.",
              cuerpo: "Cursos dilatados, claro es que no se podr\xEDan hacer; pero s\xED, bien estudiadas por los propagadores, podr\xEDan esparcirse e impregnarse las ideas g\xE9rmenes. Podr\xEDa abrirse el apetito del saber. Se dar\xEDa el \xEDmpetu.\n\n(5) Y esta ser\xEDa una invasi\xF3n dulce, hecha de acuerdo con lo que tiene de bajo e interesado el alma humana; porque como el maestro les ense\xF1ar\xEDa con modo suave cosas pr\xE1cticas y provechosas, se les ir\xEDa por gusto propio sin esfuerzo infiltrando una ciencia que comienza por (10) halagar y servir su inter\xE9s;\u2013que quien intente mejorar al hombre no ha de prescindir de sus malas pasiones, sino contarlas como factor important\xEDsimo, y ver de no obrar contra ellas, sino con ellas.\n\nNo enviar\xEDamos pedagogos por los campos, sino (15) conversadores. D\xF3mines no enviar\xEDamos, sino gente instruida que fuera respondiendo a las dudas que los ignorantes les presentasen o las preguntas que tuviesen preparadas para cuando vinieran, y observando d\xF3nde se comet\xEDan errores de cultivo o se desconoc\xEDan riquezas (20) explotables, para que revelasen estas y demostraran aquellos, con el remedio al pie de la demostraci\xF3n.\n\nEn suma, se necesita abrir una campa\xF1a de ternura y de ciencia, y crear para ella un cuerpo, que no existe, de maestros misioneros.\n\n(25) La escuela ambulante es la \xFAnica que puede remediar la ignorancia campesina.\n\nY en campos como en ciudades, urge sustituir al conocimiento indirecto y est\xE9ril de los libros, el conocimiento directo y fecundo de la naturaleza.\n\n(30) \xA1Urge abrir escuelas normales de maestros pr\xE1cticos, para regarlos luego por valles, montes y rincones, como cuentan los indios del Amazonas que para crear a los hombres y a las mujeres, reg\xF3 por toda la tierra las semillas de la palma moriche el Padre Amalivaca!\n\n(35) Se pierde el tiempo en la ense\xF1anza elemental literaria, y se crean pueblos de aspiradores perniciosos y vac\xEDos. El sol no es m\xE1s necesario que el establecimiento de la ense\xF1anza elemental cient\xEDfica.",
              fuente: "Fuente: Jos\xE9 Mart\xED, \u201CMaestros ambulantes\u201D, La Am\xE9rica, Nueva York, mayo de 1884. Fragmento (\xFAltimos 8 p\xE1rrafos), sin modificaciones, verificable en: https://es.wikisource.org/w/index.php?title=Maestros_ambulantes&oldid=1419076"
            },
            {
              titulo: "Lectura B",
              introduccion: "La lectura B es un fragmento de un ensayo dirigido a la juventud.",
              cuerpo: "Cuando el sentido de la utilidad material y el bienestar (40) domina en el car\xE1cter de las sociedades humanas con la energ\xEDa que tiene en lo presente, los resultados del esp\xEDritu estrecho y la cultura unilateral son particularmente funestos a la difusi\xF3n de aquellas preocupaciones puramente ideales que, siendo objeto de (45) amor para quienes les consagran las energ\xEDas m\xE1s nobles y perseverantes de su vida, se convierten en una remota y quiz\xE1 no sospechada regi\xF3n, para una inmensa parte de los otros.\n\nTodo g\xE9nero de meditaci\xF3n desinteresada, de (50) contemplaci\xF3n ideal, de tregua \xEDntima, en la que los diarios afanes por la utilidad cedan transitoriamente su imperio a una mirada noble y serena tendida de lo alto de la raz\xF3n sobre las cosas, permanece ignorado, en el estado actual de las sociedades humanas, para millones de almas (55) civilizadas y cultas, a quienes la influencia de la educaci\xF3n o la costumbre reduce al automatismo de una actividad, en definitiva, material.\n\nY bien: este g\xE9nero de servidumbre debe considerarse la m\xE1s triste y oprobiosa de todas las (60) condenaciones morales. Yo os ruego que os defend\xE1is, en la milicia de la vida, contra la mutilaci\xF3n de vuestro esp\xEDritu por la tiran\xEDa de un objetivo \xFAnico e interesado. No entregu\xE9is nunca a la utilidad o a la pasi\xF3n sino una parte de vosotros. Aun dentro de la esclavitud material (65) hay la posibilidad de salvar la libertad interior: la de la raz\xF3n y el sentimiento. No trat\xE9is, pues, de justificar, por la absorci\xF3n del trabajo o el combate, la esclavitud de vuestro esp\xEDritu.",
              fuente: "Fuente: Jos\xE9 Enrique Rod\xF3, \u201CAriel, cap\xEDtulo III\u201D, Ariel (1900). Fragmento (p\xE1rrafos 12-14 del cap\xEDtulo III), sin modificaciones, verificable en: https://es.wikisource.org/w/index.php?title=Ariel/Cap%C3%ADtulo_III&oldid=1302348"
            }
          ],
          preguntas: [
            "lectura-key1-33",
            "lectura-key1-34",
            "lectura-key1-35",
            "lectura-key1-36",
            "lectura-key1-37",
            "lectura-key1-38",
            "lectura-key1-39",
            "lectura-key1-40",
            "lectura-key1-41",
            "lectura-key1-42",
            "lectura-key1-43",
            "lectura-key1-44",
            "lectura-key1-45"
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
      instrucciones: "**NOTA**\n\nLos textos para esta prueba se tomaron de material impreso que presenta planteamientos para el an\xE1lisis o evaluaci\xF3n. Las ideas contenidas en las lecturas son responsabilidad exclusiva de sus autores.\n\n**INSTRUCCIONES**\n\nSeleccione la MEJOR respuesta para cada uno de los ejercicios; luego llene el espacio de la letra correspondiente en la hoja de respuestas. Lea cuidadosamente.",
      grupos: [
        {
          id: "redaccion-key1-g1",
          encabezado: "Utilice el siguiente texto (Segmento I) para contestar los ejercicios del 1 al 9.",
          cuerpo: "(1) Desperez\xF3se la inmensa vega bajo el resplandor azulado del amanecer, ancha faja de luz que asomaba por la parte del Mediterr\xE1neo.\n\n(2) Los \xFAltimos ruise\xF1ores, cansados de animar con sus trinos aquella noche de oto\xF1o, que por lo tibio de su ambiente parec\xEDa de primavera, lanzaban el gorjeo final como si les hiriese la luz del alba con sus reflejos de acero. (3) De las techumbres de paja de las barracas sal\xEDan las bandadas de gorriones como un tropel de pilluelos perseguidos, (4) y las copas de los \xE1rboles empezaban \xE1 estremecerse bajo los primeros jugueteos de estos granujas del espacio, que todo lo alborotaban con el roce de sus blusas de plumas.\n\n(5) Apag\xE1banse lentamente los rumores que hab\xEDan poblado la noche: (6) el borboteo de las acequias, el murmullo de los ca\xF1averales, los ladridos de los mastines vigilantes.\n\n(7) Despertaba la huerta, y sus bostezos eran cada vez m\xE1s ruidosos. (8) Rodaba el canto del gallo de barraca en barraca. (9) Los campanarios de los pueblecitos devolv\xEDan con ruidoso badajeo el toque de misa primera que sonaba \xE1 lo lejos, en las torres de Valencia, esfumadas por la distancia. (10) De los corrales sal\xEDa un discordante concierto animal: (11) relinchos de caballos, mugidos de vacas, cloquear de gallinas, balidos de corderos, ronquidos de cerdos; (12) un despertar ruidoso de bestias que, al sentir la fresca caricia del alba cargada de acre perfume de vegetaci\xF3n, deseaban correr por los campos.\n\n(13) El espacio se empapaba de luz; (14) disolv\xEDanse las sombras, como tragadas por los abiertos surcos y las masas de follaje. (15) En la indecisa neblina del amanecer iban fijando sus contornos h\xFAmedos y brillantes las filas de moreras y frutales, las ondulantes l\xEDneas de ca\xF1as, los grandes cuadros de hortalizas, semejantes \xE1 enormes pa\xF1uelos verdes, y la tierra roja cuidadosamente labrada.",
          fuente: "Fuente: Vicente Blasco Ib\xE1\xF1ez, La barraca (1898), cap. I, p\xE1rrafos 1-5. Valencia, Prometeo; Project Gutenberg #14944.",
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-key1-1",
            "redaccion-key1-2",
            "redaccion-key1-3",
            "redaccion-key1-4",
            "redaccion-key1-5",
            "redaccion-key1-6",
            "redaccion-key1-7",
            "redaccion-key1-8",
            "redaccion-key1-9"
          ]
        },
        {
          id: "redaccion-key1-g2",
          encabezado: "Utilice el siguiente texto (Segmento II) para contestar los ejercicios del 10 al 14.",
          cuerpo: "(1) Pas\xE1bamos el d\xEDa entero huroneando por la quinta bien que las higueras, demasiado tupidas al pie, nos inquietaran un poco. (2) El pozo tambi\xE9n suscitaba nuestras preocupaciones geogr\xE1ficas. (3) Era \xE9ste un viejo pozo inconcluso, cuyos trabajos se hab\xEDan detenido a los catorce metros sobre el fondo de piedra, y que desaparec\xEDa ahora entre los culantrillos y doradillas de sus paredes. (4) Era, sin embargo, menester explorarlo, (5) y por v\xEDa de avanzada logramos con infinitos esfuerzos llevar hasta su borde una gran piedra. (6) Como el pozo quedaba oculto tras un macizo de ca\xF1as, nos fu\xE9 permitida esta maniobra sin que mam\xE1 se enterase. (7) No obstante, Mar\xEDa, cuya inspiraci\xF3n po\xE9tica prim\xF3 siempre en nuestras empresas, obtuvo que aplaz\xE1ramos el fen\xF3meno hasta que una gran lluvia, llenando el pozo, nos proporcionara satisfacci\xF3n art\xEDstica, a la par que cient\xEDfica.\n\n(8) Pero lo que sobre todo atrajo nuestros asaltos diarios fu\xE9 el ca\xF1averal. (9) Tardamos dos semanas enteras en explorar como era debido aquel diluviano enredo de varas verdes, varas secas, varas verticales, varas dobladas, atravesadas, rotas hacia tierra. (10) Las hojas secas, detenidas en su ca\xEDda, entretej\xEDan el macizo, que llenaba el aire de polvo y briznas al menor contacto.\n\n(11) Aclaramos el secreto, sin embargo; (12) y sentados con mi hermana en la sombr\xEDa guarida de alg\xFAn rinc\xF3n, bien juntos y mudos en la semioscuridad, gozamos horas enteras el orgullo de no sentir miedo.",
          fuente: 'Fuente: Horacio Quiroga, "Nuestro primer cigarro", en Cuentos de amor de locura y de muerte (1917). ed. de 1917; Project Gutenberg #13507.',
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-key1-10",
            "redaccion-key1-11",
            "redaccion-key1-12",
            "redaccion-key1-13",
            "redaccion-key1-14"
          ]
        },
        {
          id: "redaccion-key1-g3",
          encabezado: "Utilice el siguiente texto (Segmento III) para contestar los ejercicios del 15 al 20.",
          cuerpo: "(1) El borique\xF1o, ayudado de las mujeres, trabajaba el venenoso tub\xE9rculo de la *yucub\xEDa* para obtener su alimenticia harina. (2) Lavada la *yuca* y raspada la pel\xEDcula externa con una conchita de almejas, llamada *caguar\xE1*, reduc\xEDanla \xE1 una grosera harina, la *catib\xEDa*, (3) rayando el tub\xE9rculo en las asperezas de una tabla cuadrilonga de palma de yagua, sembrada de piedrecitas sil\xEDceas, que llamaban *guayo*. (4) Recog\xEDan los borique\xF1os la harina de la yuca en un sitio \xF3 artesa, llamado *guarikit\xE9n*, seg\xFAn iban rallando los tub\xE9rculos. (5) Luego, echaban esta harinosa masa en un saquito hecho de empleita de palmera, llamado *sibuc\xE1n*, (6) el cual colgaban de un \xE1rbol, (7) y dos indios \xF3 indias, mediante un palo enganchado en el otro extremo de la manga, seg\xFAn refiere Las Casas, \xF3 ayudado del peso de grandes piedras, como dice Oviedo, esprim\xEDan el saquito, (8) para extraer de la yuca el jugo venenoso, llamado *naiboa*. (9) Retirado el mort\xEDfero zumo, tomaban el farin\xE1ceo producto y lo cern\xEDan en el *jibi*, una especie de cedazo hecho de ca\xF1itas muy finas de carrizo; (10) obteniendo as\xED muy buena harina, (11) la que extend\xEDan en panes redondos, del grueso de dos dedos, en una cazuela \xF3 plato llano de barro, llamado *bur\xE9n*, (12) que pon\xEDan al fuego sobre piedras, (13) dando vueltas \xE1 las tortas con una tablilla, llamada *k\xFCisa*, hasta que el pan *casab\xED* quedaba hecho. (14) Con la mejor flor de harina de yuca hac\xEDan un casabe selecto, muy blanco, que llamaban *xau-xau*. (15) Sab\xEDan tambi\xE9n extraer el almid\xF3n de la harina de yuca, cuyo producto llamaban *anaiboa* y la utilizaban en sus comidas. (16) Era toda una industria de panader\xEDa, tanto \xF3 m\xE1s complicada que la de nuestros d\xEDas con la harina de trigo, (17) cuyo origen se pierde tambi\xE9n en la noche de los tiempos prehist\xF3ricos.",
          fuente: "Fuente: Cayetano Coll y Toste, Prehistoria de Puerto-Rico (1907), cap. VIII. San Juan, Tip. Bolet\xEDn Mercantil, 1907; Project Gutenberg #73089.",
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-key1-15",
            "redaccion-key1-16",
            "redaccion-key1-17",
            "redaccion-key1-18",
            "redaccion-key1-19",
            "redaccion-key1-20"
          ]
        },
        {
          id: "redaccion-key1-g4",
          encabezado: "Utilice el siguiente texto (Segmento IV) para contestar los ejercicios del 21 al 25.",
          cuerpo: "(1) Ning\xFAn fil\xF3sofo, estadista, sabio \xF3 poeta alcanza la genialidad mientras en su medio se siente ex\xF3tico \xF3 inoportuno; (2) necesita condiciones propicias de tiempo y de lugar para que su aptitud desempe\xF1e una funci\xF3n. (3) El ambiente constituye el \xABclima\xBB del genio y la oportunidad marca su \xABhora\xBB. (4) Sin ellos ning\xFAn cerebro excepcional puede elevarse \xE1 la genialidad; (5) pero el uno y la otra no bastan para creerla en un cerebro mediocre.\n\n(6) Nacen muchos ingenios excelentes en cada siglo. (7) Uno, entre cien, encuentra tal clima y tal hora que lo destina fatalmente \xE1 la culminaci\xF3n: (8) es como si la buena semilla cayera en terreno f\xE9rtil y en v\xEDsperas de lluvia. (9) \xC9se es el secreto de su gloria: coincidir con la oportunidad que necesita de \xE9l. (10) Se entreabre y crece, sintetizando un ideal impl\xEDcito en el porvenir inminente \xF3 remoto: presinti\xE9ndolo, instituy\xE9ndolo, ense\xF1\xE1ndolo, ilumin\xE1ndolo, imponi\xE9ndolo.\n\n(11) El genio no es un azar ni una enfermedad; ni es, tampoco, un capricho intercalado en el curso de la historia. (12) Es una convergencia de aptitudes personales y de circunstancias infinitas. (13) Cuando una raza, un arte, una ciencia \xF3 un credo preparan su advenimiento \xF3 atraviesan por una renovaci\xF3n fundamental, \xE9l aparece, extraordinario, personificando nuevas orientaciones de los pueblos \xF3 de las ideas. (14) Las anuncia como artista \xF3 profeta, las desentra\xF1a como inventor \xF3 fil\xF3sofo, las emprende como conquistador \xF3 estadista. (15) Sus obras le sobreviven y permiten reconocer su huella \xE1 trav\xE9s del tiempo. (16) Es rectil\xEDneo \xE9 incontrastable porque encuentra su clima y su hora: vuela y vuela, superior \xE1 todos los obst\xE1culos, hasta alcanzar la genialidad. (17) Llegando \xE1 deshoras vivir\xEDa inquieto, fluctuante, desorientado; ser\xEDa siempre intr\xEDnsecamente un ingenio, podr\xEDa llegar al talento si se acomodara \xE1 alguna de sus vocaciones adventicias, pero no ser\xEDa un genio. (18) No podr\xEDa serlo. Nunca.",
          fuente: 'Fuente: Jos\xE9 Ingenieros, El hombre mediocre (1913), cap. VIII, "El clima del genio", p\xE1rrafos 3-5. Madrid, Renacimiento; Project Gutenberg #64974.',
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-key1-21",
            "redaccion-key1-22",
            "redaccion-key1-23",
            "redaccion-key1-24",
            "redaccion-key1-25"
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
    "lectura-key1-1": {
      id: "lectura-key1-1",
      parte: "lectura",
      numero: 1,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Csaetas\u201D (l\xEDnea 8) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "manecillas."
        },
        {
          id: "B",
          texto: "rayos."
        },
        {
          id: "C",
          texto: "chispas."
        },
        {
          id: "D",
          texto: "se\xF1ales."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. Una \u201Csaeta\u201D es, en primer lugar, una flecha; aqu\xED el narrador la usa en sentido figurado, porque habla de \u201Clas luminosas saetas que her\xEDan sus pupilas\u201D: lo que hiere los ojos del caballo es la luz del sol. La opci\xF3n (A), manecillas, es el distractor m\xE1s fuerte, ya que es otra acepci\xF3n real de \u201Csaeta\u201D (las agujas del reloj), pero no tiene relaci\xF3n con la luz. Las opciones (C), chispas, y (D), se\xF1ales, no se ajustan, porque en la escena no hay fuego ni avisos. Por lo tanto, la respuesta correcta es la (B), rayos."
    },
    "lectura-key1-2": {
      id: "lectura-key1-2",
      parte: "lectura",
      numero: 2,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Cronzal\u201D (l\xEDnea 36) se refiere a",
      opciones: [
        {
          id: "A",
          texto: "l\xE1tigo."
        },
        {
          id: "B",
          texto: "freno."
        },
        {
          id: "C",
          texto: "cuerda."
        },
        {
          id: "D",
          texto: "silla."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. El caballerizo llega \u201Ccon un rollo de cuerdas debajo del brazo\u201D, ata al caballo \u201Cpor el cuello\u201D y luego avanza \u201Ctirando del ronzal\u201D; el ronzal es, entonces, la cuerda con la que se lleva al animal. La opci\xF3n (B), freno, es el distractor m\xE1s fuerte, porque tambi\xE9n sirve para guiar un caballo, pero va en la boca y no se ata al cuello. Las opciones (A), l\xE1tigo, y (D), silla, no corresponden, ya que nadie azota ni monta al caballo. As\xED, la respuesta correcta es la (C), cuerda."
    },
    "lectura-key1-3": {
      id: "lectura-key1-3",
      parte: "lectura",
      numero: 3,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Ccenagosa\u201D (l\xEDnea 59) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "fangosa."
        },
        {
          id: "B",
          texto: "salobre."
        },
        {
          id: "C",
          texto: "tibia."
        },
        {
          id: "D",
          texto: "escasa."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. \u201CCenagosa\u201D viene de \u201Ccieno\u201D, el lodo que se forma en el fondo del agua estancada; el texto habla de \u201Cdiminutas charcas de agua cenagosa\u201D en una hondonada que el est\xEDo seca, es decir, de agua revuelta con tierra. La opci\xF3n (D), escasa, es el distractor m\xE1s fuerte, porque las charcas son \u201Cdiminutas\u201D, pero ese dato lo da el adjetivo de \u201Ccharcas\u201D, no el de \u201Cagua\u201D. La (B), salobre, alude a un sabor del que el texto no dice nada, y la (C), tibia, describe una temperatura del agua que el texto no menciona. En consecuencia, la mejor opci\xF3n es la (A), fangosa."
    },
    "lectura-key1-4": {
      id: "lectura-key1-4",
      parte: "lectura",
      numero: 4,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las siguientes opciones resume MEJOR la lectura?",
      opciones: [
        {
          id: "A",
          texto: "La lucha de un caballo por adaptarse a la luz"
        },
        {
          id: "B",
          texto: "El trabajo de un caballo en las galer\xEDas de una mina"
        },
        {
          id: "C",
          texto: "El abandono de un caballo viejo fuera de la mina"
        },
        {
          id: "D",
          texto: "La b\xFAsqueda de agua de un caballo en la llanura"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de resumen. El fragmento empieza con el caballo deslumbrado en la superficie, sigue con el caballerizo que lo lleva a la llanura y se cierra con la hondonada sin agua accesible donde el conductor lo abandona. La opci\xF3n (A) es el distractor m\xE1s fuerte, pero solo resume los primeros p\xE1rrafos. La (B) se refiere a la vida anterior del caballo, que el fragmento solo evoca cuando recuerda \u201Clas l\xE1mparas de seguridad\u201D y los t\xFAneles. La (D) a\xF1ade una b\xFAsqueda que no aparece, pues las charcas son \u201Cinaccesibles\u201D y el caballo no llega a buscarlas. Por eso, la respuesta correcta es la (C), ya que todo el fragmento conduce a que un animal viejo y cojo, ya fuera de la mina, sea llevado a la llanura y abandonado."
    },
    "lectura-key1-5": {
      id: "lectura-key1-5",
      parte: "lectura",
      numero: 5,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, se puede INFERIR que la luz del sol cegaba al caballo porque",
      opciones: [
        {
          id: "A",
          texto: "una enfermedad le hab\xEDa da\xF1ado la vista hac\xEDa tiempo."
        },
        {
          id: "B",
          texto: "hab\xEDa pasado mucho tiempo en la penumbra de la mina."
        },
        {
          id: "C",
          texto: "el humo de la mina enturbiaba el aire de la superficie."
        },
        {
          id: "D",
          texto: "las moscas que lo acosaban le imped\xEDan abrir los ojos."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias. El narrador llama a las pupilas del caballo \u201Cpupilas de nict\xE1lope\u201D, propias de quien ve mejor en la sombra, y a\xF1ade que eran \u201Cincapaces de soportar otra luz que la d\xE9bil y mortecina de las l\xE1mparas de seguridad\u201D. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque el cuerpo del animal est\xE1 \u201Clleno de lacras\u201D, pero el texto no relaciona esas lacras con la vista. La (C) contradice el texto, que habla de \u201Cla transparencia del aire\u201D. La (D) confunde dos molestias: las moscas lo acosan, pero el texto atribuye la ceguera a la \u201Cv\xEDvida claridad\u201D del aire. Por lo tanto, la respuesta correcta es la (B): tras mucho tiempo en la penumbra de la mina, sus ojos ya no toleraban la luz."
    },
    "lectura-key1-6": {
      id: "lectura-key1-6",
      parte: "lectura",
      numero: 6,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "De la lectura se puede INFERIR que, ya en la superficie, el caballo",
      opciones: [
        {
          id: "A",
          texto: "se tranquilizaba al sentir por fin el aire libre."
        },
        {
          id: "B",
          texto: "reconoc\xEDa poco a poco los objetos que lo rodeaban."
        },
        {
          id: "C",
          texto: "se orientaba gracias al olfato entre los obst\xE1culos."
        },
        {
          id: "D",
          texto: "conservaba los h\xE1bitos que adquiri\xF3 en las galer\xEDas."
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias. Ya en la superficie, el caballo choca con la valla y retrocede, y \u201CAl andar levantaba los cascos doblando los jarretes como si caminase a\xFAn entre las traviesas de la v\xEDa\u201D: su cuerpo repite, en la superficie, los movimientos que aprendi\xF3 en los t\xFAneles. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque el caballo se mueve entre objetos propios de la mina, como \u201Clas vagonetas y las vigas de la cabr\xEDa\u201D; sin embargo, el narrador supone que por su cerebro cruzaba \u201Cla vaga idea\u201D de estar donde \u201Cun impenetrable velo rojo le ocultaba los objetos que le eran familiares\u201D, es decir, no los reconoce. La (A) contradice los \u201Cbreves resoplidos de inquietud\u201D, y la (C) no se sostiene: aunque \u201Colfate\xF3 el muro\u201D, enseguida \u201Cnuevos obst\xE1culos se interpusieron a su paso\u201D. As\xED, la respuesta correcta es la (D)."
    },
    "lectura-key1-7": {
      id: "lectura-key1-7",
      parte: "lectura",
      numero: 7,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: "L\xEDneas 5-8 (\u201CDeslumbrado... delanteras\u201D)"
        },
        {
          id: "B",
          texto: "L\xEDneas 16-18 (\u201CPareci\xF3 sorprendido... de inquietud\u201D)"
        },
        {
          id: "C",
          texto: "L\xEDneas 22-24 (\u201CAl andar... de arrastre\u201D)"
        },
        {
          id: "D",
          texto: "L\xEDneas 33-36 (\u201CSu estad\xEDa... del ronzal\u201D)"
        }
      ],
      clave: "C",
      retroalimentacion: "En este ejercicio de an\xE1lisis, interpretaci\xF3n e inferencias se eval\xFAa la identificaci\xF3n de evidencias en el texto para validar las inferencias. La opci\xF3n (A) muestra que la luz lo deslumbraba y que agachaba la cabeza, pero no relaciona su manera de moverse con la mina. La (B) es el distractor m\xE1s fuerte, porque describe c\xF3mo reacciona el caballo ante el obst\xE1culo, pero muestra su inquietud, no h\xE1bitos de la mina. La (D) describe al caballerizo que se lo lleva, no la conducta del animal. La mejor opci\xF3n es la (C), porque es el \xFAnico pasaje que compara su andar con el de la mina: levantaba los cascos \u201Ccomo si caminase a\xFAn entre las traviesas de la v\xEDa de un t\xFAnel de arrastre\u201D."
    },
    "lectura-key1-8": {
      id: "lectura-key1-8",
      parte: "lectura",
      numero: 8,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "En la lectura, la expresi\xF3n \u201Ccomo un ciego que ha perdido su lazarillo\u201D (l\xEDneas 21-22) es un ejemplo de",
      opciones: [
        {
          id: "A",
          texto: "met\xE1fora."
        },
        {
          id: "B",
          texto: "s\xEDmil."
        },
        {
          id: "C",
          texto: "hip\xE9rbole."
        },
        {
          id: "D",
          texto: "personificaci\xF3n."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis literario, espec\xEDficamente de figuras ret\xF3ricas. La met\xE1fora identifica directamente un elemento con otro sin usar un nexo comparativo; la hip\xE9rbole exagera de forma intencional; la personificaci\xF3n atribuye cualidades humanas a seres o cosas que no las tienen. En la expresi\xF3n, el narrador compara al caballo, que \u201Ciba y ven\xEDa entre las pilas de madera, las vagonetas y las vigas\u201D, con \u201Cun ciego que ha perdido su lazarillo\u201D, y lo hace mediante el nexo \u201Ccomo\u201D. La opci\xF3n (A), met\xE1fora, es el distractor m\xE1s fuerte, porque tambi\xE9n hay una relaci\xF3n de semejanza, pero aqu\xED la comparaci\xF3n es expl\xEDcita. La (C) no corresponde, ya que la imagen describe con exactitud la desorientaci\xF3n del animal sin exagerarla, y la (D) tampoco, porque no se atribuyen al caballo acciones humanas: solo se le compara con un ser humano. Por lo tanto, la respuesta correcta es la (B), s\xEDmil, que compara dos elementos mediante un nexo como \u201Ccomo\u201D, \u201Ccual\u201D o \u201Csemejante a\u201D."
    },
    "lectura-key1-9": {
      id: "lectura-key1-9",
      parte: "lectura",
      numero: 9,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "En la lectura, la expresi\xF3n \u201Caquella presa que les deparaba su buena estrella\u201D (l\xEDneas 46-47) se refiere a que los buitres",
      opciones: [
        {
          id: "A",
          texto: "ve\xEDan al caballo como un regalo de la suerte."
        },
        {
          id: "B",
          texto: "consideraban al caballo una presa dif\xEDcil de alcanzar."
        },
        {
          id: "C",
          texto: "atacaban a los animales que ya hab\xEDan muerto."
        },
        {
          id: "D",
          texto: "tem\xEDan acercarse a un animal que segu\xEDa vivo."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias. Tener \u201Cbuena estrella\u201D significa tener suerte; los buitres, que \u201Cacechaban ya aquella presa\u201D, ven en el caballo moribundo un alimento que les llega sin esfuerzo. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque los buitres aparecen \u201Ccomo puntos casi imperceptibles perdidos en el vac\xEDo\u201D, lejos del caballo; sin embargo, el animal \u201Ccojeaba atrozmente\u201D y no podr\xEDa escapar. La (C) es falsa: el caballo todav\xEDa est\xE1 vivo, es un \u201Candrajo de carne palpitante\u201D, y aun as\xED los buitres ya lo acechan. La (D) contradice el adjetivo \u201Cvoraces\u201D y el verbo \u201Cacechaban\u201D: los buitres esperan, no temen. Por lo tanto, la respuesta correcta es la (A): para los buitres, el caballo es un regalo de la suerte."
    },
    "lectura-key1-10": {
      id: "lectura-key1-10",
      parte: "lectura",
      numero: 10,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, el conductor le dio una palmada al caballo en el anca para que",
      opciones: [
        {
          id: "A",
          texto: "se detuviera al borde de la hondonada."
        },
        {
          id: "B",
          texto: "buscara el camino de regreso a la mina."
        },
        {
          id: "C",
          texto: "bebiera el agua de la hondonada."
        },
        {
          id: "D",
          texto: "siguiera su camino sin el conductor."
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de causa y finalidad. El texto dice que el conductor deshizo el nudo, imparti\xF3 la palmada \u201Cpara obligarlo a continuar adelante\u201D, dio media vuelta y regres\xF3 solo. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque alguien regresa, pero quien \u201Cse march\xF3 por donde hab\xEDa venido\u201D es el conductor, no el caballo. La (A) confunde al caballo con el conductor, que es quien \u201Cse detuvo al borde de una depresi\xF3n del terreno\u201D. La (C) no tiene apoyo: nada indica que el conductor quisiera que bebiera, y las charcas son \u201Cinaccesibles para cualquier animal\u201D. En consecuencia, la mejor opci\xF3n es la (D): la palmada busca que el caballo siga su camino mientras el conductor se va."
    },
    "lectura-key1-11": {
      id: "lectura-key1-11",
      parte: "lectura",
      numero: 11,
      grupo: "lectura-key1-g1",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, durante el est\xEDo la hondonada",
      opciones: [
        {
          id: "A",
          texto: "conservaba la capa de agua de las lluvias."
        },
        {
          id: "B",
          texto: "ten\xEDa vegetaci\xF3n verde y abundante."
        },
        {
          id: "C",
          texto: "reten\xEDa un poco de humedad en el fondo."
        },
        {
          id: "D",
          texto: "ofrec\xEDa charcas a los animales m\xE1s \xE1giles."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de detalles. El \xFAltimo p\xE1rrafo explica que la hondonada se cubr\xEDa de agua en la \xE9poca de las lluvias, pero que \u201Clos calores del est\xEDo la evaporaban r\xE1pidamente\u201D, y a\xF1ade: \u201CEn las partes bajas conserv\xE1base alg\xFAn resto de humedad\u201D. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque en las lluvias la hondonada \u201Cera cubierta por una capa de agua\u201D; sin embargo, en el est\xEDo esa agua desaparec\xEDa. La (B) contradice que all\xED crecieran apenas \u201Cpeque\xF1os arbustos espinosos y uno que otro manojo de yerba reseca y polvorienta\u201D. La (D) es falsa, ya que las charcas son inaccesibles \u201Cpara cualquier animal por \xE1gil y vigoroso que fuese\u201D. Por eso, la respuesta correcta es la (C), que reformula ese dato."
    },
    "lectura-key1-12": {
      id: "lectura-key1-12",
      parte: "lectura",
      numero: 12,
      grupo: "lectura-key1-g2",
      tipo: "opcion",
      enunciado: "De acuerdo con la lectura, el magma es",
      opciones: [
        {
          id: "A",
          texto: "roca derretida del interior terrestre."
        },
        {
          id: "B",
          texto: "gas que sube desde la corteza terrestre."
        },
        {
          id: "C",
          texto: "ceniza que expulsan los volcanes activos."
        },
        {
          id: "D",
          texto: "lava que se enfr\xEDa en la superficie."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de detalles presentados en una nota al pie. La nota define el magma como una \u201Cmasa de roca fundida que se encuentra en el interior de la Tierra\u201D. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque el texto dice que el magma \u201Clibera di\xF3xido de carbono y otros gases que suben a la superficie\u201D; sin embargo, el gas es lo que el magma libera, no el magma mismo. La (C) confunde el magma con la ceniza que cae \u201CA mayor distancia\u201D tras una explosi\xF3n. La (D) confunde el magma con la lava, que es lo que sale y se enfr\xEDa fuera; la nota lo sit\xFAa \u201Cen el interior de la Tierra\u201D. Por lo tanto, la respuesta correcta es la (A), que reformula la nota: roca derretida del interior de la Tierra."
    },
    "lectura-key1-13": {
      id: "lectura-key1-13",
      parte: "lectura",
      numero: 13,
      grupo: "lectura-key1-g2",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Cfrondosos\u201D (l\xEDnea 10) se refiere a",
      opciones: [
        {
          id: "A",
          texto: "muy altos."
        },
        {
          id: "B",
          texto: "cubiertos de flores."
        },
        {
          id: "C",
          texto: "abundantes en hojas."
        },
        {
          id: "D",
          texto: "de tronco grueso."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. El texto explica que los \xE1rboles que absorben el di\xF3xido de carbono \u201Cse vuelven m\xE1s verdes y frondosos\u201D, cambio visible desde los sat\xE9lites. \u201CFrondoso\u201D viene de \u201Cfronda\u201D, el conjunto de hojas de una planta. La opci\xF3n (A), muy altos, es el distractor m\xE1s fuerte, porque un \xE1rbol frondoso suele parecer grande, pero la palabra se refiere al follaje y no a la altura. La (B), cubiertos de flores, y la (D), de tronco grueso, no se relacionan con \u201Cel cambio en las hojas\u201D que el texto describe. As\xED, la respuesta correcta es la (C), abundantes en hojas."
    },
    "lectura-key1-14": {
      id: "lectura-key1-14",
      parte: "lectura",
      numero: 14,
      grupo: "lectura-key1-g2",
      tipo: "opcion",
      enunciado: "En la lectura, la expresi\xF3n \u201Cinstrumentos aerotransportados\u201D (l\xEDneas 12-13) se refiere a",
      opciones: [
        {
          id: "A",
          texto: "sat\xE9lites que giran alrededor de la Tierra."
        },
        {
          id: "B",
          texto: "aparatos de medici\xF3n que viajan en aeronaves."
        },
        {
          id: "C",
          texto: "sensores instalados en las laderas de los volcanes."
        },
        {
          id: "D",
          texto: "equipos que miden la calidad del aire."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. La palabra \u201Caerotransportados\u201D une \u201Caero-\u201D, aire, y \u201Ctransportados\u201D, llevados: son instrumentos llevados por el aire en aeronaves. El texto los presenta \u201Cjunto con\u201D las im\xE1genes de sat\xE9lites como el Landsat 8, es decir, como un recurso distinto. Por eso, la opci\xF3n (A) es el distractor m\xE1s fuerte, pero confunde los dos medios que el texto separa. La (C) contradice el prefijo, porque un sensor fijo en una ladera no viaja por el aire, y la (D) toma \u201Caero-\u201D como si se refiriera a la calidad del aire. Por lo tanto, la respuesta correcta es la (B)."
    },
    "lectura-key1-15": {
      id: "lectura-key1-15",
      parte: "lectura",
      numero: 15,
      grupo: "lectura-key1-g2",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Csusceptibles\u201D (l\xEDnea 17) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "cercanas."
        },
        {
          id: "B",
          texto: "ajenas."
        },
        {
          id: "C",
          texto: "habituadas."
        },
        {
          id: "D",
          texto: "expuestas."
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. El texto afirma que el diez por ciento de la poblaci\xF3n vive en \u201Czonas susceptibles a riesgos ocasionados por los volcanes\u201D, y luego enumera esos peligros. La opci\xF3n (A), cercanas, es el distractor m\xE1s fuerte, porque el texto habla de quienes viven \u201Ca pocos kil\xF3metros de una erupci\xF3n\u201D, pero la palabra no indica distancia, sino estar a merced del peligro. La (B), ajenas, dice lo contrario, pues all\xED los pobladores enfrentan \u201Cpeligros\u201D, y la (C), habituadas, supone una costumbre que el texto no menciona. Por eso, la respuesta correcta es la (D), expuestas."
    },
    "lectura-key1-16": {
      id: "lectura-key1-16",
      parte: "lectura",
      numero: 16,
      grupo: "lectura-key1-g2",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, \xBFqu\xE9 peligros enfrentan quienes viven lejos de una erupci\xF3n?",
      opciones: [
        {
          id: "A",
          texto: "La expulsi\xF3n de rocas y la ca\xEDda de polvo"
        },
        {
          id: "B",
          texto: "Las oleadas de gases calientes y los tsunamis"
        },
        {
          id: "C",
          texto: "Los derrumbes de terreno y la ca\xEDda de ceniza"
        },
        {
          id: "D",
          texto: "Los deslizamientos de tierra y los gases t\xF3xicos"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de detalles. El texto separa dos grupos: quienes est\xE1n \u201Ca pocos kil\xF3metros de una erupci\xF3n\u201D enfrentan la expulsi\xF3n de rocas y polvo y oleadas de gases, mientras que, \u201CA mayor distancia\u201D, los riesgos son \u201Cdeslizamientos de tierra, lluvia de cenizas y tsunamis\u201D. La opci\xF3n (D) es el distractor m\xE1s fuerte, porque su primer elemento es correcto, pero los gases t\xF3xicos pertenecen al grupo cercano. La (B) comete el mismo error a la inversa: acierta con los tsunamis y falla con los gases. La (A) describe solo los peligros de la cercan\xEDa. Por lo tanto, la respuesta correcta es la (C), la \xFAnica cuyos dos elementos, derrumbes y ceniza, corresponden a la distancia mayor."
    },
    "lectura-key1-17": {
      id: "lectura-key1-17",
      parte: "lectura",
      numero: 17,
      grupo: "lectura-key1-g2",
      tipo: "opcion",
      enunciado: "De la lectura se puede INFERIR que detectar desde el espacio el cambio en los \xE1rboles",
      opciones: [
        {
          id: "A",
          texto: "permitir\xEDa impedir que un volc\xE1n entre en erupci\xF3n."
        },
        {
          id: "B",
          texto: "servir\xEDa para alertar a tiempo a la poblaci\xF3n."
        },
        {
          id: "C",
          texto: "reemplazar\xEDa la vigilancia de los volcanes desde tierra."
        },
        {
          id: "D",
          texto: "revelar\xEDa la cantidad de magma de cada volc\xE1n."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias. El texto afirma que el cambio en las hojas \u201Cpuede indicar el momento en que un volc\xE1n cercano se est\xE1 volviendo m\xE1s activo\u201D y que las primeras se\xF1ales son \u201Ccruciales para la seguridad p\xFAblica\u201D; si los sat\xE9lites detectan esas se\xF1ales, la poblaci\xF3n puede ser advertida antes. La opci\xF3n (C) es el distractor m\xE1s fuerte, porque los sat\xE9lites vigilan desde el espacio; sin embargo, el texto no menciona la vigilancia desde tierra ni propone sustituirla. La (A) contradice que \u201CNo hay forma de prevenir las erupciones de los volcanes\u201D. La (D) tampoco: el texto no dice que los sat\xE9lites midan el magma, sino sus efectos en los \xE1rboles. Por eso, la respuesta correcta es la (B), que une la detecci\xF3n temprana con la protecci\xF3n de las personas."
    },
    "lectura-key1-18": {
      id: "lectura-key1-18",
      parte: "lectura",
      numero: 18,
      grupo: "lectura-key1-g2",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: "L\xEDneas 1-4 (\u201CLos cient\xEDficos... erupci\xF3n\u201D)"
        },
        {
          id: "B",
          texto: "L\xEDneas 9-10 (\u201CLos \xE1rboles... frondosos\u201D)"
        },
        {
          id: "C",
          texto: "L\xEDneas 16-18 (\u201CEl diez por ciento... volcanes\u201D)"
        },
        {
          id: "D",
          texto: "L\xEDneas 24-27 (\u201CNo hay forma... seguridad p\xFAblica\u201D)"
        }
      ],
      clave: "D",
      retroalimentacion: "En este ejercicio de an\xE1lisis, interpretaci\xF3n e inferencias se eval\xFAa la identificaci\xF3n de evidencias en el texto para validar las inferencias. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque explica que el cambio en las hojas puede anunciar una erupci\xF3n, pero solo repite la premisa del enunciado y no habla de proteger a las personas. La (B) describe c\xF3mo reaccionan los \xE1rboles al di\xF3xido de carbono, sin relaci\xF3n con la alerta. La (C) muestra cu\xE1ntas personas viven en zonas de riesgo, aunque no dice para qu\xE9 sirve detectar las se\xF1ales. La mejor opci\xF3n es la (D), porque une la imposibilidad de evitar las erupciones con la utilidad de anticiparlas: \u201CNo hay forma de prevenir las erupciones de los volcanes, lo que hace que las primeras se\xF1ales de actividad volc\xE1nica sean cruciales para la seguridad p\xFAblica\u201D."
    },
    "lectura-key1-19": {
      id: "lectura-key1-19",
      parte: "lectura",
      numero: 19,
      grupo: "lectura-key1-g3",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, las altas temperaturas son un problema para las c\xE9lulas complejas porque",
      opciones: [
        {
          id: "A",
          texto: "pueden da\xF1ar partes vitales de la c\xE9lula."
        },
        {
          id: "B",
          texto: "alteran el pH del agua en que viven."
        },
        {
          id: "C",
          texto: "aceleran su reproducci\xF3n por divisi\xF3n."
        },
        {
          id: "D",
          texto: "les impiden desplazarse en busca de alimento."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de causa y efecto. El primer p\xE1rrafo explica que las altas temperaturas \u201Cpueden causar la destrucci\xF3n de componentes celulares esenciales\u201D, lo cual es un problema para las c\xE9lulas con estructuras complejas, como un n\xFAcleo con informaci\xF3n gen\xE9tica delicada. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque el texto menciona \u201Cniveles de pH extremos\u201D, pero como otra condici\xF3n extrema, no como efecto del calor. La (C) no tiene apoyo, ya que el texto no dice que el calor acelere la reproducci\xF3n, y la (D) tampoco: la ameba \u201Cse desplaza en busca de alimento\u201D aun a 64 grados. Por lo tanto, la respuesta correcta es la (A): el calor da\xF1a partes de la c\xE9lula sin las cuales esta no puede vivir."
    },
    "lectura-key1-20": {
      id: "lectura-key1-20",
      parte: "lectura",
      numero: 20,
      grupo: "lectura-key1-g3",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Cprevio\u201D (l\xEDnea 20) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "provisional."
        },
        {
          id: "B",
          texto: "posterior."
        },
        {
          id: "C",
          texto: "anterior."
        },
        {
          id: "D",
          texto: "oficial."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. El texto presenta un r\xE9cord nuevo, 63 grados, y luego menciona \u201CEl l\xEDmite previo para los eucariotas, establecido en 60 grados\u201D: es el l\xEDmite que exist\xEDa antes del descubrimiento. La opci\xF3n (A), provisional, es el distractor m\xE1s fuerte, porque el l\xEDmite de 60 grados fue superado; pero \u201Cprevio\u201D indica que exist\xEDa antes, no que fuera temporal. La (B), posterior, invierte la relaci\xF3n de tiempo, y la (D), oficial, indica qui\xE9n reconoce el l\xEDmite, no cu\xE1ndo reg\xEDa, que es lo que expresa \u201Cprevio\u201D. Por eso, la respuesta correcta es la (C), anterior."
    },
    "lectura-key1-21": {
      id: "lectura-key1-21",
      parte: "lectura",
      numero: 21,
      grupo: "lectura-key1-g3",
      tipo: "opcion",
      enunciado: "De acuerdo con la lectura, los eucariotas son organismos",
      opciones: [
        {
          id: "A",
          texto: "que resisten temperaturas muy altas sin morir."
        },
        {
          id: "B",
          texto: "con c\xE9lulas que poseen un n\xFAcleo bien definido."
        },
        {
          id: "C",
          texto: "que habitan en las aguas termales."
        },
        {
          id: "D",
          texto: "cuya informaci\xF3n gen\xE9tica resiste el calor."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de detalles presentados en una nota al pie. La nota define a los eucariotas como organismos cuyas c\xE9lulas tienen \u201Cen su interior un n\xFAcleo celular diferenciado\u201D. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque la lectura trata de un eucariota que resiste el calor, pero esa es una propiedad de la ameba de fuego y no de todo el grupo; de hecho, el calor es un problema para estas c\xE9lulas. La (C) a\xF1ade una restricci\xF3n de h\xE1bitat que la nota no contiene, y la (D) contradice el primer p\xE1rrafo: el calor puede causar \u201Cla destrucci\xF3n de componentes celulares esenciales\u201D en c\xE9lulas cuyo n\xFAcleo guarda informaci\xF3n gen\xE9tica \u201Cdelicada\u201D. Por lo tanto, la respuesta correcta es la (B), que reformula la definici\xF3n de la nota."
    },
    "lectura-key1-22": {
      id: "lectura-key1-22",
      parte: "lectura",
      numero: 22,
      grupo: "lectura-key1-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l es el prop\xF3sito principal de la lectura?",
      opciones: [
        {
          id: "A",
          texto: "Explicar por qu\xE9 el calor destruye las c\xE9lulas complejas"
        },
        {
          id: "B",
          texto: "Describir c\xF3mo se estudia la vida en otros planetas"
        },
        {
          id: "C",
          texto: "Comparar la ameba de fuego con hongos y algas rojas"
        },
        {
          id: "D",
          texto: "Informar sobre un organismo complejo resistente al calor"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente del prop\xF3sito del texto. La lectura da a conocer el hallazgo de la Incendiamoeba cascadensis, un eucariota que se reproduce a 63 grados, y explica para qu\xE9 sirve estudiar organismos como este. La opci\xF3n (A) es el distractor m\xE1s fuerte, pero el da\xF1o que el calor causa a las c\xE9lulas es solo el punto de partida del primer p\xE1rrafo. La (B) toma el tema del tercer p\xE1rrafo, que explica para qu\xE9 sirve estudiar organismos extrem\xF3filos, no de qu\xE9 trata la lectura. La (C) reduce el texto a un dato: los hongos y las algas rojas aparecen solo como referencia del r\xE9cord anterior. Por eso, la respuesta correcta es la (D), porque recoge el n\xFAcleo de la lectura: el hallazgo de un eucariota que resiste un calor r\xE9cord."
    },
    "lectura-key1-23": {
      id: "lectura-key1-23",
      parte: "lectura",
      numero: 23,
      grupo: "lectura-key1-g3",
      tipo: "opcion",
      enunciado: "Seg\xFAn la gr\xE1fica, \xBFqu\xE9 afirmaci\xF3n sobre los l\xEDmites de la ameba de fuego es correcta?",
      opciones: [
        {
          id: "A",
          texto: "El de reproducci\xF3n est\xE1 18 grados sobre el umbral term\xF3filo"
        },
        {
          id: "B",
          texto: "El de actividad est\xE1 1 grado bajo el r\xE9cord de los hongos"
        },
        {
          id: "C",
          texto: "El de actividad est\xE1 2 grados sobre el de reproducci\xF3n"
        },
        {
          id: "D",
          texto: "El de reproducci\xF3n est\xE1 19 grados sobre el umbral term\xF3filo"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de an\xE1lisis de informaci\xF3n cuantitativa o de gr\xE1ficos, espec\xEDficamente de interpretaci\xF3n de gr\xE1ficas. La gr\xE1fica muestra que la ameba de fuego se reproduce hasta 63 \xB0C y que el umbral para considerar term\xF3filo a un organismo es de 45 \xB0C, un dato que no aparece en el texto; la diferencia es de 18 grados. La opci\xF3n (D) es el distractor m\xE1s fuerte, porque 19 grados resulta de tomar la temperatura a la que la ameba permanece activa, 64 \xB0C, y no la de reproducci\xF3n. La (B) yerra el sentido y la cifra: el l\xEDmite de actividad, 64 \xB0C, est\xE1 4 grados por encima de los 60 \xB0C del r\xE9cord. La (C) yerra la diferencia: entre las dos barras de la ameba hay solo 1 grado (64 \u2212 63). Por lo tanto, la respuesta correcta es la (A), que se obtiene al restar 45 de 63."
    },
    "lectura-key1-24": {
      id: "lectura-key1-24",
      parte: "lectura",
      numero: 24,
      grupo: "lectura-key1-g3",
      tipo: "opcion",
      enunciado: "Seg\xFAn la gr\xE1fica, \xBFcu\xE1ntos grados por encima del r\xE9cord de hongos y algas rojas est\xE1 el l\xEDmite de reproducci\xF3n de la ameba de fuego?",
      opciones: [
        {
          id: "A",
          texto: "1 grado"
        },
        {
          id: "B",
          texto: "3 grados"
        },
        {
          id: "C",
          texto: "4 grados"
        },
        {
          id: "D",
          texto: "15 grados"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis de informaci\xF3n cuantitativa o de gr\xE1ficos, espec\xEDficamente de c\xE1lculo a partir de una gr\xE1fica. Las barras que pide comparar el enunciado son el l\xEDmite de reproducci\xF3n de la ameba, 63 \xB0C, y el r\xE9cord de hongos y algas rojas, 60 \xB0C; la resta da 3 grados. La opci\xF3n (C), 4 grados, es el distractor m\xE1s fuerte, porque resulta de tomar la temperatura m\xE1xima a la que la ameba permanece activa, 64 \xB0C, y no la de reproducci\xF3n. La (A), 1 grado, compara las dos barras de la ameba entre s\xED, y la (D), 15 grados, compara el r\xE9cord de hongos y algas rojas con el umbral term\xF3filo de 45 \xB0C. La mejor opci\xF3n es la (B), 3 grados."
    },
    "lectura-key1-25": {
      id: "lectura-key1-25",
      parte: "lectura",
      numero: 25,
      grupo: "lectura-key1-g3",
      tipo: "opcion",
      enunciado: "En la lectura predomina un discurso",
      opciones: [
        {
          id: "A",
          texto: "narrativo."
        },
        {
          id: "B",
          texto: "expositivo."
        },
        {
          id: "C",
          texto: "argumentativo."
        },
        {
          id: "D",
          texto: "descriptivo."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de tipos de discurso. La lectura presenta informaci\xF3n cient\xEDfica de forma objetiva: define los extrem\xF3filos, da datos precisos de temperatura y explica para qu\xE9 se estudian. La opci\xF3n (A), narrativo, es el distractor m\xE1s fuerte, porque el texto relata que un equipo \u201Cobserv\xF3 una ameba\u201D y que los resultados \u201Cfueron publicados el martes\u201D, pero esos hechos solo enmarcan la informaci\xF3n. La (C) no corresponde, ya que el autor no defiende una opini\xF3n, y la (D) tampoco, porque no se detiene a describir c\xF3mo es la ameba ni el parque. Por eso, la respuesta correcta es la (B), expositivo."
    },
    "lectura-key1-26": {
      id: "lectura-key1-26",
      parte: "lectura",
      numero: 26,
      grupo: "lectura-key1-g4",
      tipo: "opcion",
      enunciado: "En el texto, la expresi\xF3n \u201Cyo fui el arquitecto de mi propio destino\u201D (verso 5) es un ejemplo de",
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
          texto: "met\xE1fora."
        },
        {
          id: "D",
          texto: "paradoja."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de an\xE1lisis literario, espec\xEDficamente de figuras ret\xF3ricas. El s\xEDmil compara dos elementos mediante un nexo como \u201Ccomo\u201D o \u201Ccual\u201D; la hip\xE9rbole exagera de forma intencional; la paradoja une ideas que parecen contradictorias. En el verso, el hablante no dice que fue como un arquitecto, sino que lo fue: identifica directamente su manera de vivir con el trabajo de quien dise\xF1a y construye un edificio, y as\xED expresa que su destino fue obra de sus propias decisiones. La opci\xF3n (A), s\xEDmil, es el distractor m\xE1s fuerte, porque hay una semejanza, pero no aparece ning\xFAn nexo comparativo. La (B) no corresponde, ya que la idea no se exagera, y la (D) tampoco, porque no hay ninguna contradicci\xF3n aparente. Por lo tanto, la respuesta correcta es la (C), met\xE1fora, que identifica un elemento con otro sin usar un nexo comparativo."
    },
    "lectura-key1-27": {
      id: "lectura-key1-27",
      parte: "lectura",
      numero: 27,
      grupo: "lectura-key1-g4",
      tipo: "opcion",
      enunciado: "En el texto, la palabra \u201Cfallida\u201D (verso 2) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "frustrada."
        },
        {
          id: "B",
          texto: "ingenua."
        },
        {
          id: "C",
          texto: "lejana."
        },
        {
          id: "D",
          texto: "breve."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. El hablante agradece a la Vida porque nunca le dio \u201Cesperanza fallida\u201D, es decir, que no lleg\xF3 a cumplirse; la expresi\xF3n forma, con el verso 3, una serie con \u201Ctrabajos injustos\u201D y \u201Cpena inmerecida\u201D, todas desgracias que el hablante no padeci\xF3. La opci\xF3n (B), ingenua, es el distractor m\xE1s fuerte, porque puede parecer poco realista, pero \u201Cingenua\u201D describe c\xF3mo es la esperanza, no si se cumpli\xF3, que es lo que indica \u201Cfallida\u201D. Las opciones (C), lejana, y (D), breve, no tienen relaci\xF3n con el fracaso que expresa la palabra. Por eso, la respuesta correcta es la (A), frustrada."
    },
    "lectura-key1-28": {
      id: "lectura-key1-28",
      parte: "lectura",
      numero: 28,
      grupo: "lectura-key1-g4",
      tipo: "opcion",
      enunciado: "En el texto, la expresi\xF3n \u201Ccuando plant\xE9 rosales cosech\xE9 siempre rosas\u201D (verso 8) se refiere a que el hablante",
      opciones: [
        {
          id: "A",
          texto: "se dedic\xF3 al cultivo de flores durante a\xF1os."
        },
        {
          id: "B",
          texto: "recibi\xF3 de la vida lo mismo que \xE9l dio."
        },
        {
          id: "C",
          texto: "obtuvo m\xE1s de lo que hab\xEDa esperado."
        },
        {
          id: "D",
          texto: "fue premiado aunque no lo mereciera."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias. El verso cierra una idea que comienza antes: si el hablante extrajo \u201Cla miel o la hiel de las cosas\u201D, fue porque \xE9l mismo hab\xEDa puesto en ellas \u201Chiel o mieles sabrosas\u201D. Plantar rosales y cosechar rosas expresa lo mismo: la vida le devolvi\xF3 lo que \xE9l sembr\xF3. La opci\xF3n (C) es el distractor m\xE1s fuerte, porque cosechar rosas parece una recompensa generosa, pero el verso habla de correspondencia y no de recibir de m\xE1s. La (A) toma la imagen en sentido literal, y la (D) contradice los versos 6-7, donde lo recibido depende de lo dado: \u201Cfue porque en ellas puse hiel o mieles sabrosas\u201D. Por lo tanto, la respuesta correcta es la (B)."
    },
    "lectura-key1-29": {
      id: "lectura-key1-29",
      parte: "lectura",
      numero: 29,
      grupo: "lectura-key1-g4",
      tipo: "opcion",
      enunciado: "En el texto, la palabra \u201Clozan\xEDas\u201D (verso 9) se refiere a",
      opciones: [
        {
          id: "A",
          texto: "alegr\xEDa."
        },
        {
          id: "B",
          texto: "ilusi\xF3n."
        },
        {
          id: "C",
          texto: "cosecha."
        },
        {
          id: "D",
          texto: "juventud."
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. La \u201Clozan\xEDa\u201D es el verdor de las plantas y, en las personas, el vigor; aqu\xED, a las lozan\xEDas del hablante \u201Cva a seguir el invierno\u201D, la vejez, y el verso 10 las asocia con \u201Cmayo\u201D, la juventud. La opci\xF3n (B), ilusi\xF3n, es el distractor m\xE1s fuerte, porque el invierno puede leerse como desenga\xF1o, pero aqu\xED designa una etapa de la vida. La (C), cosecha, toma la imagen del verso 8, y la (A), alegr\xEDa, nombra un estado de \xE1nimo, no la etapa de vigor que el verso 10 asocia con \u201Cmayo\u201D. Por lo tanto, la respuesta correcta es la (D), juventud."
    },
    "lectura-key1-30": {
      id: "lectura-key1-30",
      parte: "lectura",
      numero: 30,
      grupo: "lectura-key1-g4",
      tipo: "opcion",
      enunciado: "El tema principal del texto es",
      opciones: [
        {
          id: "A",
          texto: "el miedo del hablante a la llegada de la vejez."
        },
        {
          id: "B",
          texto: "el reclamo a la Vida por las penas sufridas."
        },
        {
          id: "C",
          texto: "la aceptaci\xF3n serena del hablante ante su vida."
        },
        {
          id: "D",
          texto: "la nostalgia por un amor perdido en la juventud."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente del tema. Cerca de su \u201Cocaso\u201D, el hablante bendice a la Vida, reconoce que nunca tuvo \u201Cpena inmerecida\u201D, acepta que la vejez llegue y cierra con \u201C\xA1Vida, estamos en paz!\u201D. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque el poema menciona el invierno, pero lo acepta sin temor: \u201C\xA1mas t\xFA no me dijiste que mayo fuese eterno!\u201D. La (B) contradice el texto, ya que el hablante dice que la Vida no le debe nada. La (D) no se sostiene, pues el verso 14 afirma \u201CAm\xE9, fui amado\u201D sin hablar de p\xE9rdida. Por eso, la respuesta correcta es la (C): el hablante acepta con serenidad lo que ha vivido."
    },
    "lectura-key1-31": {
      id: "lectura-key1-31",
      parte: "lectura",
      numero: 31,
      grupo: "lectura-key1-g4",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: "Versos 4-5 (\u201Cporque veo... propio destino\u201D)"
        },
        {
          id: "B",
          texto: "Versos 6-7 (\u201Cque si extraje... mieles sabrosas\u201D)"
        },
        {
          id: "C",
          texto: "Verso 9 (\u201CCierto... invierno\u201D)"
        },
        {
          id: "D",
          texto: "Versos 14-15 (\u201CAm\xE9... en paz!\u201D)"
        }
      ],
      clave: "D",
      retroalimentacion: "En este ejercicio de an\xE1lisis, interpretaci\xF3n e inferencias se eval\xFAa la identificaci\xF3n de evidencias en el texto para validar las inferencias. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque muestra que el hablante se hace responsable de su vida, pero no expresa todav\xEDa su aceptaci\xF3n serena. La (B) explica que lo recibido correspondi\xF3 a lo dado, una idea que prepara la conclusi\xF3n sin formularla. La (C) solo anuncia la llegada de la vejez, y por s\xED sola podr\xEDa sugerir pesar en lugar de serenidad. La mejor opci\xF3n es la (D), porque re\xFAne el balance de una vida plena y la declaraci\xF3n final: \u201C\xA1Vida, nada me debes! \xA1Vida, estamos en paz!\u201D."
    },
    "lectura-key1-32": {
      id: "lectura-key1-32",
      parte: "lectura",
      numero: 32,
      grupo: "lectura-key1-g4",
      tipo: "opcion",
      enunciado: "\xBFDe qu\xE9 est\xE1 compuesto el texto?",
      opciones: [
        {
          id: "A",
          texto: "Cuatro estrofas de versos alejandrinos"
        },
        {
          id: "B",
          texto: "Tres estrofas de versos endecas\xEDlabos"
        },
        {
          id: "C",
          texto: "Cuatro estrofas de versos octos\xEDlabos"
        },
        {
          id: "D",
          texto: "Cinco estrofas de versos alejandrinos"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de an\xE1lisis literario, espec\xEDficamente de la composici\xF3n del poema. Una estrofa es un grupo de versos separado de los dem\xE1s por un espacio en blanco; el poema tiene cuatro: la primera de ocho versos, la segunda de dos, la tercera de tres y la \xFAltima de dos. Para medir los versos se cuentan sus s\xEDlabas m\xE9tricas, uniendo en una sola las vocales que se tocan entre palabras (sinalefa). As\xED, \u201CMuy cerca de mi ocaso, yo te bendigo, Vida\u201D tiene catorce s\xEDlabas, y lo mismo ocurre en el resto del poema, por lo que sus versos son alejandrinos, divididos en dos mitades de siete; cuando un hemistiquio termina en palabra aguda, como \u201Cfinal\u201D en el verso 4, \u201Csol\u201D y \u201Cfaz\u201D en el 14 o \u201Cpaz\u201D en el 15, se suma una s\xEDlaba a esa mitad. La opci\xF3n (D) es el distractor m\xE1s fuerte, porque acierta con el tipo de verso, pero cuenta cinco estrofas. La (B) propone versos de once s\xEDlabas y la (C), de ocho, ambos m\xE1s cortos que los del poema; adem\xE1s, la (B) cuenta solo tres estrofas. Por lo tanto, la respuesta correcta es la (A)."
    },
    "lectura-key1-33": {
      id: "lectura-key1-33",
      parte: "lectura",
      numero: 33,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "En la lectura A, la palabra \u201Cdilatados\u201D (l\xEDnea 1) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "aplazados."
        },
        {
          id: "B",
          texto: "extensos."
        },
        {
          id: "C",
          texto: "costosos."
        },
        {
          id: "D",
          texto: "dif\xEDciles."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. El autor dice que \u201CCursos dilatados\u201D no se podr\xEDan hacer, pero que s\xED podr\xEDan esparcirse \u201Clas ideas g\xE9rmenes\u201D: opone una ense\xF1anza larga y completa a unas pocas ideas que crezcan despu\xE9s. \u201CDilatado\u201D significa extendido. La opci\xF3n (A), aplazados, es el distractor m\xE1s fuerte, porque \u201Cdilatar\u201D tambi\xE9n quiere decir retrasar, pero el autor no dice que los cursos se pospongan: contrapone los cursos largos a la siembra de \u201Clas ideas g\xE9rmenes\u201D. Las opciones (C), costosos, y (D), dif\xEDciles, no se relacionan con la oposici\xF3n entre lo largo y lo breve. Por lo tanto, la respuesta correcta es la (B), extensos."
    },
    "lectura-key1-34": {
      id: "lectura-key1-34",
      parte: "lectura",
      numero: 34,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "En la lectura A, la palabra \u201CD\xF3mines\u201D (l\xEDnea 15) se refiere a",
      opciones: [
        {
          id: "A",
          texto: "maestros pedantes."
        },
        {
          id: "B",
          texto: "sacerdotes rurales."
        },
        {
          id: "C",
          texto: "conversadores instruidos."
        },
        {
          id: "D",
          texto: "inspectores escolares."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. La oraci\xF3n \u201CD\xF3mines no enviar\xEDamos, sino gente instruida\u201D repite la estructura de la anterior: \u201CNo enviar\xEDamos pedagogos por los campos, sino conversadores\u201D. \u201CD\xF3mine\u201D es el antiguo maestro de gram\xE1tica latina y, en sentido despectivo, quien adopta sin m\xE9rito el tono de maestro. La opci\xF3n (B), sacerdotes rurales, es el distractor m\xE1s fuerte, porque la palabra suena a lat\xEDn eclesi\xE1stico, pero aqu\xED equivale a \u201Cpedagogos\u201D y se opone a \u201Cgente instruida\u201D. La (C) designa a quienes el autor s\xED quiere enviar, y la (D) nombra un cargo ausente del texto. As\xED, la respuesta correcta es la (A), maestros pedantes."
    },
    "lectura-key1-35": {
      id: "lectura-key1-35",
      parte: "lectura",
      numero: 35,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "De la lectura A se puede INFERIR que los maestros que propone el autor deb\xEDan",
      opciones: [
        {
          id: "A",
          texto: "impartir cursos largos de gram\xE1tica y literatura."
        },
        {
          id: "B",
          texto: "ense\xF1ar primero a leer y escribir a los campesinos."
        },
        {
          id: "C",
          texto: "animar a los campesinos a aprender lo \xFAtil."
        },
        {
          id: "D",
          texto: "corregir primero las malas pasiones de los campesinos."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias. El autor propone que el maestro ense\xF1e \u201Ccosas pr\xE1cticas y provechosas\u201D y que la ciencia comience \u201Cpor halagar y servir su inter\xE9s\u201D; adem\xE1s, debe observar errores de cultivo y riquezas no aprovechadas. La opci\xF3n (D) es el distractor m\xE1s fuerte, porque el texto menciona \u201Csus malas pasiones\u201D, pero dice que no hay que obrar contra ellas, \u201Csino con ellas\u201D. La (A) contradice la afirmaci\xF3n inicial de que los cursos dilatados no se podr\xEDan hacer. La (B) no tiene apoyo: el autor no habla de alfabetizar primero, y lo que critica es la \u201Cense\xF1anza elemental literaria\u201D. Por eso, la respuesta correcta es la (C): el maestro deb\xEDa empezar por lo que sirve a \u201Csu inter\xE9s\u201D, es decir, por lo \xFAtil para los campesinos."
    },
    "lectura-key1-36": {
      id: "lectura-key1-36",
      parte: "lectura",
      numero: 36,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: "L\xEDneas 1-3 (\u201CCursos dilatados... ideas g\xE9rmenes\u201D)"
        },
        {
          id: "B",
          texto: "L\xEDneas 7-10 (\u201Cporque como el maestro... su inter\xE9s\u201D)"
        },
        {
          id: "C",
          texto: "L\xEDneas 22-24 (\u201CEn suma... maestros misioneros\u201D)"
        },
        {
          id: "D",
          texto: "L\xEDneas 35-37 (\u201CSe pierde... vac\xEDos\u201D)"
        }
      ],
      clave: "B",
      retroalimentacion: "En este ejercicio de an\xE1lisis, interpretaci\xF3n e inferencias se eval\xFAa la identificaci\xF3n de evidencias en el texto para validar las inferencias. La opci\xF3n (A) habla de esparcir \u201Clas ideas g\xE9rmenes\u201D, pero no las vincula con los intereses de los campesinos. La (C) es el distractor m\xE1s fuerte, porque resume la propuesta como \u201Cuna campa\xF1a de ternura y de ciencia\u201D, aunque no explica c\xF3mo deb\xEDa ense\xF1arse. La (D) critica la ense\xF1anza literaria sin decir qu\xE9 hacer en su lugar. La mejor opci\xF3n es la (B), porque es la \xFAnica opci\xF3n que liga la ense\xF1anza a los intereses de los campesinos: el maestro ense\xF1ar\xEDa \u201Ccosas pr\xE1cticas y provechosas\u201D mediante una ciencia que comienza \u201Cpor halagar y servir su inter\xE9s\u201D."
    },
    "lectura-key1-37": {
      id: "lectura-key1-37",
      parte: "lectura",
      numero: 37,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las siguientes opciones resume MEJOR la lectura A?",
      opciones: [
        {
          id: "A",
          texto: "Una defensa de la ense\xF1anza cient\xEDfica a trav\xE9s de los libros"
        },
        {
          id: "B",
          texto: "Una cr\xEDtica a los campesinos por su ignorancia y sus pasiones"
        },
        {
          id: "C",
          texto: "Un plan para abrir escuelas normales en las ciudades"
        },
        {
          id: "D",
          texto: "Una propuesta de educaci\xF3n pr\xE1ctica y cercana para el campo"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de resumen. La lectura A propone escuelas ambulantes, con maestros que conversen con los campesinos, respondan sus dudas y les ense\xF1en ciencia \xFAtil para sus cultivos. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque el autor defiende la ense\xF1anza cient\xEDfica, pero pide sustituir el \u201Cconocimiento indirecto y est\xE9ril de los libros\u201D por el de la naturaleza. La (B) contradice el texto, ya que el autor propone una \u201Ccampa\xF1a de ternura\u201D y no un reproche. La (C) a\xF1ade un dato que el texto no da, el lugar de las escuelas normales, y reduce la propuesta a un detalle: lo que se reparte \u201Cpor valles, montes y rincones\u201D son los maestros que esas escuelas formar\xEDan. Por lo tanto, la respuesta correcta es la (D), porque re\xFAne la utilidad de la ense\xF1anza y su cercan\xEDa con el campesino."
    },
    "lectura-key1-38": {
      id: "lectura-key1-38",
      parte: "lectura",
      numero: 38,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las siguientes opciones NO aparece en la lectura B?",
      opciones: [
        {
          id: "A",
          texto: "El predominio de la utilidad en la sociedad actual"
        },
        {
          id: "B",
          texto: "Una exhortaci\xF3n a conservar la libertad interior"
        },
        {
          id: "C",
          texto: "Una cr\xEDtica a la vida dominada por lo material"
        },
        {
          id: "D",
          texto: "Una propuesta para llevar maestros al campo"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de detalles de la lectura B. La opci\xF3n (A) aparece: el sentido de la utilidad domina \u201Ccon la energ\xEDa que tiene en lo presente\u201D. La (B) tambi\xE9n aparece: \u201CAun dentro de la esclavitud material hay la posibilidad de salvar la libertad interior\u201D. La (C) es el distractor m\xE1s fuerte, porque la cr\xEDtica no se formula con esas palabras; sin embargo, el autor critica el \u201Cautomatismo de una actividad, en definitiva, material\u201D. En consecuencia, la respuesta correcta es la (D): la propuesta de crear \u201Cmaestros misioneros\u201D pertenece solo a la lectura A."
    },
    "lectura-key1-39": {
      id: "lectura-key1-39",
      parte: "lectura",
      numero: 39,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura B, la meditaci\xF3n desinteresada permanece ignorada para muchas personas debido a",
      opciones: [
        {
          id: "A",
          texto: "la formaci\xF3n recibida o los h\xE1bitos adquiridos."
        },
        {
          id: "B",
          texto: "la falta de tiempo libre por el trabajo."
        },
        {
          id: "C",
          texto: "el desinter\xE9s de quienes cultivan los ideales."
        },
        {
          id: "D",
          texto: "la pobreza material en que viven."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de causa y efecto. El autor dice que la meditaci\xF3n desinteresada permanece ignorada para millones de personas \u201Ca quienes la influencia de la educaci\xF3n o la costumbre reduce al automatismo\u201D: la causa es la formaci\xF3n que reciben o los h\xE1bitos que adquieren. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque el texto menciona \u201Cla absorci\xF3n del trabajo\u201D; sin embargo, lo hace solo para advertir que no debe usarse para \u201Cjustificar\u201D la esclavitud del esp\xEDritu, y no habla de falta de tiempo libre. La (C) confunde a quienes cultivan los ideales con la causa de que otros los ignoren, y la (D) no tiene apoyo, ya que el texto no menciona la pobreza. Por lo tanto, la respuesta correcta es la (A)."
    },
    "lectura-key1-40": {
      id: "lectura-key1-40",
      parte: "lectura",
      numero: 40,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura B, se puede INFERIR que el autor considera que el trabajo",
      opciones: [
        {
          id: "A",
          texto: "es la principal fuente de la libertad interior."
        },
        {
          id: "B",
          texto: "debe abandonarse para dedicarse a la contemplaci\xF3n."
        },
        {
          id: "C",
          texto: "ha de ocupar una parte limitada del esp\xEDritu."
        },
        {
          id: "D",
          texto: "tiene valor cuando produce bienes materiales."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias. El autor pide: \u201CNo entregu\xE9is nunca a la utilidad o a la pasi\xF3n sino una parte de vosotros\u201D, y advierte que no debe justificarse \u201Cpor la absorci\xF3n del trabajo\u201D la esclavitud del esp\xEDritu. Es decir, acepta el trabajo, pero rechaza que ocupe a la persona entera. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque el autor valora la contemplaci\xF3n, pero no pide abandonar el trabajo: incluso dentro de la esclavitud material es posible salvar la libertad interior. La (A) invierte la idea, ya que esa libertad est\xE1 en la raz\xF3n y el sentimiento. La (D) es la actitud que el autor critica: \u201Cla tiran\xEDa de un objetivo \xFAnico e interesado\u201D. Por eso, la respuesta correcta es la (C)."
    },
    "lectura-key1-41": {
      id: "lectura-key1-41",
      parte: "lectura",
      numero: 41,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "En la lectura B, la palabra \u201Cfunestos\u201D (l\xEDnea 43) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "previos."
        },
        {
          id: "B",
          texto: "da\xF1inos."
        },
        {
          id: "C",
          texto: "lejanos."
        },
        {
          id: "D",
          texto: "indiferentes."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto. El autor afirma que los resultados del esp\xEDritu estrecho y la cultura unilateral son \u201Cparticularmente funestos a la difusi\xF3n\u201D de las preocupaciones ideales, es decir, que perjudican su difusi\xF3n hasta convertirlas en una regi\xF3n remota para muchos. La opci\xF3n (C), lejanos, es el distractor m\xE1s fuerte, porque la oraci\xF3n termina hablando de \u201Cuna remota y quiz\xE1 no sospechada regi\xF3n\u201D, pero esa lejan\xEDa es la consecuencia del da\xF1o. La (A), previos, indica tiempo, y la (D), indiferentes, niega todo efecto, cuando el autor describe un da\xF1o. Por lo tanto, la respuesta correcta es la (B), da\xF1inos."
    },
    "lectura-key1-42": {
      id: "lectura-key1-42",
      parte: "lectura",
      numero: 42,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "En la lectura B, \xBFcu\xE1l de las siguientes opciones NO tiene el mismo significado que el de la palabra \u201Coprobiosa\u201D (l\xEDnea 59)?",
      opciones: [
        {
          id: "A",
          texto: "vergonzosa."
        },
        {
          id: "B",
          texto: "deshonrosa."
        },
        {
          id: "C",
          texto: "humillante."
        },
        {
          id: "D",
          texto: "dolorosa."
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sin\xF3nimos. El autor llama a la servidumbre del esp\xEDritu \u201Cla m\xE1s triste y oprobiosa de todas las condenaciones morales\u201D; \u201Coprobio\u201D significa deshonra o verg\xFCenza p\xFAblica. Las opciones (A), vergonzosa, (B), deshonrosa, y (C), humillante, tienen el mismo significado que \u201Coprobiosa\u201D. La (C) es el distractor m\xE1s fuerte, porque \u201Chumillante\u201D parece m\xE1s personal, pero tambi\xE9n expresa el rebajamiento y la deshonra que implica el oprobio. La opci\xF3n (D), dolorosa, alude al sufrimiento, que el texto expresa con \u201Ctriste\u201D, y no a la deshonra. Por eso, la respuesta correcta es la (D)."
    },
    "lectura-key1-43": {
      id: "lectura-key1-43",
      parte: "lectura",
      numero: 43,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "A diferencia de la lectura B, la lectura A",
      opciones: [
        {
          id: "A",
          texto: "propone medidas concretas para reformar la ense\xF1anza."
        },
        {
          id: "B",
          texto: "rechaza la ense\xF1anza de la ciencia en el campo."
        },
        {
          id: "C",
          texto: "prefiere los libros a la naturaleza para ense\xF1ar."
        },
        {
          id: "D",
          texto: "defiende la contemplaci\xF3n desinteresada frente al trabajo."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de comparaci\xF3n entre textos. El autor de la lectura A plantea acciones precisas: \u201Ccrear para ella un cuerpo, que no existe, de maestros misioneros\u201D y \u201Cabrir escuelas normales de maestros pr\xE1cticos\u201D. El de la lectura B, en cambio, se dirige a los j\xF3venes con una exhortaci\xF3n: \u201CYo os ruego que os defend\xE1is\u201D. La opci\xF3n (D) es el distractor m\xE1s fuerte, porque se acerca a la postura de la lectura B, que presenta la contemplaci\xF3n como una tregua de \u201Clos diarios afanes por la utilidad\u201D; en cualquier caso, no es la postura de A. La (B) contradice la lectura A, que pide ense\xF1anza cient\xEDfica, y la (C) invierte su propuesta, ya que el autor pide sustituir los libros por \u201Cel conocimiento directo y fecundo de la naturaleza\u201D. Por lo tanto, la respuesta correcta es la (A)."
    },
    "lectura-key1-44": {
      id: "lectura-key1-44",
      parte: "lectura",
      numero: 44,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "En las lecturas A y B, se expresa que la educaci\xF3n",
      opciones: [
        {
          id: "A",
          texto: "ha de basarse en el contacto con la naturaleza."
        },
        {
          id: "B",
          texto: "puede encerrar a las personas en una actividad material."
        },
        {
          id: "C",
          texto: "influye en la manera en que viven las personas."
        },
        {
          id: "D",
          texto: "determina el valor econ\xF3mico de un pueblo."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de comparaci\xF3n entre textos. El autor de la lectura A afirma que con la ense\xF1anza literaria \u201Cse crean pueblos de aspiradores perniciosos y vac\xEDos\u201D, y el de la lectura B, que \u201Cla influencia de la educaci\xF3n o la costumbre\u201D reduce a millones de personas \u201Cal automatismo\u201D: en ambas, la educaci\xF3n contribuye a moldear la vida de la gente. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque la lectura B habla del \u201Cautomatismo de una actividad, en definitiva, material\u201D; pero la lectura A no lo plantea. La (A) solo corresponde a la lectura A, que pide \u201Cel conocimiento directo y fecundo de la naturaleza\u201D, y la (D) no aparece: ninguno mide la educaci\xF3n por su valor econ\xF3mico, y la lectura B critica \u201Cel sentido de la utilidad material\u201D. Por eso, la respuesta correcta es la (C)."
    },
    "lectura-key1-45": {
      id: "lectura-key1-45",
      parte: "lectura",
      numero: 45,
      grupo: "lectura-key1-g5",
      tipo: "opcion",
      enunciado: "En las lecturas A y B, se recoge la opini\xF3n de",
      opciones: [
        {
          id: "A",
          texto: "dos autores que defienden la vida del campo."
        },
        {
          id: "B",
          texto: "dos autores que critican una tendencia de su \xE9poca."
        },
        {
          id: "C",
          texto: "dos autores que proponen dejar el trabajo manual."
        },
        {
          id: "D",
          texto: "dos autores que rechazan la ense\xF1anza de lo \xFAtil."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de comparaci\xF3n entre textos. Los dos autores critican algo de su tiempo: el de la lectura A, que \u201CSe pierde el tiempo en la ense\xF1anza elemental literaria\u201D y el \u201Cconocimiento indirecto y est\xE9ril de los libros\u201D; el de la lectura B, \u201Cla tiran\xEDa de un objetivo \xFAnico e interesado\u201D. La opci\xF3n (D) es el distractor m\xE1s fuerte, porque se acerca a la lectura B, pero esta solo pide no entregar a la utilidad m\xE1s que \u201Cuna parte de vosotros\u201D, y la lectura A la valora. La (A) confunde el escenario de A con una defensa de la vida campesina, y la (C) no aparece en ninguna: el autor de B acepta el trabajo siempre que no absorba todo el esp\xEDritu. Por lo tanto, la respuesta correcta es la (B)."
    },
    "redaccion-key1-1": {
      id: "redaccion-key1-1",
      parte: "redaccion",
      numero: 1,
      grupo: "redaccion-key1-g1",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 6 del Segmento I describen un paisaje rural. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "Desperez\xF3se la inmensa vega... (1)"
        },
        {
          id: "B",
          texto: "Los \xFAltimos ruise\xF1ores,... (2)"
        },
        {
          id: "C",
          texto: "... sal\xEDan las bandadas de gorriones... (3)"
        },
        {
          id: "D",
          texto: "... el borboteo de las acequias,... (6)"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de generalizaci\xF3n. La respuesta correcta es la opci\xF3n (A) porque *Desperez\xF3se la inmensa vega* anuncia lo que todo el tramo desarrolla: el campo despierta con el amanecer. Lo dem\xE1s son se\xF1ales de ese despertar: los ruise\xF1ores que callan, los gorriones que salen de las barracas y los ruidos nocturnos que se apagan. La opci\xF3n (B) es la m\xE1s tentadora porque *Los \xFAltimos ruise\xF1ores* marca el fin de la noche, pero solo se refiere a esos p\xE1jaros. Las opciones (C) y (D) son detalles: los gorriones y el agua de las acequias."
    },
    "redaccion-key1-2": {
      id: "redaccion-key1-2",
      parte: "redaccion",
      numero: 2,
      grupo: "redaccion-key1-g1",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 6 del Segmento I describen un paisaje rural. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... cansados de animar con sus trinos... (2)"
        },
        {
          id: "B",
          texto: "... por lo tibio de su ambiente... (2)"
        },
        {
          id: "C",
          texto: "... del alba... (2)"
        },
        {
          id: "D",
          texto: "... con el roce de sus blusas de plumas. (4)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (C) porque *del alba* repite lo que el enunciado 1 ya dej\xF3 claro con *del amanecer*: la luz que hiere a los ruise\xF1ores es la de esa hora; sin el fragmento, la oraci\xF3n queda *como si les hiriese la luz con sus reflejos de acero*, completa. La opci\xF3n (B) es la m\xE1s tentadora porque parece un inciso, pero *por lo tibio de su ambiente* explica por qu\xE9 la noche de oto\xF1o parec\xEDa de primavera. Las opciones (A) y (D) son necesarias: por qu\xE9 callan los ruise\xF1ores y c\xF3mo alborotaban los gorriones las copas de los \xE1rboles."
    },
    "redaccion-key1-3": {
      id: "redaccion-key1-3",
      parte: "redaccion",
      numero: 3,
      grupo: "redaccion-key1-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 1 al 6 del Segmento I sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "... aquella noche de oto\xF1o,... (2)"
        },
        {
          id: "B",
          texto: "... como un tropel de pilluelos perseguidos,... (3)"
        },
        {
          id: "C",
          texto: "De las techumbres de paja de las barracas... (3)"
        },
        {
          id: "D",
          texto: "... los ladridos de los mastines vigilantes. (6)"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de adici\xF3n. La respuesta correcta es la opci\xF3n (B) porque *como un tropel de pilluelos perseguidos* es un s\xEDmil: compara las bandadas de gorriones con ni\xF1os traviesos que huyen en desorden, y as\xED enriquece la escena. La opci\xF3n (C) es la m\xE1s tentadora porque es larga y descriptiva, pero *De las techumbres de paja de las barracas* solo dice de d\xF3nde salen los p\xE1jaros. Las opciones (A) y (D) tambi\xE9n son literales: nombran la estaci\xF3n y un sonido de la noche."
    },
    "redaccion-key1-4": {
      id: "redaccion-key1-4",
      parte: "redaccion",
      numero: 4,
      grupo: "redaccion-key1-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 6 del Segmento I?",
      opciones: [
        {
          id: "A",
          texto: "Los p\xE1jaros del alba"
        },
        {
          id: "B",
          texto: "El final de la noche"
        },
        {
          id: "C",
          texto: "Los rumores nocturnos"
        },
        {
          id: "D",
          texto: "La luz del Mediterr\xE1neo"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de integraci\xF3n. La respuesta correcta es la opci\xF3n (B) porque *El final de la noche* cubre los tres p\xE1rrafos: el resplandor del amanecer sobre la vega, el \xFAltimo canto de los ruise\xF1ores y los rumores nocturnos que se apagan. La opci\xF3n (C) es la m\xE1s tentadora porque nombra lo que dice el tercer p\xE1rrafo, pero deja fuera la luz y los p\xE1jaros. Las opciones (A) y (D) cubren solo una parte: los p\xE1jaros del segundo p\xE1rrafo y la luz que asoma por el mar en el primero."
    },
    "redaccion-key1-5": {
      id: "redaccion-key1-5",
      parte: "redaccion",
      numero: 5,
      grupo: "redaccion-key1-g1",
      tipo: "opcion",
      enunciado: "Los enunciados del 7 al 12 del Segmento I describen la actividad de la ma\xF1ana. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "Despertaba la huerta,... (7)"
        },
        {
          id: "B",
          texto: "Rodaba el canto del gallo de barraca en barraca. (8)"
        },
        {
          id: "C",
          texto: "... devolv\xEDan con ruidoso badajeo... (9)"
        },
        {
          id: "D",
          texto: "... mugidos de vacas,... (11)"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de generalizaci\xF3n. La respuesta correcta es la opci\xF3n (A) porque *Despertaba la huerta* anuncia lo que desarrollan los enunciados siguientes: el canto de los gallos, las campanas de los pueblos y el ruido de los corrales son las se\xF1ales de ese despertar. La opci\xF3n (C) es la m\xE1s tentadora porque *devolv\xEDan con ruidoso badajeo* tambi\xE9n habla del ruido de la ma\xF1ana, pero se refiere solo a las campanas. Las opciones (B) y (D) son detalles: el canto del gallo y uno de los sonidos de los corrales."
    },
    "redaccion-key1-6": {
      id: "redaccion-key1-6",
      parte: "redaccion",
      numero: 6,
      grupo: "redaccion-key1-g1",
      tipo: "opcion",
      enunciado: "Los enunciados del 7 al 12 del Segmento I describen la actividad de la ma\xF1ana. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... de misa primera... (9)"
        },
        {
          id: "B",
          texto: "... por la distancia. (9)"
        },
        {
          id: "C",
          texto: "... relinchos de caballos,... (11)"
        },
        {
          id: "D",
          texto: "... cargada de acre perfume de vegetaci\xF3n,... (12)"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (B) porque *por la distancia* repite lo que el mismo enunciado ya dijo con *\xE1 lo lejos*: las torres de Valencia est\xE1n lejos, y por eso se ven *esfumadas*; sin el fragmento, la oraci\xF3n queda *en las torres de Valencia, esfumadas*, y el lector ya sabe a qu\xE9 se debe. La opci\xF3n (A) es la m\xE1s tentadora porque parece un dato menor, pero *de misa primera* dice qu\xE9 toque devolv\xEDan las campanas. Las opciones (C) y (D) son necesarias: uno de los animales que despiertan y el olor del alba."
    },
    "redaccion-key1-7": {
      id: "redaccion-key1-7",
      parte: "redaccion",
      numero: 7,
      grupo: "redaccion-key1-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 7 al 15 del Segmento I sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "Los campanarios de los pueblecitos... (9)"
        },
        {
          id: "B",
          texto: "... balidos de corderos, ronquidos de cerdos;... (11)"
        },
        {
          id: "C",
          texto: "... la fresca caricia del alba... (12)"
        },
        {
          id: "D",
          texto: "... las ondulantes l\xEDneas de ca\xF1as,... (15)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de adici\xF3n. La respuesta correcta es la opci\xF3n (C) porque *la fresca caricia del alba* es una personificaci\xF3n: presenta el amanecer como alguien que acaricia a las bestias, y as\xED enriquece la escena. La opci\xF3n (D) es la m\xE1s tentadora porque *ondulantes* parece un adjetivo po\xE9tico, pero describe de forma literal c\xF3mo se ven las ca\xF1as. Las opciones (A) y (B) tambi\xE9n son literales: nombran los campanarios de los pueblos y dos sonidos de los corrales."
    },
    "redaccion-key1-8": {
      id: "redaccion-key1-8",
      parte: "redaccion",
      numero: 8,
      grupo: "redaccion-key1-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 7 al 12 del Segmento I expresa INDIRECTAMENTE MEJOR el bullicio de los corrales?",
      opciones: [
        {
          id: "A",
          texto: "... que sonaba \xE1 lo lejos,... (9)"
        },
        {
          id: "B",
          texto: "... sal\xEDa un discordante concierto animal:... (10)"
        },
        {
          id: "C",
          texto: "... un despertar ruidoso de bestias... (12)"
        },
        {
          id: "D",
          texto: "... deseaban correr por los campos. (12)"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de particularizaci\xF3n. La respuesta correcta es la opci\xF3n (B) porque *sal\xEDa un discordante concierto animal* expresa el bullicio de los corrales sin nombrarlo: llama *concierto* a la mezcla de voces de los animales y lo califica de *discordante*. La opci\xF3n (C) es la m\xE1s tentadora, pero *un despertar ruidoso de bestias* dice el ruido de forma directa. La opci\xF3n (A) habla del toque de misa que suena lejos, y la (D), de las ganas de los animales de salir al campo: ninguna expresa el bullicio."
    },
    "redaccion-key1-9": {
      id: "redaccion-key1-9",
      parte: "redaccion",
      numero: 9,
      grupo: "redaccion-key1-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 15 del Segmento I?",
      opciones: [
        {
          id: "A",
          texto: "La luz sobre los campos"
        },
        {
          id: "B",
          texto: "Los ruidos de los corrales"
        },
        {
          id: "C",
          texto: "La llegada del d\xEDa al campo"
        },
        {
          id: "D",
          texto: "Las faenas de los labradores"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de integraci\xF3n. La respuesta correcta es la opci\xF3n (C) porque *La llegada del d\xEDa al campo* cubre todo el texto: el fin de la noche, el despertar ruidoso de la huerta y la luz que descubre los campos. La opci\xF3n (A) es la m\xE1s tentadora, pero *La luz sobre los campos* recoge solo la luz del primer y del \xFAltimo p\xE1rrafo, y deja fuera los p\xE1jaros, los rumores y los corrales. La (B) se limita a los enunciados 10 a 12, y la (D) habla de trabajos que el texto no describe."
    },
    "redaccion-key1-10": {
      id: "redaccion-key1-10",
      parte: "redaccion",
      numero: 10,
      grupo: "redaccion-key1-g2",
      tipo: "opcion",
      enunciado: "Los enunciados del 8 al 12 del Segmento II tratan sobre un rinc\xF3n de la quinta. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "... lo que sobre todo atrajo nuestros asaltos diarios fu\xE9 el ca\xF1averal. (8)"
        },
        {
          id: "B",
          texto: "... varas secas, varas verticales,... (9)"
        },
        {
          id: "C",
          texto: "Las hojas secas, detenidas en su ca\xEDda,... (10)"
        },
        {
          id: "D",
          texto: "... gozamos horas enteras el orgullo de no sentir miedo. (12)"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de generalizaci\xF3n. La respuesta correcta es la opci\xF3n (A) porque *lo que sobre todo atrajo nuestros asaltos diarios fu\xE9 el ca\xF1averal* presenta el lugar del que tratan los enunciados siguientes: cu\xE1nto tardaron en recorrerlo, c\xF3mo eran las hojas y el polvo, y el escondite donde se sentaban. La opci\xF3n (D) es la m\xE1s tentadora porque cierra el tramo con una idea importante, el orgullo de no sentir miedo, pero se refiere solo al rato en el escondite. Las opciones (B) y (C) son detalles del ca\xF1averal: c\xF3mo eran las varas y las hojas."
    },
    "redaccion-key1-11": {
      id: "redaccion-key1-11",
      parte: "redaccion",
      numero: 11,
      grupo: "redaccion-key1-g2",
      tipo: "opcion",
      enunciado: "Los enunciados del 8 al 12 del Segmento II tratan sobre un rinc\xF3n de la quinta. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... dos semanas enteras... (9)"
        },
        {
          id: "B",
          texto: "... al menor contacto. (10)"
        },
        {
          id: "C",
          texto: "... bien juntos y mudos... (12)"
        },
        {
          id: "D",
          texto: "... en la semioscuridad,... (12)"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (D) porque *en la semioscuridad* repite lo que ya dijo *la sombr\xEDa guarida* del mismo enunciado; si se omite, la oraci\xF3n queda completa y se sabe igual que el rinc\xF3n era oscuro. La opci\xF3n (C) es la m\xE1s tentadora porque est\xE1 junto a la clave y parece un detalle menor, pero *bien juntos y mudos* dice c\xF3mo estaban los ni\xF1os en el escondite, algo que no aparece en otra parte. Las opciones (A) y (B) aportan informaci\xF3n necesaria: cu\xE1nto tiempo les llev\xF3 recorrer el ca\xF1averal y cu\xE1ndo se levantaba el polvo."
    },
    "redaccion-key1-12": {
      id: "redaccion-key1-12",
      parte: "redaccion",
      numero: 12,
      grupo: "redaccion-key1-g2",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 1 al 12 del Segmento II sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "... a los catorce metros sobre el fondo de piedra,... (3)"
        },
        {
          id: "B",
          texto: "... entre los culantrillos y doradillas de sus paredes. (3)"
        },
        {
          id: "C",
          texto: "... sin que mam\xE1 se enterase. (6)"
        },
        {
          id: "D",
          texto: "... aquel diluviano enredo de varas verdes,... (9)"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de adici\xF3n. La respuesta correcta es la opci\xF3n (D) porque *aquel diluviano enredo de varas verdes* es una hip\xE9rbole: exagera la mara\xF1a del ca\xF1averal hasta lo desmesurado, como cosa del diluvio, y as\xED enriquece la escena. La opci\xF3n (B) es la m\xE1s tentadora porque nombra plantas de nombre llamativo, pero dice de forma literal qu\xE9 cubr\xEDa las paredes del pozo. Las opciones (A) y (C) tambi\xE9n son literales: la profundidad del pozo y que la madre no se enteraba."
    },
    "redaccion-key1-13": {
      id: "redaccion-key1-13",
      parte: "redaccion",
      numero: 13,
      grupo: "redaccion-key1-g2",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 2 al 7 del Segmento II expresa INDIRECTAMENTE MEJOR el tama\xF1o de la carga que acarrearon los ni\xF1os?",
      opciones: [
        {
          id: "A",
          texto: "... por v\xEDa de avanzada... (5)"
        },
        {
          id: "B",
          texto: "... logramos con infinitos esfuerzos... (5)"
        },
        {
          id: "C",
          texto: "... llevar hasta su borde una gran piedra. (5)"
        },
        {
          id: "D",
          texto: "... nos fu\xE9 permitida esta maniobra... (6)"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de particularizaci\xF3n. La respuesta correcta es la opci\xF3n (B) porque *logramos con infinitos esfuerzos* da a entender, por el trabajo que cost\xF3 moverla, que la piedra era enorme: es el efecto que revela la causa. La opci\xF3n (C) es la m\xE1s tentadora porque trata del mismo objeto, pero lo dice de forma directa: *una gran piedra*. Las opciones (A) y (D) hablan de la misma maniobra, pero no de la carga: una dice con qu\xE9 fin se hizo y la otra que nadie la impidi\xF3."
    },
    "redaccion-key1-14": {
      id: "redaccion-key1-14",
      parte: "redaccion",
      numero: 14,
      grupo: "redaccion-key1-g2",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 12 del Segmento II?",
      opciones: [
        {
          id: "A",
          texto: "El viejo pozo de la quinta"
        },
        {
          id: "B",
          texto: "Un escondite entre las ca\xF1as"
        },
        {
          id: "C",
          texto: "Los secretos del ca\xF1averal"
        },
        {
          id: "D",
          texto: "Peque\xF1os exploradores en la quinta"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de integraci\xF3n. La respuesta correcta es la opci\xF3n (D) porque *Peque\xF1os exploradores en la quinta* recoge las dos partes del segmento: la exploraci\xF3n del pozo (enunciados 1 al 7) y la del ca\xF1averal (8 al 12). La opci\xF3n (C) es la m\xE1s tentadora, pero *Los secretos del ca\xF1averal* solo cubre la segunda parte. La (A) se limita a los enunciados 2 al 7, y la (B), al \xFAltimo."
    },
    "redaccion-key1-15": {
      id: "redaccion-key1-15",
      parte: "redaccion",
      numero: 15,
      grupo: "redaccion-key1-g3",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 8 del Segmento III describen el tratamiento de una ra\xEDz. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "... trabajaba el venenoso tub\xE9rculo de la *yucub\xEDa* para obtener su alimenticia harina. (1)"
        },
        {
          id: "B",
          texto: "... reduc\xEDanla \xE1 una grosera harina,... (2)"
        },
        {
          id: "C",
          texto: "... echaban esta harinosa masa en un saquito hecho de empleita de palmera,... (5)"
        },
        {
          id: "D",
          texto: "... esprim\xEDan el saquito,... (7)"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de generalizaci\xF3n. La respuesta correcta es la opci\xF3n (A) porque *trabajaba el venenoso tub\xE9rculo de la yucub\xEDa para obtener su alimenticia harina* anuncia el proceso que el resto del tramo detalla paso a paso: raspar, rallar, recoger y exprimir la yuca. La opci\xF3n (B) es la m\xE1s tentadora porque tambi\xE9n habla de la harina, pero *reduc\xEDanla \xE1 una grosera harina* es solo uno de esos pasos. Las opciones (C) y (D) son otros pasos del mismo proceso."
    },
    "redaccion-key1-16": {
      id: "redaccion-key1-16",
      parte: "redaccion",
      numero: 16,
      grupo: "redaccion-key1-g3",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 5 del Segmento III describen los primeros pasos del proceso. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... ayudado de las mujeres,... (1)"
        },
        {
          id: "B",
          texto: "... sembrada de piedrecitas sil\xEDceas,... (3)"
        },
        {
          id: "C",
          texto: "... de palma de yagua,... (3)"
        },
        {
          id: "D",
          texto: "... los borique\xF1os... (4)"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (D) porque *los borique\xF1os* repite el sujeto que ya present\xF3 el enunciado 1, *El borique\xF1o*, y que siguen los verbos de los enunciados 2 y 3; sin \xE9l, la oraci\xF3n conserva su sentido. La opci\xF3n (A) es la m\xE1s tentadora porque parece un inciso, pero *ayudado de las mujeres* dice qui\xE9nes participaban en el trabajo. Las opciones (B) y (C) son necesarias: describen c\xF3mo era el rallador y de qu\xE9 estaba hecho."
    },
    "redaccion-key1-17": {
      id: "redaccion-key1-17",
      parte: "redaccion",
      numero: 17,
      grupo: "redaccion-key1-g3",
      tipo: "opcion",
      enunciado: "Los enunciados del 5 al 11 del Segmento III describen la preparaci\xF3n de la harina. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... el cual colgaban de un \xE1rbol,... (6)"
        },
        {
          id: "B",
          texto: "... mediante un palo enganchado en el otro extremo de la manga,... (7)"
        },
        {
          id: "C",
          texto: "Retirado el mort\xEDfero zumo,... (9)"
        },
        {
          id: "D",
          texto: "... del grueso de dos dedos,... (11)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (C) porque *Retirado el mort\xEDfero zumo* repite lo que el enunciado 8 acaba de decir: el saquito se exprim\xEDa *para extraer de la yuca el jugo venenoso*; sin el fragmento, la oraci\xF3n empieza en *tomaban el farin\xE1ceo producto* y no pierde nada. La opci\xF3n (B) es la m\xE1s tentadora porque parece un detalle t\xE9cnico, pero dice c\xF3mo se exprim\xEDa el saquito. Las opciones (A) y (D) son necesarias: d\xF3nde se colgaba el saco y qu\xE9 grosor ten\xEDan los panes."
    },
    "redaccion-key1-18": {
      id: "redaccion-key1-18",
      parte: "redaccion",
      numero: 18,
      grupo: "redaccion-key1-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 9 al 17 del Segmento III sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "... hecho de ca\xF1itas muy finas de carrizo;... (9)"
        },
        {
          id: "B",
          texto: "... que pon\xEDan al fuego sobre piedras,... (12)"
        },
        {
          id: "C",
          texto: "... dando vueltas \xE1 las tortas con una tablilla,... (13)"
        },
        {
          id: "D",
          texto: "... en la noche de los tiempos prehist\xF3ricos. (17)"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de adici\xF3n. La respuesta correcta es la opci\xF3n (D) porque *en la noche de los tiempos prehist\xF3ricos* es una met\xE1fora: presenta el pasado remoto como una noche en la que no se ve nada, y as\xED enriquece la idea de que el origen del pan es muy antiguo. La opci\xF3n (A) es la m\xE1s tentadora porque describe con detalle el cedazo, pero lo hace de forma literal. Las opciones (B) y (C) tambi\xE9n son literales: c\xF3mo se pon\xEDa el plato al fuego y c\xF3mo se volteaban las tortas."
    },
    "redaccion-key1-19": {
      id: "redaccion-key1-19",
      parte: "redaccion",
      numero: 19,
      grupo: "redaccion-key1-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 10 al 17 del Segmento III expresa INDIRECTAMENTE MEJOR lo complejo de aquel oficio?",
      opciones: [
        {
          id: "A",
          texto: "... la que extend\xEDan en panes redondos,... (11)"
        },
        {
          id: "B",
          texto: "... hac\xEDan un casabe selecto,... (14)"
        },
        {
          id: "C",
          texto: "Era toda una industria de panader\xEDa,... (16)"
        },
        {
          id: "D",
          texto: "... tanto \xF3 m\xE1s complicada que la de nuestros d\xEDas... (16)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de particularizaci\xF3n. La respuesta correcta es la opci\xF3n (C) porque *Era toda una industria de panader\xEDa* da a entender lo complejo del oficio sin decirlo: llamar *industria* al trabajo de los indios supone muchos pasos, herramientas y personas. La opci\xF3n (D) es la m\xE1s tentadora, pero *tanto \xF3 m\xE1s complicada que la de nuestros d\xEDas* dice esa complejidad de forma directa. Las opciones (A) y (B) no tratan el rasgo: una describe la forma de los panes y la otra, el pan m\xE1s fino que hac\xEDan."
    },
    "redaccion-key1-20": {
      id: "redaccion-key1-20",
      parte: "redaccion",
      numero: 20,
      grupo: "redaccion-key1-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 17 del Segmento III?",
      opciones: [
        {
          id: "A",
          texto: "La yuca rallada y exprimida"
        },
        {
          id: "B",
          texto: "La elaboraci\xF3n del casabe"
        },
        {
          id: "C",
          texto: "El rallado de la yuca"
        },
        {
          id: "D",
          texto: "La agricultura de los borique\xF1os"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de integraci\xF3n. La respuesta correcta es la opci\xF3n (B) porque *La elaboraci\xF3n del casabe* cubre todo el texto: c\xF3mo se le quitaba el veneno a la yuca, c\xF3mo se cern\xEDa la harina, c\xF3mo se coc\xEDa el pan y qu\xE9 variedades y derivados se obten\xEDan. La opci\xF3n (A) es la m\xE1s tentadora, pero *La yuca rallada y exprimida* cubre solo la primera mitad, hasta que se exprime el jugo venenoso (enunciados 1 a 8), y deja fuera la harina, el pan y sus variedades. La (C) se queda en el primer paso, rallar la ra\xEDz (enunciados 2 a 4), y la (D) es demasiado amplia: el texto no habla del cultivo."
    },
    "redaccion-key1-21": {
      id: "redaccion-key1-21",
      parte: "redaccion",
      numero: 21,
      grupo: "redaccion-key1-g4",
      tipo: "opcion",
      enunciado: "Los enunciados del 13 al 16 del Segmento IV tratan de la aparici\xF3n del genio. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... \xF3 atraviesan por una renovaci\xF3n fundamental,... (13)"
        },
        {
          id: "B",
          texto: "... como artista \xF3 profeta,... (14)"
        },
        {
          id: "C",
          texto: "... como inventor \xF3 fil\xF3sofo,... (14)"
        },
        {
          id: "D",
          texto: "... superior \xE1 todos los obst\xE1culos,... (16)"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (D) porque *superior \xE1 todos los obst\xE1culos* repite lo que la oraci\xF3n ya dijo con *rectil\xEDneo \xE9 incontrastable*: que el genio sigue derecho y nada lo detiene. Sin el fragmento queda *vuela y vuela, hasta alcanzar la genialidad*, completa. La opci\xF3n (A) es la m\xE1s tentadora porque parece un a\xF1adido, pero dice la segunda situaci\xF3n en que aparece el genio: cuando algo cambia a fondo. Las opciones (B) y (C) son necesarias: nombran dos de los papeles del genio."
    },
    "redaccion-key1-22": {
      id: "redaccion-key1-22",
      parte: "redaccion",
      numero: 22,
      grupo: "redaccion-key1-g4",
      tipo: "opcion",
      enunciado: "Los enunciados del 11 al 18 del Segmento IV tratan sobre el hombre de excepci\xF3n. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... ni una enfermedad;... (11)"
        },
        {
          id: "B",
          texto: "... personificando nuevas orientaciones de los pueblos \xF3 de las ideas. (13)"
        },
        {
          id: "C",
          texto: "... las emprende como conquistador \xF3 estadista. (14)"
        },
        {
          id: "D",
          texto: "No podr\xEDa serlo. Nunca. (18)"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (D) porque *No podr\xEDa serlo. Nunca.* repite lo que el enunciado 17 acaba de afirmar: *pero no ser\xEDa un genio*; sin esas palabras, el texto no pierde ninguna idea, solo \xE9nfasis. La opci\xF3n (B) es la m\xE1s tentadora porque parece un inciso, pero *personificando nuevas orientaciones de los pueblos \xF3 de las ideas* dice qu\xE9 representa el genio cuando aparece. Las opciones (A) y (C) son necesarias: una niega que el genio sea una enfermedad y la otra completa la lista de sus papeles."
    },
    "redaccion-key1-23": {
      id: "redaccion-key1-23",
      parte: "redaccion",
      numero: 23,
      grupo: "redaccion-key1-g4",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 6 al 10 del Segmento IV expresa INDIRECTAMENTE MEJOR la condici\xF3n del \xE9xito de un ingenio?",
      opciones: [
        {
          id: "A",
          texto: "Nacen muchos ingenios excelentes en cada siglo. (6)"
        },
        {
          id: "B",
          texto: "Uno, entre cien,... (7)"
        },
        {
          id: "C",
          texto: "... es como si la buena semilla cayera en terreno f\xE9rtil... (8)"
        },
        {
          id: "D",
          texto: "... coincidir con la oportunidad que necesita de \xE9l. (9)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de particularizaci\xF3n. La respuesta correcta es la opci\xF3n (C) porque *es como si la buena semilla cayera en terreno f\xE9rtil* expresa la condici\xF3n del \xE9xito sin nombrarla: la presenta como una semilla que cae en buena tierra y a buen tiempo. La opci\xF3n (D) es la m\xE1s tentadora, pero *coincidir con la oportunidad que necesita de \xE9l* dice esa condici\xF3n de forma directa. Las opciones (A) y (B) no tratan esa condici\xF3n: dicen cu\xE1ntos ingenios nacen y qu\xE9 proporci\xF3n llega a la cumbre."
    },
    "redaccion-key1-24": {
      id: "redaccion-key1-24",
      parte: "redaccion",
      numero: 24,
      grupo: "redaccion-key1-g4",
      tipo: "opcion",
      enunciado: "Los enunciados del 11 al 18 del Segmento IV tratan sobre el hombre de excepci\xF3n. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "... ni es, tampoco, un capricho... (11)"
        },
        {
          id: "B",
          texto: "Es una convergencia de aptitudes personales y de circunstancias infinitas. (12)"
        },
        {
          id: "C",
          texto: "Sus obras le sobreviven y permiten reconocer su huella \xE1 trav\xE9s del tiempo. (15)"
        },
        {
          id: "D",
          texto: "Es rectil\xEDneo \xE9 incontrastable... (16)"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de generalizaci\xF3n. La respuesta correcta es la opci\xF3n (B) porque *Es una convergencia de aptitudes personales y de circunstancias infinitas* define al genio, y el resto del tramo lo desarrolla: cu\xE1ndo aparece, qu\xE9 papeles cumple, qu\xE9 deja y qu\xE9 le pasa si llega a deshoras. La opci\xF3n (C) es la m\xE1s tentadora porque es larga y valora al genio, pero solo trata de la permanencia de su obra. La (A) solo niega una de las ideas falsas sobre el genio, y la (D) describe su firmeza."
    },
    "redaccion-key1-25": {
      id: "redaccion-key1-25",
      parte: "redaccion",
      numero: 25,
      grupo: "redaccion-key1-g4",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 18 del Segmento IV?",
      opciones: [
        {
          id: "A",
          texto: "La gloria p\xF3stuma del genio"
        },
        {
          id: "B",
          texto: "El azar del genio"
        },
        {
          id: "C",
          texto: "El triunfo de pocos ingenios"
        },
        {
          id: "D",
          texto: "El genio y su momento propicio"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de integraci\xF3n. La respuesta correcta es la opci\xF3n (D) porque *El genio y su momento propicio* recoge la idea que recorre los tres p\xE1rrafos: el genio necesita un medio y una oportunidad favorables, y sin ellos no llega a serlo. La opci\xF3n (C) es la m\xE1s tentadora, pero *El triunfo de pocos ingenios* resume solo el segundo p\xE1rrafo. La (A) se limita a la permanencia de la obra (enunciado 15), y la (B) contradice el texto, que dice que el genio no es un azar."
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
var idsKey = (parte, numeros) => numeros.map((n) => `${parte}-key1-${n}`);
var rango = (desde, hasta) => Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
var sprintsPorBloque = (parte, letra, bloques, temas) => bloques.map((b, i) => ({
  id: `sprint-${letra.toLowerCase()}${i + 1}`,
  code: `${letra}-${String(i + 1).padStart(2, "0")}`,
  title: b.title,
  parte,
  mode: "sprint_reading",
  durationMinutes: 15,
  description: b.description,
  topics: b.topics ?? temas,
  questionIds: idsKey(parte, b.numeros)
}));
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
  ...sprintsPorBloque("redaccion", "R", [
    {
      title: "Segmento I \xB7 La barraca",
      description: "Un amanecer en la huerta de Valencia, de Vicente Blasco Ib\xE1\xF1ez (1898).",
      numeros: rango(1, 9)
    },
    {
      title: "Segmento II \xB7 Nuestro primer cigarro",
      description: "Dos ni\xF1os exploran un pozo y un ca\xF1averal, en un cuento de Horacio Quiroga (1917).",
      numeros: rango(10, 14)
    },
    {
      title: "Segmento III \xB7 El casabe",
      description: "C\xF3mo los ta\xEDnos convert\xEDan la yuca venenosa en pan, seg\xFAn Cayetano Coll y Toste (1907).",
      numeros: rango(15, 20)
    },
    {
      title: "Segmento IV \xB7 El clima del genio",
      description: "El genio y el momento que lo hace posible, en un ensayo de Jos\xE9 Ingenieros (1913).",
      numeros: rango(21, 25)
    }
  ], ["Idea general", "Enunciados que sobran", "Estilo e integraci\xF3n"]),
  ...sprintsPorBloque("lectura", "L", [
    {
      title: "Lectura 1 \xB7 Los inv\xE1lidos",
      description: "Narrativa: el caballo Diamante sale de la mina, en un cuento de Baldomero Lillo.",
      numeros: rango(1, 11),
      topics: ["Vocabulario", "Ideas del texto", "Inferencias"]
    },
    {
      title: "Lectura 2 \xB7 Volcanes vistos desde el espacio",
      description: "Expositivo: la NASA y el Smithsonian leen en los \xE1rboles si un volc\xE1n despierta.",
      numeros: rango(12, 18),
      topics: ["Vocabulario", "Ideas del texto", "Evidencia"]
    },
    {
      title: "Lectura 3 \xB7 La ameba de fuego",
      description: "Expositivo con gr\xE1fica: un organismo complejo que soporta un calor r\xE9cord.",
      numeros: rango(19, 25),
      topics: ["Ideas del texto", "Gr\xE1fica", "Prop\xF3sito"]
    },
    {
      title: "Lectura 4 \xB7 En paz",
      description: "Poema de Amado Nervo en el que el hablante le habla a la Vida.",
      numeros: rango(26, 32),
      topics: ["Lenguaje figurado", "Vocabulario", "Interpretaci\xF3n"]
    },
    {
      title: "Lectura 5 \xB7 Mart\xED y Rod\xF3",
      description: "Lecturas comparadas sobre la educaci\xF3n y el esp\xEDritu, y la relaci\xF3n entre ellas.",
      numeros: rango(33, 45),
      topics: ["Comparaci\xF3n", "Prop\xF3sito del autor", "Inferencias"]
    }
  ], ["Vocabulario", "Ideas del texto", "Inferencias"])
];

// src/legal/version.ts
var VERSION_LEGAL = "2026-12-12";
var MESES_DE_CONSERVACION = 4;
var INICIO_DEL_CONSENTIMIENTO = "2026-12-12T00:00:00Z";
var EDADES_DECLARADAS = ["mayor", "menor-con-permiso"];

// src/utils/youtube.ts
var HOSTS_YOUTUBE = /* @__PURE__ */ new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com"
]);
var ID_YOUTUBE_RE = /^[A-Za-z0-9_-]{11}$/;
function extraerIdYoutube(rawUrl) {
  const limpio = rawUrl.trim();
  if (!limpio) return null;
  let parsed;
  try {
    parsed = new URL(limpio);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (!HOSTS_YOUTUBE.has(host)) {
    return null;
  }
  let candidate = null;
  const segments = parsed.pathname.split("/").filter(Boolean);
  if (host === "youtu.be" || host === "www.youtu.be") {
    candidate = segments[0] ?? null;
  } else if (parsed.pathname === "/watch") {
    candidate = parsed.searchParams.get("v");
  } else if (segments.length >= 2 && (segments[0] === "shorts" || segments[0] === "embed" || segments[0] === "live")) {
    candidate = segments[1] ?? null;
  }
  if (!candidate || !ID_YOUTUBE_RE.test(candidate)) {
    return null;
  }
  return candidate;
}
function normalizarUrlYoutube(rawUrl) {
  const id = extraerIdYoutube(rawUrl);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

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
        youtube_url TEXT,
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
  const migYoutube = await dbGet(
    `SELECT version FROM schema_migrations WHERE version = 'v5_material_youtube'`
  );
  if (!migYoutube) {
    try {
      await dbRun(`ALTER TABLE study_materials ADD COLUMN youtube_url TEXT`);
    } catch {
    }
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('v5_material_youtube', ?)`,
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
       youtube_url as youtubeUrl,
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
  const youtubeUrl = payload.youtubeUrl ? normalizarUrlYoutube(payload.youtubeUrl) : null;
  await dbRun(
    `INSERT INTO study_materials (
       id, title, section, category, summary, content,
       reading_time_minutes, author_id, author_name,
       attachment_name, attachment_mime, attachment_size, attachment_url, youtube_url,
       created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      youtubeUrl,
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
  let youtubeUrl = existing?.youtubeUrl ?? null;
  if (payload.youtubeUrl !== void 0) {
    youtubeUrl = payload.youtubeUrl ? normalizarUrlYoutube(payload.youtubeUrl) : null;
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
         attachment_url = ?,
         youtube_url = ?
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
      youtubeUrl,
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
function parseOptionalYoutubeUrl(raw) {
  if (raw === void 0) return { provided: false, value: void 0 };
  if (raw === null) return { provided: true, value: null };
  if (typeof raw !== "string") return { provided: true, error: true };
  const trimmed = raw.trim();
  if (!trimmed) return { provided: true, value: null };
  const normalized = normalizarUrlYoutube(trimmed);
  if (!normalized) return { provided: true, error: true };
  return { provided: true, value: normalized };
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
      const yt = parseOptionalYoutubeUrl(body.youtubeUrl);
      if (yt.error) {
        sendJson(res, 400, {
          error: "El enlace debe ser un video v\xE1lido de YouTube (youtube.com o youtu.be).",
          code: "INVALID_YOUTUBE_URL"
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
        attachmentDataBase64: body.attachmentDataBase64,
        youtubeUrl: yt.value ?? null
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
      const yt = parseOptionalYoutubeUrl(body.youtubeUrl);
      if (yt.error) {
        sendJson(res, 400, {
          error: "El enlace debe ser un video v\xE1lido de YouTube (youtube.com o youtu.be).",
          code: "INVALID_YOUTUBE_URL"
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
        removeAttachment: body.removeAttachment,
        youtubeUrl: yt.provided ? yt.value : void 0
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
