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
  fuente: "Pruebas de Key Institute: Lectura y Redacci\xF3n con textos reales (skills paa-lectura y paa-redaccion) y Matem\xE1ticas con ejercicios gemelos de la prueba oficial (skill paa-matematicas)",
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
          id: "lectura-key2-g1",
          encabezado: "Los ejercicios del 1 al 11 se basan en la siguiente lectura:",
          notas: [
            "\xB9 *Traviesas: maderos atravesados en la v\xEDa, sobre los que se apoyan los rieles.*"
          ],
          textos: [],
          preguntas: [
            "lectura-key2-1",
            "lectura-key2-2",
            "lectura-key2-3",
            "lectura-key2-4",
            "lectura-key2-5",
            "lectura-key2-6",
            "lectura-key2-7",
            "lectura-key2-8",
            "lectura-key2-9",
            "lectura-key2-10",
            "lectura-key2-11"
          ],
          introduccion: "La lectura trata sobre Diamante, un caballo de una mina.",
          cuerpo: "El caballo permaneci\xF3 en el mismo sitio, inm\xF3vil, sin cambiar de postura. El acompasado y l\xE1nguido vaiv\xE9n de sus orejas y el movimiento de los p\xE1rpados eran los \xFAnicos signos de vida de aquel cuerpo lleno de lacras y (5) protuberancias asquerosas. Deslumbrado y ciego por la v\xEDvida claridad que la transparencia del aire hac\xEDa m\xE1s radiante e intensa, agach\xF3 la cabeza, buscando entre sus patas delanteras un refugio contra las luminosas saetas que her\xEDan sus pupilas de nict\xE1lope, incapaces de soportar (10) otra luz que la d\xE9bil y mortecina de las l\xE1mparas de seguridad.\n\nPero aquel resplandor estaba en todas partes y penetraba victorioso a trav\xE9s de sus ca\xEDdos p\xE1rpados, ceg\xE1ndolo cada vez m\xE1s; atontado dio algunos pasos (15) hacia adelante, y su cabeza choc\xF3 contra la valla de tablas que limitaba la plataforma. Pareci\xF3 sorprendido ante el obst\xE1culo y enderezando las orejas olfate\xF3 el muro, lanzando breves resoplidos de inquietud; retrocedi\xF3 buscando una salida, y nuevos obst\xE1culos se interpusieron (20) a su paso; iba y ven\xEDa entre las pilas de madera, las vagonetas y las vigas de la cabr\xEDa como un ciego que ha perdido su lazarillo. Al andar levantaba los cascos doblando los jarretes como si caminase a\xFAn entre las traviesas\xB9 de la v\xEDa de un t\xFAnel de arrastre; y un enjambre (25) de moscas que zumbaban a su alrededor sin inquietarse de las bruscas contracciones de la piel y el febril volteo del desnudo rabo, acos\xE1balo encarnizadamente, multiplicando sus feroces ataques.\n\nPor su cerebro de bestia deb\xEDa cruzar la vaga idea de (30) que estaba en un rinc\xF3n de la mina que a\xFAn no conoc\xEDa y donde un impenetrable velo rojo le ocultaba los objetos que le eran familiares.\n\nSu estad\xEDa all\xED termin\xF3 bien pronto: un caballerizo se present\xF3 con un rollo de cuerdas debajo del brazo y (35) yendo en derechura hacia \xE9l, lo at\xF3 por el cuello y, tirando del ronzal, tom\xF3 seguido del caballo la carretera cuya negra cinta iba a perderse en la abrasada llanura que dilataba por todas partes su \xE1rida superficie hacia el l\xEDmite del horizonte.\n\n(40) Diamante cojeaba atrozmente y por su vieja y oscura piel corr\xEDa un estremecimiento doloroso producido por el contacto de los rayos del sol, que desde la comba azulada de los cielos parec\xEDa complacerse en alumbrar aquel andrajo de carne palpitante para que pudieran sin duda (45) distinguirlo los voraces buitres que, como puntos casi imperceptibles perdidos en el vac\xEDo, acechaban ya aquella presa que les deparaba su buena estrella.\n\nEl conductor se detuvo al borde de una depresi\xF3n del terreno. Deshizo el nudo que oprim\xEDa el fl\xE1ccido cuello (50) del prisionero, imparti\xF3 una fuerte palmada en el anca para obligarlo a continuar adelante, dio media vuelta y se march\xF3 por donde hab\xEDa venido.\n\nAquella hondonada era cubierta por una capa de agua en la \xE9poca de las lluvias, pero los calores del est\xEDo la (55) evaporaban r\xE1pidamente. En las partes bajas conserv\xE1base alg\xFAn resto de humedad donde crec\xEDan peque\xF1os arbustos espinosos y uno que otro manojo de yerba reseca y polvorienta. En sitios ocultos hab\xEDa diminutas charcas de agua cenagosa, pero inaccesibles (60) para cualquier animal por \xE1gil y vigoroso que fuese.",
          fuente: "Fuente: Baldomero Lillo, \u201CLos inv\xE1lidos\u201D. Fragmento (p\xE1rrafos 19-25 del cuento), sin modificaciones, verificable en: https://ciudadseva.com/texto/los-invalidos/"
        },
        {
          id: "lectura-key2-g2",
          encabezado: "Los ejercicios del 12 al 18 se basan en la siguiente lectura:",
          notas: [
            "\xB9 *Magma: masa de roca fundida que se encuentra en el interior de la Tierra.*"
          ],
          textos: [],
          preguntas: [
            "lectura-key2-12",
            "lectura-key2-13",
            "lectura-key2-14",
            "lectura-key2-15",
            "lectura-key2-16",
            "lectura-key2-17",
            "lectura-key2-18"
          ],
          introduccion: "La lectura trata sobre una colaboraci\xF3n entre la NASA y el Instituto Smithsonian.",
          cuerpo: "Los cient\xEDficos saben que el cambio en las hojas de los \xE1rboles puede indicar el momento en que un volc\xE1n cercano se est\xE1 volviendo m\xE1s activo y podr\xEDa entrar en erupci\xF3n. En una nueva colaboraci\xF3n entre la NASA y el (5) Instituto Smithsonian, un grupo de cient\xEDficos ahora cree que es posible detectar estos cambios desde el espacio.\n\nA medida que el magma\xB9 volc\xE1nico asciende a trav\xE9s de la corteza terrestre, libera di\xF3xido de carbono y otros gases que suben a la superficie. Los \xE1rboles que absorben (10) el di\xF3xido de carbono se vuelven m\xE1s verdes y frondosos. Estos cambios son visibles en im\xE1genes de sat\xE9lites de la NASA como el Landsat 8, junto con instrumentos aerotransportados que forman parte del Experimento Unificado de Validaci\xF3n desde el Aire: de la Tierra al (15) Oc\xE9ano (AVUELO, por sus siglas en ingl\xE9s).\n\nEl diez por ciento de la poblaci\xF3n mundial vive en zonas susceptibles a riesgos ocasionados por los volcanes. Los pobladores que viven o trabajan a pocos kil\xF3metros de una erupci\xF3n se enfrentan a peligros que (20) incluyen la expulsi\xF3n de rocas y polvo y oleadas de gases calientes y t\xF3xicos. A mayor distancia, los residentes y las propiedades son vulnerables a deslizamientos de tierra, lluvia de cenizas y tsunamis que pueden ocurrir despu\xE9s de las explosiones volc\xE1nicas. No hay forma de prevenir (25) las erupciones de los volcanes, lo que hace que las primeras se\xF1ales de actividad volc\xE1nica sean cruciales para la seguridad p\xFAblica. Seg\xFAn el Servicio Geol\xF3gico de Estados Unidos, socio de la misi\xF3n Landsat de la NASA, Estados Unidos es uno de los pa\xEDses con mayor actividad (30) volc\xE1nica del mundo.",
          fuente: "Fuente: Equipo de redacci\xF3n de Ciencia de la NASA (James Riordon), \u201CIm\xE1genes satelitales de la NASA podr\xEDan proporcionar alertas tempranas de volcanes\u201D, NASA Ciencia. Fragmento (p\xE1rrafos 1-3), sin modificaciones, verificable en: https://ciencia.nasa.gov/ciencias-terrestres/imagenes-satelitales-de-la-nasa-podrian-proporcionar-alertas-tempranas-de-volcanes/"
        },
        {
          id: "lectura-key2-g3",
          encabezado: "Los ejercicios del 19 al 25 se basan en la siguiente lectura:",
          notas: [
            "\xB9 *Eucariotas: organismos cuyas c\xE9lulas tienen en su interior un n\xFAcleo celular diferenciado.*"
          ],
          textos: [],
          preguntas: [
            "lectura-key2-19",
            "lectura-key2-20",
            "lectura-key2-21",
            "lectura-key2-22",
            "lectura-key2-23",
            "lectura-key2-24",
            "lectura-key2-25"
          ],
          introduccion: "La lectura trata sobre un descubrimiento cient\xEDfico en un parque nacional de California.",
          cuerpo: "Cient\xEDficos financiados por la NASA han descubierto un organismo que vive a temperaturas extremas, condiciones que antes se consideraban imposibles para las formas de vida complejas. Las altas temperaturas pueden causar la (5) destrucci\xF3n de componentes celulares esenciales, lo cual representa un gran problema para las c\xE9lulas que poseen estructuras complejas, como un n\xFAcleo que contiene informaci\xF3n gen\xE9tica delicada.\n\nEn las aguas c\xE1lidas del Parque Nacional Volc\xE1nico (10) Lassen, en California, un equipo de cient\xEDficos observ\xF3 una ameba capaz de reproducirse por divisi\xF3n a una sorprendente temperatura de 63 grados Celsius (145 grados Fahrenheit), estableciendo as\xED un r\xE9cord del l\xEDmite superior de temperatura para todos los eucariotas\xB9 (15) conocidos. La Incendiamoeba cascadensis, tambi\xE9n conocida como ameba de fuego, deja de reproducirse por encima de los 63 grados cent\xEDgrados, pero permanece activa y se desplaza en busca de alimento a temperaturas de hasta 64 grados cent\xEDgrados (147 Fahrenheit). El l\xEDmite (20) previo para los eucariotas, establecido en 60 grados Celsius (140 Fahrenheit), correspond\xEDa a unas pocas especies de hongos y algas rojas. Los resultados fueron publicados el martes en la revista cient\xEDfica Cell.\n\nDesde hace mucho tiempo, los astrobi\xF3logos han (25) estudiado los l\xEDmites de la supervivencia de la vida en la Tierra para determinar c\xF3mo podr\xEDan vivir los organismos en otros mundos, como Marte, donde las condiciones son menos hospitalarias que en nuestro planeta natal. Los organismos que sobreviven en los l\xEDmites de la (30) habitabilidad \u2014soportando temperaturas y niveles de pH extremos, radiaci\xF3n y otras condiciones ambientales adversas\u2014 se conocen como extrem\xF3filos. Estudiarlos ayuda a los cient\xEDficos a comprender de qu\xE9 es capaz la vida tal como la conocemos. Adem\xE1s, los extrem\xF3filos (35) producen prote\xEDnas \xFAnicas que pueden tener aplicaciones prometedoras en biotecnolog\xEDa, abarcando desde usos industriales hasta la medicina.",
          fuente: "Fuente: Equipo de redacci\xF3n de Ciencia de la NASA, \u201CInvestigaci\xF3n financiada por la NASA descubre vida compleja que desaf\xEDa un calor r\xE9cord\u201D, NASA Ciencia. Fragmento (p\xE1rrafos 1-3), sin modificaciones, verificable en: https://ciencia.nasa.gov/ciencias-terrestres/investigacion-financiada-por-la-nasa-descubre-vida-compleja-que-desafia-un-calor-record/",
          figura: "/simulacro/figuras/lectura-key2-g3.svg",
          descripcionFigura: "Temperaturas de referencia y l\xEDmites de la ameba de fuego. Gr\xE1fica de barras horizontales en \xB0C, con un eje de 0 a 70: Umbral para considerar term\xF3filo a un organismo, 45 \xB0C; R\xE9cord de hongos y algas rojas, 60 \xB0C; Ameba de fuego: se reproduce hasta, 63 \xB0C; Ameba de fuego: se mantiene activa hasta, 64 \xB0C. Datos tomados del mismo art\xEDculo de NASA Ciencia."
        },
        {
          id: "lectura-key2-g4",
          encabezado: "Los ejercicios del 26 al 32 se basan en el siguiente texto:",
          notas: [],
          textos: [],
          preguntas: [
            "lectura-key2-26",
            "lectura-key2-27",
            "lectura-key2-28",
            "lectura-key2-29",
            "lectura-key2-30",
            "lectura-key2-31",
            "lectura-key2-32"
          ],
          introduccion: "La lectura es un poema en el que el hablante se dirige a la Vida.",
          cuerpo: "Muy cerca de mi ocaso, yo te bendigo, Vida,\nporque nunca me diste ni esperanza fallida,\nni trabajos injustos, ni pena inmerecida;\nporque veo al final de mi rudo camino\n(5) que yo fui el arquitecto de mi propio destino;\nque si extraje la miel o la hiel de las cosas,\nfue porque en ellas puse hiel o mieles sabrosas:\ncuando plant\xE9 rosales cosech\xE9 siempre rosas.\n\nCierto, a mis lozan\xEDas va a seguir el invierno:\n(10) \xA1mas t\xFA no me dijiste que mayo fuese eterno!\n\nHall\xE9 sin duda largas las noches de mis penas;\nmas no me prometiste tan s\xF3lo noches buenas;\ny en cambio tuve algunas santamente serenas\u2026\n\nAm\xE9, fui amado, el sol acarici\xF3 mi faz.\n(15) \xA1Vida, nada me debes! \xA1Vida, estamos en paz!",
          fuente: "Fuente: Amado Nervo, \u201CEn paz\u201D (poema completo (sin el ep\xEDgrafe)), sin modificaciones, verificable en: https://ciudadseva.com/texto/en-paz/"
        },
        {
          id: "lectura-key2-g5",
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
            "lectura-key2-33",
            "lectura-key2-34",
            "lectura-key2-35",
            "lectura-key2-36",
            "lectura-key2-37",
            "lectura-key2-38",
            "lectura-key2-39",
            "lectura-key2-40",
            "lectura-key2-41",
            "lectura-key2-42",
            "lectura-key2-43",
            "lectura-key2-44",
            "lectura-key2-45"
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
          id: "redaccion-key2-g1",
          encabezado: "Utilice el siguiente texto (Segmento I) para contestar los ejercicios del 1 al 9.",
          cuerpo: "(1) Desperez\xF3se la inmensa vega bajo el resplandor azulado del amanecer, ancha faja de luz que asomaba por la parte del Mediterr\xE1neo.\n\n(2) Los \xFAltimos ruise\xF1ores, cansados de animar con sus trinos aquella noche de oto\xF1o, que por lo tibio de su ambiente parec\xEDa de primavera, lanzaban el gorjeo final como si les hiriese la luz del alba con sus reflejos de acero. (3) De las techumbres de paja de las barracas sal\xEDan las bandadas de gorriones como un tropel de pilluelos perseguidos, (4) y las copas de los \xE1rboles empezaban \xE1 estremecerse bajo los primeros jugueteos de estos granujas del espacio, que todo lo alborotaban con el roce de sus blusas de plumas.\n\n(5) Apag\xE1banse lentamente los rumores que hab\xEDan poblado la noche: (6) el borboteo de las acequias, el murmullo de los ca\xF1averales, los ladridos de los mastines vigilantes.\n\n(7) Despertaba la huerta, y sus bostezos eran cada vez m\xE1s ruidosos. (8) Rodaba el canto del gallo de barraca en barraca. (9) Los campanarios de los pueblecitos devolv\xEDan con ruidoso badajeo el toque de misa primera que sonaba \xE1 lo lejos, en las torres de Valencia, esfumadas por la distancia. (10) De los corrales sal\xEDa un discordante concierto animal: (11) relinchos de caballos, mugidos de vacas, cloquear de gallinas, balidos de corderos, ronquidos de cerdos; (12) un despertar ruidoso de bestias que, al sentir la fresca caricia del alba cargada de acre perfume de vegetaci\xF3n, deseaban correr por los campos.\n\n(13) El espacio se empapaba de luz; (14) disolv\xEDanse las sombras, como tragadas por los abiertos surcos y las masas de follaje. (15) En la indecisa neblina del amanecer iban fijando sus contornos h\xFAmedos y brillantes las filas de moreras y frutales, las ondulantes l\xEDneas de ca\xF1as, los grandes cuadros de hortalizas, semejantes \xE1 enormes pa\xF1uelos verdes, y la tierra roja cuidadosamente labrada.",
          fuente: "Fuente: Vicente Blasco Ib\xE1\xF1ez, La barraca (1898), cap. I, p\xE1rrafos 1-5. Valencia, Prometeo; Project Gutenberg #14944. https://www.gutenberg.org/ebooks/14944",
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-key2-1",
            "redaccion-key2-2",
            "redaccion-key2-3",
            "redaccion-key2-4",
            "redaccion-key2-5",
            "redaccion-key2-6",
            "redaccion-key2-7",
            "redaccion-key2-8",
            "redaccion-key2-9"
          ]
        },
        {
          id: "redaccion-key2-g2",
          encabezado: "Utilice el siguiente texto (Segmento II) para contestar los ejercicios del 10 al 14.",
          cuerpo: "(1) Pas\xE1bamos el d\xEDa entero huroneando por la quinta bien que las higueras, demasiado tupidas al pie, nos inquietaran un poco. (2) El pozo tambi\xE9n suscitaba nuestras preocupaciones geogr\xE1ficas. (3) Era \xE9ste un viejo pozo inconcluso, cuyos trabajos se hab\xEDan detenido a los catorce metros sobre el fondo de piedra, y que desaparec\xEDa ahora entre los culantrillos y doradillas de sus paredes. (4) Era, sin embargo, menester explorarlo, (5) y por v\xEDa de avanzada logramos con infinitos esfuerzos llevar hasta su borde una gran piedra. (6) Como el pozo quedaba oculto tras un macizo de ca\xF1as, nos fu\xE9 permitida esta maniobra sin que mam\xE1 se enterase. (7) No obstante, Mar\xEDa, cuya inspiraci\xF3n po\xE9tica prim\xF3 siempre en nuestras empresas, obtuvo que aplaz\xE1ramos el fen\xF3meno hasta que una gran lluvia, llenando el pozo, nos proporcionara satisfacci\xF3n art\xEDstica, a la par que cient\xEDfica.\n\n(8) Pero lo que sobre todo atrajo nuestros asaltos diarios fu\xE9 el ca\xF1averal. (9) Tardamos dos semanas enteras en explorar como era debido aquel diluviano enredo de varas verdes, varas secas, varas verticales, varas dobladas, atravesadas, rotas hacia tierra. (10) Las hojas secas, detenidas en su ca\xEDda, entretej\xEDan el macizo, que llenaba el aire de polvo y briznas al menor contacto.\n\n(11) Aclaramos el secreto, sin embargo; (12) y sentados con mi hermana en la sombr\xEDa guarida de alg\xFAn rinc\xF3n, bien juntos y mudos en la semioscuridad, gozamos horas enteras el orgullo de no sentir miedo.",
          fuente: 'Fuente: Horacio Quiroga, "Nuestro primer cigarro", en Cuentos de amor de locura y de muerte (1917). ed. de 1917; Project Gutenberg #13507. https://www.gutenberg.org/ebooks/13507',
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-key2-10",
            "redaccion-key2-11",
            "redaccion-key2-12",
            "redaccion-key2-13",
            "redaccion-key2-14"
          ]
        },
        {
          id: "redaccion-key2-g3",
          encabezado: "Utilice el siguiente texto (Segmento III) para contestar los ejercicios del 15 al 20.",
          cuerpo: "(1) De esto se puede hablar aqu\xED, porque donde hacen los jarros, hacen los cubiertos; (2) y el metal, lo mismo tienen que hervirlo, y mezclarlo, y enfriarlo, y aplastarlo en l\xE1minas para hacer un jarr\xF3n que para hacer una cuchara de t\xE9. (3) Es hermoso ver eso, y parece que est\xE1 uno en las entra\xF1as de la tierra, (4) all\xE1 donde est\xE1 el fuego como el mar, que rebosa a veces y quiere salir, que es cuando hay terremotos, y cuando echan humo y agua caliente y cenizas y lava los volcanes, como si se estuviera quemando por adentro el mundo. (5) Eso parece el taller de plater\xEDa cuando est\xE1n derritiendo el metal. (6) En un horno se cocinan las piedras, que dan humo y se van desmoronando, y parecen cera que se derrite, y como un agua turbia. (7) En una caldera hierven juntos el n\xEDquel, el cobre y el zinc, y luego enfr\xEDan la mezcla de los tres metales, y la cortan en barras antes que se acabe de enfriar. (8) No se sabe qu\xE9 es; (9) pero uno ve con respeto, y como con cari\xF1o, a aquellos hombres de delantal y cachucha que sacan con la pala larga de un horno a otro el metal hirviente; (10) tienen cara de gente buena, aquellos hombres de cachucha: (11) ya no es piedra el metal, como era cuando lo trajo el carret\xF3n, (12) sino que lo que era piedra se ha hecho barro y ceniza con el calor del horno, (13) y el metal est\xE1 en la caldera, hirviendo con un ruido que parece susurro, (14) como cuando se tiende la espuma por la playa, o sopla un aire de ma\xF1ana en las hojas del bosque. (15) Sin saber por qu\xE9, se calla uno, (16) y se siente como m\xE1s fuerte, en el taller de las calderas.",
          fuente: "Fuente: Jos\xE9 Mart\xED, \xABHistoria de la cuchara y el tenedor\xBB, en La Edad de Oro (1889). Nueva York, 1889; Project Gutenberg #19898. https://www.gutenberg.org/ebooks/19898",
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-key2-15",
            "redaccion-key2-16",
            "redaccion-key2-17",
            "redaccion-key2-18",
            "redaccion-key2-19",
            "redaccion-key2-20"
          ]
        },
        {
          id: "redaccion-key2-g4",
          encabezado: "Utilice el siguiente texto (Segmento IV) para contestar los ejercicios del 21 al 25.",
          cuerpo: "(1) Ning\xFAn fil\xF3sofo, estadista, sabio \xF3 poeta alcanza la genialidad mientras en su medio se siente ex\xF3tico \xF3 inoportuno; (2) necesita condiciones propicias de tiempo y de lugar para que su aptitud desempe\xF1e una funci\xF3n. (3) El ambiente constituye el \xABclima\xBB del genio y la oportunidad marca su \xABhora\xBB. (4) Sin ellos ning\xFAn cerebro excepcional puede elevarse \xE1 la genialidad; (5) pero el uno y la otra no bastan para creerla en un cerebro mediocre.\n\n(6) Nacen muchos ingenios excelentes en cada siglo. (7) Uno, entre cien, encuentra tal clima y tal hora que lo destina fatalmente \xE1 la culminaci\xF3n: (8) es como si la buena semilla cayera en terreno f\xE9rtil y en v\xEDsperas de lluvia. (9) \xC9se es el secreto de su gloria: coincidir con la oportunidad que necesita de \xE9l. (10) Se entreabre y crece, sintetizando un ideal impl\xEDcito en el porvenir inminente \xF3 remoto: presinti\xE9ndolo, instituy\xE9ndolo, ense\xF1\xE1ndolo, ilumin\xE1ndolo, imponi\xE9ndolo.\n\n(11) El genio no es un azar ni una enfermedad; ni es, tampoco, un capricho intercalado en el curso de la historia. (12) Es una convergencia de aptitudes personales y de circunstancias infinitas. (13) Cuando una raza, un arte, una ciencia \xF3 un credo preparan su advenimiento \xF3 atraviesan por una renovaci\xF3n fundamental, \xE9l aparece, extraordinario, personificando nuevas orientaciones de los pueblos \xF3 de las ideas. (14) Las anuncia como artista \xF3 profeta, las desentra\xF1a como inventor \xF3 fil\xF3sofo, las emprende como conquistador \xF3 estadista. (15) Sus obras le sobreviven y permiten reconocer su huella \xE1 trav\xE9s del tiempo. (16) Es rectil\xEDneo \xE9 incontrastable porque encuentra su clima y su hora: vuela y vuela, superior \xE1 todos los obst\xE1culos, hasta alcanzar la genialidad. (17) Llegando \xE1 deshoras vivir\xEDa inquieto, fluctuante, desorientado; ser\xEDa siempre intr\xEDnsecamente un ingenio, podr\xEDa llegar al talento si se acomodara \xE1 alguna de sus vocaciones adventicias, pero no ser\xEDa un genio. (18) No podr\xEDa serlo. Nunca.",
          fuente: 'Fuente: Jos\xE9 Ingenieros, El hombre mediocre (1913), cap. VIII, "El clima del genio", p\xE1rrafos 3-5. Madrid, Renacimiento; Project Gutenberg #64974. https://www.gutenberg.org/ebooks/64974',
          notas: [],
          textos: [],
          preguntas: [
            "redaccion-key2-21",
            "redaccion-key2-22",
            "redaccion-key2-23",
            "redaccion-key2-24",
            "redaccion-key2-25"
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
      referencia: "**C\xEDrculo:** En un c\xEDrculo de radio *r*, el \xE1rea es igual a \u03C0*r*\xB2. La circunferencia es igual a 2\u03C0*r*. El n\xFAmero de grados en la curva total de la circunferencia es igual a 360.\n\n**Tri\xE1ngulo:** La suma de las medidas en grados de los \xE1ngulos de un tri\xE1ngulo es 180.\n\n**Definici\xF3n de s\xEDmbolos:**\n\n* \u2264 es menor que o igual a\n* < es menor que\n* \u2265 es mayor que o igual a\n* > es mayor que\n* m\u2220 medida del \xE1ngulo\n* \u2225 es paralelo a\n* \u2260 no es igual\n* \u22A5 es perpendicular a\n* 15\xB0 significa 15 grados\n\nSi el \u2220*CDA* es un \xE1ngulo recto, entonces:\n\n1. (*AC*)\xB2 = (*AD*)\xB2 + (*DC*)\xB2\n2. el \xE1rea del \u2206*ABC* = (*AB* \xD7 *CD*)/2\n\n**NOTAS**\n\n1. Las figuras que acompa\xF1an a los ejercicios de esta prueba proveen informaci\xF3n \xFAtil para resolverlos. Est\xE1n dibujadas tan exactamente como ha sido posible, EXCEPTO cuando se dice en un problema espec\xEDfico que la figura no ha sido dibujada a escala. Todas las figuras son planas a menos que se indique lo contrario.\n2. Todos los n\xFAmeros que se usan son n\xFAmeros reales.\n3. El dominio de cualquier funci\xF3n *f*, que aparezca en esta prueba, es el conjunto de todos los n\xFAmeros reales *x* para los cuales *f* (*x*) es un n\xFAmero real.",
      figuraReferencia: "/simulacro/figuras/formulario-key2.webp",
      grupos: [
        {
          id: "matematicas-key2-g1",
          notas: [],
          textos: [],
          preguntas: [
            "matematicas-key2-1",
            "matematicas-key2-2",
            "matematicas-key2-3",
            "matematicas-key2-4",
            "matematicas-key2-5",
            "matematicas-key2-6",
            "matematicas-key2-7",
            "matematicas-key2-8",
            "matematicas-key2-9",
            "matematicas-key2-10",
            "matematicas-key2-11",
            "matematicas-key2-12",
            "matematicas-key2-13",
            "matematicas-key2-14",
            "matematicas-key2-15"
          ],
          encabezado: "Ejercicios de selecci\xF3n m\xFAltiple (1 al 45)"
        },
        {
          id: "matematicas-key2-g2",
          notas: [],
          textos: [],
          preguntas: [
            "matematicas-key2-16",
            "matematicas-key2-17"
          ],
          encabezado: "Utilice la siguiente gr\xE1fica para contestar los ejercicios 16 y 17.",
          figura: "/simulacro/figuras/matematicas-key2-g2.webp",
          descripcionFigura: "Gr\xE1fica de barras titulada \xABCantidad de estudiantes seg\xFAn los libros que leyeron durante las vacaciones\xBB. Eje horizontal: cantidad de libros le\xEDdos, de 1 a 6. Eje vertical: cantidad de estudiantes, de 0 a 6. Altura de cada barra: 1 libro, 5 estudiantes; 2 libros, 2; 3 libros, 4; 4 libros, 1; 5 libros, 0 (sin barra); 6 libros, 3."
        },
        {
          id: "matematicas-key2-g3",
          notas: [],
          textos: [],
          preguntas: [
            "matematicas-key2-18",
            "matematicas-key2-19",
            "matematicas-key2-20",
            "matematicas-key2-21",
            "matematicas-key2-22",
            "matematicas-key2-23",
            "matematicas-key2-24",
            "matematicas-key2-25",
            "matematicas-key2-26",
            "matematicas-key2-27",
            "matematicas-key2-28",
            "matematicas-key2-29",
            "matematicas-key2-30",
            "matematicas-key2-31",
            "matematicas-key2-32",
            "matematicas-key2-33",
            "matematicas-key2-34",
            "matematicas-key2-35",
            "matematicas-key2-36",
            "matematicas-key2-37",
            "matematicas-key2-38",
            "matematicas-key2-39",
            "matematicas-key2-40",
            "matematicas-key2-41",
            "matematicas-key2-42",
            "matematicas-key2-43",
            "matematicas-key2-44",
            "matematicas-key2-45"
          ]
        },
        {
          id: "matematicas-key2-g4",
          notas: [],
          textos: [],
          preguntas: [
            "matematicas-key2-46",
            "matematicas-key2-47",
            "matematicas-key2-48",
            "matematicas-key2-49",
            "matematicas-key2-50",
            "matematicas-key2-51",
            "matematicas-key2-52",
            "matematicas-key2-53",
            "matematicas-key2-54",
            "matematicas-key2-55"
          ],
          encabezado: "Ejercicios de suplir la respuesta (46 al 55)",
          instrucciones: "**INSTRUCCIONES**\n\nEn esta parte los ejercicios tienen un formato diferente. No se tienen opciones para escoger. Es necesario que usted resuelva el ejercicio y escriba su respuesta en los encasillados que se proveen en la hoja de respuestas. Luego, debe oscurecer en la columna correspondiente los c\xEDrculos con los n\xFAmeros y s\xEDmbolos que escribi\xF3 arriba.\n\n**OBSERVACIONES**\n\n- Los ejercicios no producen respuestas que consistan de n\xFAmeros con signos negativos, expresiones literales o radicales. Se excluyen tambi\xE9n los problemas que requieran m\xE1s de cuatro espacios para suplir la respuesta.\n- Las respuestas que son n\xFAmeros mixtos como 2\xBD deben registrarse como una expresi\xF3n decimal (2.5) o como una fracci\xF3n impropia (5/2); de lo contrario la interpretaci\xF3n podr\xEDa resultar ambigua.\n- Si se oscurece m\xE1s de un c\xEDrculo en la misma columna se invalida la respuesta.\n- Solo se recibir\xE1 cr\xE9dito por las respuestas registradas correctamente en los c\xEDrculos de la hoja de respuestas.\n- Debe registrarse una sola respuesta aunque haya otras (m\xE1s de una) respuestas correctas.\n- Registre las respuestas con precisi\xF3n decimal, si opta por usar esa notaci\xF3n. Por ejemplo, si la respuesta es 2/3, ser\xEDan aceptables las expresiones .666 y .667, pero .66 no ser\xEDa aceptable ni tampoco .67.\n\n**NOTA**\n\nRecuerde que puede utilizar cualquier espacio del folleto para hacer c\xF3mputos o anotaciones."
        }
      ],
      descripcionFiguraReferencia: "F\xF3rmulas ilustradas: c\xEDrculo de radio r (A = \u03C0r\xB2, C = 2\u03C0r); rect\xE1ngulo de largo l y ancho a (A = la); tri\xE1ngulo de base b y altura h (A = \xBDbh); prisma rectangular (V = lah); cilindro circular recto (V = \u03C0r\xB2h); tri\xE1ngulo rect\xE1ngulo de catetos a, b e hipotenusa c (c\xB2 = a\xB2 + b\xB2); tri\xE1ngulo de 30\xB0, 60\xB0 y 90\xB0 con lados x, \u221A3x y 2x; tri\xE1ngulo de 45\xB0, 45\xB0 y 90\xB0 con lados s, s y \u221A2s.",
      figuraTriangulo: "/simulacro/figuras/referencia-key2.webp",
      descripcionFiguraTriangulo: "Tri\xE1ngulo ABC con el v\xE9rtice C arriba y la base AB horizontal. La altura CD, punteada, baja desde C y forma un \xE1ngulo recto con AB en el punto D."
    }
  ],
  preguntas: {
    "lectura-key2-1": {
      id: "lectura-key2-1",
      parte: "lectura",
      numero: 1,
      grupo: "lectura-key2-g1",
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
          texto: "coplas."
        },
        {
          id: "D",
          texto: "chispas."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El caballo busca \u201Cun refugio contra las luminosas saetas que her\xEDan sus pupilas\u201D: lo que lo hiere es la luz del sol, as\xED que \u201Csaetas\u201D equivale a rayos. La opci\xF3n (A), manecillas, es el distractor m\xE1s fuerte, porque es otra acepci\xF3n real de la palabra, pero aqu\xED no hay reloj, sino una claridad que lastima. La (C), coplas, es otra acepci\xF3n que no hiere los ojos. La (D), chispas, est\xE1 contagiada por las \u201Cl\xE1mparas de seguridad\u201D, pero el pasaje habla de luz solar, no de fuego. Por lo tanto, la respuesta correcta es la (B)."
    },
    "lectura-key2-2": {
      id: "lectura-key2-2",
      parte: "lectura",
      numero: 2,
      grupo: "lectura-key2-g1",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Cronzal\u201D (l\xEDnea 36) se refiere a",
      opciones: [
        {
          id: "A",
          texto: "un freno."
        },
        {
          id: "B",
          texto: "un rollo."
        },
        {
          id: "C",
          texto: "una cuerda."
        },
        {
          id: "D",
          texto: "un nudo."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El caballerizo llega \u201Ccon un rollo de cuerdas\u201D, ata al caballo \u201Cpor el cuello\u201D y lo lleva \u201Ctirando del ronzal\u201D; el ronzal es la cuerda atada al animal. La opci\xF3n (B), un rollo, es el distractor m\xE1s fuerte, porque se menciona justo antes, pero es lo que el hombre carga, no lo que jala. La (A), un freno, tambi\xE9n gu\xEDa a un caballo, pero va en la boca, no \u201Cpor el cuello\u201D. La (D), un nudo, aparece despu\xE9s (\u201CDeshizo el nudo\u201D), pero es la atadura, no lo que se jala. As\xED, la respuesta correcta es la (C)."
    },
    "lectura-key2-3": {
      id: "lectura-key2-3",
      parte: "lectura",
      numero: 3,
      grupo: "lectura-key2-g1",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Ccenagosa\u201D (l\xEDnea 59) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "fangosa."
        },
        {
          id: "B",
          texto: "escasa."
        },
        {
          id: "C",
          texto: "estancada."
        },
        {
          id: "D",
          texto: "salobre."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El texto habla de \u201Cdiminutas charcas de agua cenagosa\u201D: es agua mezclada con cieno, es decir, fangosa. La opci\xF3n (B), escasa, es el distractor m\xE1s fuerte, porque el contexto sugiere poca agua (\u201Cdiminutas\u201D, \u201Calg\xFAn resto de humedad\u201D), pero \u201Cdiminutas\u201D califica a las charcas, no a la clase de agua. La (C), estancada, es un casi sin\xF3nimo atractivo, pues las charcas est\xE1n en \u201Csitios ocultos\u201D, pero dice que el agua no corre, no que tenga lodo. La (D), salobre, no tiene apoyo: el texto nunca menciona sal. En consecuencia, la mejor opci\xF3n es la (A)."
    },
    "lectura-key2-4": {
      id: "lectura-key2-4",
      parte: "lectura",
      numero: 4,
      grupo: "lectura-key2-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las siguientes opciones resume MEJOR la lectura?",
      opciones: [
        {
          id: "A",
          texto: "Un caballo cegado por el sol busca una salida entre obst\xE1culos."
        },
        {
          id: "B",
          texto: "Unos buitres esperan que un caballo agonizante muera en la llanura."
        },
        {
          id: "C",
          texto: "Un caballo maltrecho es sacado de la mina y abandonado."
        },
        {
          id: "D",
          texto: "Un caballo enfermo es llevado a un lugar tranquilo para descansar."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de resumen. El fragmento muestra al caballo ciego y desorientado en la plataforma, luego a un caballerizo que lo lleva por la carretera hasta una hondonada, y por \xFAltimo c\xF3mo \u201Cimparti\xF3 una fuerte palmada en el anca\u201D y \u201Cse march\xF3 por donde hab\xEDa venido\u201D, dejando solo a un animal cojo y enfermo. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque resume bien el comienzo (\u201Ciba y ven\xEDa entre las pilas de madera\u201D), pero es una parte, no el todo: omite el traslado y el abandono. La (B) toma un detalle secundario, el de los buitres que \u201Cacechaban ya aquella presa\u201D, y lo eleva a tema. La (D) es lo que se esperar\xEDa de un animal viejo, pero el texto lo llama \u201Cprisionero\u201D y no menciona cuidado ni descanso. Por eso, la respuesta correcta es la (C)."
    },
    "lectura-key2-5": {
      id: "lectura-key2-5",
      parte: "lectura",
      numero: 5,
      grupo: "lectura-key2-g1",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, se puede INFERIR que la luz del sol cegaba al caballo porque",
      opciones: [
        {
          id: "A",
          texto: "una enfermedad le hab\xEDa da\xF1ado la vista hac\xEDa tiempo."
        },
        {
          id: "B",
          texto: "sus ojos solo toleraban la penumbra de las galer\xEDas."
        },
        {
          id: "C",
          texto: "el calor de la llanura le irritaba los ojos."
        },
        {
          id: "D",
          texto: "su vista estaba muy debilitada por la vejez."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de inferencia. El narrador habla de las \u201Cpupilas de nict\xE1lope\u201D del caballo, \u201Cincapaces de soportar otra luz que la d\xE9bil y mortecina de las l\xE1mparas de seguridad\u201D; si solo tolera esa luz, se infiere que ha vivido en la penumbra de la mina. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque el cuerpo est\xE1 \u201Clleno de lacras\u201D, pero es una inferencia plausible que el texto no autoriza: nunca relaciona esas lacras con los ojos. La (C) toma el calor de la llanura, pero el texto atribuye la ceguera a la \u201Cv\xEDvida claridad\u201D, no a la temperatura. La (D) es lo que se esperar\xEDa de un animal de \u201Cvieja y oscura piel\u201D, pero ese dato describe la piel, no la vista. Por lo tanto, la respuesta correcta es la (B): sus ojos solo toleraban la penumbra de las galer\xEDas."
    },
    "lectura-key2-6": {
      id: "lectura-key2-6",
      parte: "lectura",
      numero: 6,
      grupo: "lectura-key2-g1",
      tipo: "opcion",
      enunciado: "De la lectura se puede INFERIR que, ya en la superficie, el caballo",
      opciones: [
        {
          id: "A",
          texto: "se guiaba por el olfato y el o\xEDdo."
        },
        {
          id: "B",
          texto: "segu\xEDa a su gu\xEDa porque lo reconoc\xEDa."
        },
        {
          id: "C",
          texto: "se sent\xEDa aliviado al dejar atr\xE1s la oscuridad."
        },
        {
          id: "D",
          texto: "repet\xEDa al andar los movimientos propios del t\xFAnel."
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de inferencia. Ya en la superficie, el caballo anda as\xED: \u201CAl andar levantaba los cascos doblando los jarretes como si caminase a\xFAn entre las traviesas de la v\xEDa de un t\xFAnel de arrastre\u201D; su cuerpo repite el modo de moverse que aprendi\xF3 en los t\xFAneles. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque \u201Cenderezando las orejas olfate\xF3 el muro\u201D, pero es una inferencia plausible que el texto no autoriza: justo despu\xE9s \u201Cnuevos obst\xE1culos se interpusieron a su paso\u201D, as\xED que no se guiaba por esos sentidos. La (B) parte de que el caballerizo sale \u201Cseguido del caballo\u201D, pero el texto no dice que lo reconociera: lo lleva atado, \u201Ctirando del ronzal\u201D. La (C) es lo que se esperar\xEDa al salir de la oscuridad, pero el texto lo niega: lanzaba \u201Cbreves resoplidos de inquietud\u201D. As\xED, la respuesta correcta es la (D)."
    },
    "lectura-key2-7": {
      id: "lectura-key2-7",
      parte: "lectura",
      numero: 7,
      grupo: "lectura-key2-g1",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: "L\xEDneas 12-14 (\u201CPero aquel resplandor... cada vez m\xE1s\u201D)"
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
      retroalimentacion: "En este ejercicio de an\xE1lisis, interpretaci\xF3n e inferencias se eval\xFAa la identificaci\xF3n de evidencias en el texto para validar las inferencias. La respuesta anterior sostiene que el caballo conserva en la superficie el modo de andar de la mina, y lo prueba un solo pasaje: \u201Clevantaba los cascos doblando los jarretes como si caminase a\xFAn entre las traviesas de la v\xEDa de un t\xFAnel de arrastre\u201D. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque \u201Cenderezando las orejas olfate\xF3 el muro\u201D sostiene la idea de guiarse por el olfato y el o\xEDdo, pero muestra su reacci\xF3n ante un obst\xE1culo, no un h\xE1bito de la mina. La (D) contiene \u201Clo at\xF3 por el cuello y, tirando del ronzal\u201D, que sostiene la idea de dejarse llevar, pero describe al caballerizo, no el andar del caballo. La (A) describe la luz que lo ciega. Por lo tanto, la respuesta correcta es la (C)."
    },
    "lectura-key2-8": {
      id: "lectura-key2-8",
      parte: "lectura",
      numero: 8,
      grupo: "lectura-key2-g1",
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
      retroalimentacion: "Este ejercicio es de an\xE1lisis literario, espec\xEDficamente de figuras ret\xF3ricas. La met\xE1fora identifica un elemento con otro sin nexo; el s\xEDmil los compara mediante un nexo como \u201Ccomo\u201D o \u201Ccual\u201D; la hip\xE9rbole exagera de forma intencional; la personificaci\xF3n atribuye rasgos humanos a seres que no los tienen. En la expresi\xF3n, el narrador dice que el caballo \u201Ciba y ven\xEDa entre las pilas de madera, las vagonetas y las vigas de la cabr\xEDa como un ciego que ha perdido su lazarillo\u201D: compara dos elementos con el nexo \u201Ccomo\u201D. La opci\xF3n (A), met\xE1fora, es el distractor m\xE1s fuerte, porque tambi\xE9n hay una relaci\xF3n de semejanza entre el animal y el ciego, pero aqu\xED la comparaci\xF3n es expl\xEDcita, no una identificaci\xF3n directa. La (C), hip\xE9rbole, no corresponde, ya que la imagen no exagera, sino que describe con exactitud la desorientaci\xF3n del animal. La (D), personificaci\xF3n, tampoco, porque no se le atribuyen acciones humanas: solo se le compara con un ser humano. Por lo tanto, la respuesta correcta es la (B), s\xEDmil."
    },
    "lectura-key2-9": {
      id: "lectura-key2-9",
      parte: "lectura",
      numero: 9,
      grupo: "lectura-key2-g1",
      tipo: "opcion",
      enunciado: "En la lectura, la expresi\xF3n \u201Caquel andrajo de carne palpitante\u201D (l\xEDneas 43-44) se refiere a que el caballo",
      opciones: [
        {
          id: "A",
          texto: "ten\xEDa el cuerpo cubierto de llagas y heridas."
        },
        {
          id: "B",
          texto: "temblaba de miedo ante los buitres."
        },
        {
          id: "C",
          texto: "estaba destrozado, aunque segu\xEDa con vida."
        },
        {
          id: "D",
          texto: "llevaba encima unos arreos viejos y rotos."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de lenguaje figurado. Un andrajo es algo roto y deshecho, y el texto lo aplica al cuerpo del caballo, que \u201Ccojeaba atrozmente\u201D y ten\xEDa la piel \u201Cvieja y oscura\u201D; pero la carne es \u201Cpalpitante\u201D: todav\xEDa late. La expresi\xF3n junta las dos ideas, un animal destrozado que sigue vivo. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque el cuerpo estaba \u201Clleno de lacras y protuberancias\u201D, pero solo recoge la mitad de la imagen y deja fuera \u201Cpalpitante\u201D. La (B) confunde el estremecimiento \u201Cproducido por el contacto de los rayos del sol\u201D con miedo a los buitres. La (D) es otra acepci\xF3n de \u201Candrajo\u201D, una prenda rota, pero aqu\xED el andrajo es \u201Cde carne\u201D. Por lo tanto, la respuesta correcta es la (C)."
    },
    "lectura-key2-10": {
      id: "lectura-key2-10",
      parte: "lectura",
      numero: 10,
      grupo: "lectura-key2-g1",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, el conductor le dio una palmada al caballo en el anca para que",
      opciones: [
        {
          id: "A",
          texto: "se dirigiera a las charcas de la hondonada."
        },
        {
          id: "B",
          texto: "avanzara por su cuenta, sin quien lo guiara."
        },
        {
          id: "C",
          texto: "buscara un lugar donde descansar a la sombra."
        },
        {
          id: "D",
          texto: "retrocediera por el camino hacia la mina."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de causa y finalidad. El texto dice que el conductor \u201Cimparti\xF3 una fuerte palmada en el anca para obligarlo a continuar adelante, dio media vuelta y se march\xF3\u201D: el caballo debe seguir su camino sin quien lo gu\xEDe. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque la hondonada tiene \u201Calg\xFAn resto de humedad\u201D y charcas, pero el texto no dice que la palmada busque llevarlo all\xED, y las charcas son \u201Cinaccesibles para cualquier animal\u201D. La (D) confunde al caballo con el conductor: quien \u201Cse march\xF3 por donde hab\xEDa venido\u201D es el hombre, y la palmada es para continuar adelante. La (C) es lo esperable para un animal agotado, pero el texto no menciona sombra ni descanso: lo deja en una \u201Cabrasada llanura\u201D. En consecuencia, la mejor opci\xF3n es la (B)."
    },
    "lectura-key2-11": {
      id: "lectura-key2-11",
      parte: "lectura",
      numero: 11,
      grupo: "lectura-key2-g1",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, en la \xE9poca del a\xF1o en que el caballo llega a la hondonada, esta",
      opciones: [
        {
          id: "A",
          texto: "estaba cubierta por una capa de agua."
        },
        {
          id: "B",
          texto: "ten\xEDa arbustos y yerba en abundancia."
        },
        {
          id: "C",
          texto: "reten\xEDa un poco de humedad en el fondo."
        },
        {
          id: "D",
          texto: "atra\xEDa a los animales sedientos de la regi\xF3n."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de datos y detalles. Primero hay que ubicar la \xE9poca: el caballo cruza \u201Cla abrasada llanura\u201D bajo \u201Clos rayos del sol\u201D, es decir, en pleno est\xEDo. Para esa \xE9poca el texto dice que \u201CEn las partes bajas conserv\xE1base alg\xFAn resto de humedad\u201D. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque el texto s\xED afirma que la hondonada \u201Cera cubierta por una capa de agua\u201D, pero solo \u201Cen la \xE9poca de las lluvias\u201D, y el est\xEDo la evapora. La (B) exagera: hay \u201Cuno que otro manojo de yerba reseca\u201D. La (D) es lo que cabr\xEDa esperar, pero las charcas son \u201Cinaccesibles para cualquier animal\u201D. As\xED, la respuesta correcta es la (C)."
    },
    "lectura-key2-12": {
      id: "lectura-key2-12",
      parte: "lectura",
      numero: 12,
      grupo: "lectura-key2-g2",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Clibera\u201D (l\xEDnea 8) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "pone en libertad."
        },
        {
          id: "B",
          texto: "desprende de s\xED."
        },
        {
          id: "C",
          texto: "exime de obligaciones."
        },
        {
          id: "D",
          texto: "aleja de la superficie."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El magma \u201Clibera di\xF3xido de carbono y otros gases que suben a la superficie\u201D: los gases salen de \xE9l: \u201Clibera\u201D equivale a desprende de s\xED. La opci\xF3n (A), pone en libertad, es el distractor m\xE1s fuerte, porque es la acepci\xF3n m\xE1s com\xFAn del verbo, pero se dice de presos, no de gases. La (C), exime de obligaciones, es otra acepci\xF3n de la palabra, pero aqu\xED no hay obligaciones. La (D), aleja de la superficie, se contagia de \u201Csuperficie\u201D, pero el texto lo niega: los gases \u201Csuben\u201D. Por lo tanto, la respuesta correcta es la (B)."
    },
    "lectura-key2-13": {
      id: "lectura-key2-13",
      parte: "lectura",
      numero: 13,
      grupo: "lectura-key2-g2",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Cfrondosos\u201D (l\xEDnea 10) significa",
      opciones: [
        {
          id: "A",
          texto: "cubiertos de follaje."
        },
        {
          id: "B",
          texto: "llenos de vigor."
        },
        {
          id: "C",
          texto: "de colores cambiantes."
        },
        {
          id: "D",
          texto: "con troncos gruesos."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. Los \xE1rboles \u201Cse vuelven m\xE1s verdes y frondosos\u201D, y el cambio visible desde el espacio es \u201Cel cambio en las hojas\u201D; por eso \u201Cfrondosos\u201D significa cubiertos de follaje. La opci\xF3n (B), llenos de vigor, es el distractor m\xE1s fuerte, porque es un casi sin\xF3nimo que describe la salud, no la cantidad de hojas. La (C), de colores cambiantes, se contagia de \u201Cestos cambios\u201D, pero el cambio descrito es de m\xE1s verdor, no de colores que var\xEDen. La (D), con troncos gruesos, no tiene apoyo: el texto habla del follaje. As\xED, la respuesta correcta es la (A)."
    },
    "lectura-key2-14": {
      id: "lectura-key2-14",
      parte: "lectura",
      numero: 14,
      grupo: "lectura-key2-g2",
      tipo: "opcion",
      enunciado: "En la lectura, la expresi\xF3n \u201Cinstrumentos aerotransportados\u201D (l\xEDneas 12-13) se refiere a",
      opciones: [
        {
          id: "A",
          texto: "sensores instalados en sat\xE9lites."
        },
        {
          id: "B",
          texto: "equipos capaces de medir gases."
        },
        {
          id: "C",
          texto: "aparatos llevados en aeronaves."
        },
        {
          id: "D",
          texto: "dispositivos usados bajo el agua."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de expresi\xF3n. Los \u201Cinstrumentos aerotransportados\u201D forman parte de un experimento \u201Cdesde el Aire\u201D, y la palabra une \u201Caero-\u201D, aire, con \u201Ctransportados\u201D: son aparatos llevados en aeronaves. La opci\xF3n (A), sensores instalados en sat\xE9lites, es el distractor m\xE1s fuerte, porque se contagia de los \u201Csat\xE9lites de la NASA\u201D, pero \u201Caerotransportados\u201D remite al aire y no al espacio. La (B), equipos capaces de medir gases, se contagia de \u201Cgases\u201D, aunque el texto no dice que los midan. La (D), dispositivos usados bajo el agua, se contagia de \u201COc\xE9ano\u201D, pero el texto no lo afirma. Por eso, la mejor opci\xF3n es la (C)."
    },
    "lectura-key2-15": {
      id: "lectura-key2-15",
      parte: "lectura",
      numero: 15,
      grupo: "lectura-key2-g2",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Csusceptibles\u201D (l\xEDnea 17) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "cercanas."
        },
        {
          id: "B",
          texto: "expuestas."
        },
        {
          id: "C",
          texto: "habituadas."
        },
        {
          id: "D",
          texto: "quisquillosas."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El diez por ciento de la poblaci\xF3n vive en \u201Czonas susceptibles a riesgos ocasionados por los volcanes\u201D, y enseguida se enumeran esos peligros: son zonas expuestas a ellos. La opci\xF3n (D), quisquillosas, es el distractor m\xE1s fuerte, porque es la acepci\xF3n m\xE1s com\xFAn de \u201Csusceptible\u201D, la de quien se ofende con facilidad, pero una zona no se ofende. La (A), cercanas, se contagia de \u201Ca pocos kil\xF3metros\u201D, pero el texto a\xF1ade que \u201CA mayor distancia\u201D tambi\xE9n hay vulnerabilidad. La (C), habituadas, no tiene apoyo: no se habla de costumbre. En consecuencia, la respuesta correcta es la (B)."
    },
    "lectura-key2-16": {
      id: "lectura-key2-16",
      parte: "lectura",
      numero: 16,
      grupo: "lectura-key2-g2",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, \xBFqu\xE9 peligros enfrentan quienes viven lejos de una erupci\xF3n?",
      opciones: [
        {
          id: "A",
          texto: "La expulsi\xF3n de rocas y la ca\xEDda de polvo"
        },
        {
          id: "B",
          texto: "Los derrumbes de terreno y la ca\xEDda de ceniza"
        },
        {
          id: "C",
          texto: "Las oleadas de gases calientes y los tsunamis"
        },
        {
          id: "D",
          texto: "Los deslizamientos de tierra y los gases t\xF3xicos"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de datos y detalles. El texto separa dos grupos: a quienes viven \u201Ca pocos kil\xF3metros de una erupci\xF3n\u201D los amenazan la expulsi\xF3n de rocas y polvo y las oleadas de gases, y a quienes est\xE1n \u201CA mayor distancia\u201D, los \u201Cdeslizamientos de tierra, lluvia de cenizas y tsunamis\u201D. La opci\xF3n (D) es el distractor m\xE1s fuerte, porque su primer elemento s\xED corresponde a la distancia, pero los gases t\xF3xicos son del grupo cercano. La (C) es igual, porque acierta con los tsunamis, pero las oleadas de gases tambi\xE9n son de la cercan\xEDa. La (A) invierte los grupos: son peligros de quienes viven cerca. La respuesta correcta es la (B), la \xFAnica cuyos dos elementos corresponden a la mayor distancia."
    },
    "lectura-key2-17": {
      id: "lectura-key2-17",
      parte: "lectura",
      numero: 17,
      grupo: "lectura-key2-g2",
      tipo: "opcion",
      enunciado: "De la lectura se puede INFERIR que detectar desde el espacio el cambio en los \xE1rboles",
      opciones: [
        {
          id: "A",
          texto: "dar\xEDa a la gente tiempo para resguardarse."
        },
        {
          id: "B",
          texto: "permitir\xEDa fijar la fecha de una erupci\xF3n."
        },
        {
          id: "C",
          texto: "revelar\xEDa cu\xE1nto magma hay bajo cada volc\xE1n."
        },
        {
          id: "D",
          texto: "proteger\xEDa principalmente a quienes viven junto al volc\xE1n."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de inferencia. El texto dice que el cambio en las hojas \u201Cpuede indicar el momento en que un volc\xE1n cercano se est\xE1 volviendo m\xE1s activo\u201D y que, como \u201CNo hay forma de prevenir las erupciones\u201D, las primeras se\xF1ales son cruciales; si se detectan desde el espacio, la gente tendr\xEDa tiempo para resguardarse. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque el cambio indica mayor actividad, pero es una inferencia plausible que el texto no autoriza: el volc\xE1n solo \u201Cpodr\xEDa entrar en erupci\xF3n\u201D, sin fecha. La (C) tampoco: el magma libera gases, pero no se habla de medirlo. La (D) es lo que se esperar\xEDa de un peligro mayor de cerca, pero \u201CA mayor distancia\u201D tambi\xE9n hay vulnerabilidad. Por eso, la respuesta correcta es la (A)."
    },
    "lectura-key2-18": {
      id: "lectura-key2-18",
      parte: "lectura",
      numero: 18,
      grupo: "lectura-key2-g2",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: "L\xEDneas 1-4 (\u201CLos cient\xEDficos... erupci\xF3n\u201D)"
        },
        {
          id: "B",
          texto: "L\xEDneas 7-10 (\u201CA medida... verdes y frondosos\u201D)"
        },
        {
          id: "C",
          texto: "L\xEDneas 18-21 (\u201CLos pobladores... calientes y t\xF3xicos\u201D)"
        },
        {
          id: "D",
          texto: "L\xEDneas 24-27 (\u201CNo hay forma... seguridad p\xFAblica\u201D)"
        }
      ],
      clave: "D",
      retroalimentacion: "En este ejercicio de an\xE1lisis, interpretaci\xF3n e inferencias se eval\xFAa la identificaci\xF3n de evidencias en el texto para validar las inferencias. La respuesta anterior sostiene que detectar los cambios dar\xEDa a la gente tiempo para resguardarse, y lo prueba un solo pasaje: \u201CNo hay forma de prevenir las erupciones de los volcanes, lo que hace que las primeras se\xF1ales de actividad volc\xE1nica sean cruciales para la seguridad p\xFAblica\u201D. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque sostiene la idea de fijar una fecha con \u201Cindicar el momento\u201D, pero no dice para qu\xE9 sirve detectarlo. La (B) sostiene la idea de medir el magma, pero solo explica la causa del cambio. La (C) sostiene la idea de proteger a los cercanos, pero solo enumera peligros. La mejor opci\xF3n es la (D)."
    },
    "lectura-key2-19": {
      id: "lectura-key2-19",
      parte: "lectura",
      numero: 19,
      grupo: "lectura-key2-g3",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura, el calor extremo amenaza a las c\xE9lulas de los organismos complejos porque",
      opciones: [
        {
          id: "A",
          texto: "puede deteriorar piezas vitales de su interior."
        },
        {
          id: "B",
          texto: "detiene su reproducci\xF3n por divisi\xF3n celular."
        },
        {
          id: "C",
          texto: "apenas lo resisten hongos y algas."
        },
        {
          id: "D",
          texto: "evapora el agua en la que habitan."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de causa y efecto. El texto explica que las altas temperaturas \u201Cpueden causar la destrucci\xF3n de componentes celulares esenciales\u201D, lo cual es un problema para c\xE9lulas con estructuras complejas, como un n\xFAcleo con informaci\xF3n gen\xE9tica delicada; la clave lo reformula como un deterioro de piezas vitales de la c\xE9lula. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque la ameba \u201Cdeja de reproducirse\u201D por encima de los 63 grados, pero ese es el l\xEDmite de un organismo concreto, no la raz\xF3n por la que el calor amenaza a las c\xE9lulas complejas. La (C) toma un dato cierto, el l\xEDmite de 60 grados de \u201Cunas pocas especies\u201D, y lo presenta como causa. La (D) es lo que se esperar\xEDa del calor, que seque el agua, pero el texto no lo menciona. Por lo tanto, la respuesta correcta es la (A)."
    },
    "lectura-key2-20": {
      id: "lectura-key2-20",
      parte: "lectura",
      numero: 20,
      grupo: "lectura-key2-g3",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Cprevio\u201D (l\xEDnea 20) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "provisional."
        },
        {
          id: "B",
          texto: "reciente."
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
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El texto habla del \u201Cl\xEDmite previo para los eucariotas, establecido en 60 grados\u201D: el que reg\xEDa antes del hallazgo de 63 grados, o sea, el anterior. La opci\xF3n (A), provisional, es el distractor m\xE1s fuerte, porque ese l\xEDmite fue superado y parece temporal, pero \u201Cprevio\u201D dice cu\xE1ndo reg\xEDa, no cu\xE1nto duraba. La (B), reciente, se contagia de la novedad del descubrimiento, pero lo reciente es el l\xEDmite de 63 grados. La (D), oficial, se apoya en \u201Cestablecido\u201D, pero indica qui\xE9n reconoce el l\xEDmite, no cu\xE1ndo reg\xEDa. Por eso, la respuesta correcta es la (C), anterior."
    },
    "lectura-key2-21": {
      id: "lectura-key2-21",
      parte: "lectura",
      numero: 21,
      grupo: "lectura-key2-g3",
      tipo: "opcion",
      enunciado: "En la lectura, la palabra \u201Cestableciendo\u201D (l\xEDnea 13) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "fundando."
        },
        {
          id: "B",
          texto: "marcando."
        },
        {
          id: "C",
          texto: "ordenando."
        },
        {
          id: "D",
          texto: "observando."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. La ameba se reproduce a 63 grados, \u201Cestableciendo as\xED un r\xE9cord\u201D: un r\xE9cord es una marca que se fija, as\xED que \u201Cestableciendo\u201D equivale a marcando. La opci\xF3n (A), fundando, es el distractor m\xE1s fuerte, porque es la acepci\xF3n m\xE1s frecuente de establecer (fundar una empresa), pero un r\xE9cord no se funda. La (C), ordenando, es otra acepci\xF3n real del verbo, pero en la oraci\xF3n nadie manda nada. La (D), observando, se contagia de \u201Cobserv\xF3 una ameba\u201D (l\xEDnea 10), pero la oraci\xF3n habla de fijar una marca, no de mirar. En consecuencia, la mejor opci\xF3n es la (B)."
    },
    "lectura-key2-22": {
      id: "lectura-key2-22",
      parte: "lectura",
      numero: 22,
      grupo: "lectura-key2-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l es el prop\xF3sito principal de la lectura?",
      opciones: [
        {
          id: "A",
          texto: "Explicar por qu\xE9 el calor da\xF1a las c\xE9lulas complejas."
        },
        {
          id: "B",
          texto: "Presentar un ser vivo complejo que soporta temperaturas inusuales."
        },
        {
          id: "C",
          texto: "Contrastar la ameba de fuego con otros organismos resistentes."
        },
        {
          id: "D",
          texto: "Mostrar para qu\xE9 sirve estudiar a los organismos extrem\xF3filos."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente del prop\xF3sito del texto. La lectura presenta el hallazgo de una ameba que se reproduce a 63 grados, una temperatura que antes se consideraba imposible para la vida compleja, y luego explica por qu\xE9 interesa estudiar organismos as\xED. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque el primer p\xE1rrafo explica que el calor puede causar \u201Cla destrucci\xF3n de componentes celulares esenciales\u201D, pero es el planteamiento del problema, no lo que hace el texto de principio a fin. La (D) toma el \xFAltimo p\xE1rrafo, que explica para qu\xE9 se estudian los extrem\xF3filos, pero eso es el cierre y no el centro de la lectura. La (C) reduce el texto a un contraste: los hongos y las algas rojas aparecen solo como el l\xEDmite anterior. As\xED, la respuesta correcta es la (B)."
    },
    "lectura-key2-23": {
      id: "lectura-key2-23",
      parte: "lectura",
      numero: 23,
      grupo: "lectura-key2-g3",
      tipo: "opcion",
      enunciado: "Seg\xFAn la gr\xE1fica, \xBFa partir de qu\xE9 temperatura se considera term\xF3filo a un organismo?",
      opciones: [
        {
          id: "A",
          texto: "45 \xB0C"
        },
        {
          id: "B",
          texto: "60 \xB0C"
        },
        {
          id: "C",
          texto: "63 \xB0C"
        },
        {
          id: "D",
          texto: "64 \xB0C"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de an\xE1lisis de informaci\xF3n cuantitativa o de gr\xE1ficos, espec\xEDficamente de lectura de la gr\xE1fica. La barra del umbral para considerar term\xF3filo a un organismo llega a 45 \xB0C, un dato que el texto no menciona y que solo se obtiene de la gr\xE1fica. La opci\xF3n (B), 60 \xB0C, es el distractor m\xE1s fuerte, porque es el r\xE9cord de hongos y algas rojas, el l\xEDmite previo para los eucariotas que el texto s\xED destaca, pero esa barra es de otra categor\xEDa. La (C), 63 \xB0C, es el l\xEDmite hasta el que la ameba se reproduce, y la (D), 64 \xB0C, el l\xEDmite hasta el que se mantiene activa: son barras de la ameba, no el umbral term\xF3filo. As\xED, la mejor opci\xF3n es la (A), 45 \xB0C."
    },
    "lectura-key2-24": {
      id: "lectura-key2-24",
      parte: "lectura",
      numero: 24,
      grupo: "lectura-key2-g3",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura y la gr\xE1fica, \xBFhasta cu\xE1ntos grados por encima del l\xEDmite previo para los eucariotas puede vivir la ameba de fuego?",
      opciones: [
        {
          id: "A",
          texto: "1 \xB0C"
        },
        {
          id: "B",
          texto: "3 \xB0C"
        },
        {
          id: "C",
          texto: "4 \xB0C"
        },
        {
          id: "D",
          texto: "19 \xB0C"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de an\xE1lisis de informaci\xF3n cuantitativa o de gr\xE1ficos, espec\xEDficamente de operaci\xF3n con los datos. El l\xEDmite previo para los eucariotas estaba \u201Cestablecido en 60 grados Celsius\u201D. La ameba deja de reproducirse por encima de 63 grados, \u201Cpero permanece activa y se desplaza en busca de alimento a temperaturas de hasta 64 grados\u201D: vive hasta 64. La diferencia es 64 \u2212 60 = 4. La opci\xF3n (B), 3 \xB0C, es el distractor m\xE1s fuerte, porque el r\xE9cord que destaca el texto es el de reproducci\xF3n, a 63 grados, pero vivir incluye seguir activa. La (D), 19 \xB0C, resta el umbral para considerar term\xF3filo a un organismo, 45 \xB0C. La (A), 1 \xB0C, es la distancia entre las dos barras de la ameba. Por lo tanto, la respuesta correcta es la (C)."
    },
    "lectura-key2-25": {
      id: "lectura-key2-25",
      parte: "lectura",
      numero: 25,
      grupo: "lectura-key2-g3",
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
          texto: "descriptivo."
        },
        {
          id: "D",
          texto: "argumentativo."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de tipos de discurso. La lectura informa de forma objetiva sobre un hallazgo cient\xEDfico: da datos precisos de temperatura y explica para qu\xE9 se estudian los extrem\xF3filos. La opci\xF3n (C), descriptivo, es el distractor m\xE1s fuerte, porque el texto detalla d\xF3nde vive la ameba y hasta qu\xE9 temperatura se reproduce y se mantiene activa, pero son datos que se exponen, no el modo en que se organiza el texto. La (A), narrativo, se apoya en que un equipo \u201Cobserv\xF3 una ameba\u201D y en que los resultados \u201Cfueron publicados el martes\u201D, pero esos hechos enmarcan la informaci\xF3n y no hay una secuencia de acciones que se relate. La (D), argumentativo, no corresponde, ya que el autor no sostiene una tesis ni busca convencer: el hallazgo desaf\xEDa condiciones que \u201Cantes se consideraban imposibles\u201D, pero el texto lo informa sin tomar partido. Por eso, la respuesta correcta es la (B), expositivo."
    },
    "lectura-key2-26": {
      id: "lectura-key2-26",
      parte: "lectura",
      numero: 26,
      grupo: "lectura-key2-g4",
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
      retroalimentacion: "Este ejercicio es de an\xE1lisis literario, espec\xEDficamente de figuras ret\xF3ricas. La met\xE1fora identifica un elemento con otro sin usar un nexo; el s\xEDmil los compara mediante un nexo como \u201Ccomo\u201D; la hip\xE9rbole exagera de forma intencional; la paradoja une ideas que parecen contradictorias. En el verso, el hablante no dice que fue como un arquitecto, sino que lo fue: identifica su manera de vivir con el oficio de quien proyecta y construye, y as\xED expresa que su destino fue obra de sus propias decisiones. La opci\xF3n (A), s\xEDmil, es el distractor m\xE1s fuerte, porque s\xED hay una semejanza entre el hablante y el arquitecto, pero es impl\xEDcita: en \u201Cyo fui el arquitecto\u201D no aparece ning\xFAn nexo comparativo. La (B), hip\xE9rbole, no corresponde, ya que la afirmaci\xF3n no exagera, sino que resume el balance de su vida. La (D), paradoja, tampoco, porque en el verso no hay ninguna contradicci\xF3n aparente. Por lo tanto, la respuesta correcta es la (C)."
    },
    "lectura-key2-27": {
      id: "lectura-key2-27",
      parte: "lectura",
      numero: 27,
      grupo: "lectura-key2-g4",
      tipo: "opcion",
      enunciado: "En el texto, la palabra \u201Ctrabajos\u201D (verso 3) se refiere a",
      opciones: [
        {
          id: "A",
          texto: "sufrimientos."
        },
        {
          id: "B",
          texto: "empleos."
        },
        {
          id: "C",
          texto: "obras."
        },
        {
          id: "D",
          texto: "cosechas."
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El hablante agradece a la Vida porque nunca le dio \u201Cesperanza fallida\u201D, \u201Ctrabajos injustos\u201D ni \u201Cpena inmerecida\u201D: la serie nombra males que no padeci\xF3, as\xED que \u201Ctrabajos\u201D equivale a sufrimientos. La opci\xF3n (B), empleos, es el distractor m\xE1s fuerte, porque es el sentido m\xE1s frecuente y el poema usa im\xE1genes de oficio (\u201Carquitecto\u201D), pero aqu\xED no hay ocupaciones, sino desgracias. La (C), obras, es otra acepci\xF3n, pero no es un mal que la Vida pudiera dar. La (D), cosechas, sale del verso 8 (\u201Ccosech\xE9\u201D) y tampoco es una desgracia. As\xED, la respuesta correcta es la (A)."
    },
    "lectura-key2-28": {
      id: "lectura-key2-28",
      parte: "lectura",
      numero: 28,
      grupo: "lectura-key2-g4",
      tipo: "opcion",
      enunciado: "Seg\xFAn el texto, la expresi\xF3n \u201Cel sol acarici\xF3 mi faz\u201D (verso 14) se conoce como",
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
          texto: "personificaci\xF3n."
        },
        {
          id: "D",
          texto: "hip\xE9rbole."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de an\xE1lisis literario, espec\xEDficamente de figuras ret\xF3ricas. La personificaci\xF3n atribuye rasgos o acciones humanas a seres que no los tienen; la met\xE1fora identifica un elemento con otro sin nexo; el s\xEDmil compara con un nexo como \u201Ccomo\u201D; la hip\xE9rbole exagera de forma intencional. En el verso, el sol, un astro, \u201Cacarici\xF3\u201D el rostro del hablante: realiza una acci\xF3n propia de una persona, y as\xED el calor suave se presenta como un gesto de cari\xF1o. La opci\xF3n (A), met\xE1fora, es el distractor m\xE1s fuerte, porque la caricia es una imagen figurada del calor, pero no identifica el sol con otra cosa: le atribuye una acci\xF3n humana. La (B), s\xEDmil, no corresponde, ya que en \u201Cel sol acarici\xF3 mi faz\u201D no aparece ning\xFAn nexo comparativo. La (D), hip\xE9rbole, tampoco, porque la imagen no exagera la fuerza del sol, sino que sugiere una luz suave. En consecuencia, la mejor opci\xF3n es la (C), personificaci\xF3n."
    },
    "lectura-key2-29": {
      id: "lectura-key2-29",
      parte: "lectura",
      numero: 29,
      grupo: "lectura-key2-g4",
      tipo: "opcion",
      enunciado: "En el texto, la palabra \u201Clozan\xEDas\u201D (verso 9) se refiere a",
      opciones: [
        {
          id: "A",
          texto: "la cosecha."
        },
        {
          id: "B",
          texto: "la juventud."
        },
        {
          id: "C",
          texto: "la altivez."
        },
        {
          id: "D",
          texto: "el follaje."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El hablante dice que \u201Ca mis lozan\xEDas va a seguir el invierno\u201D y que \u201Cmayo\u201D no ser\xEDa eterno: las lozan\xEDas son la etapa de vigor, la juventud. La opci\xF3n (A), la cosecha, es el distractor m\xE1s fuerte, porque el verso 8 habla de lo que \u201Ccosech\xE9\u201D y tras la cosecha llega el invierno, pero eso es lo recibido, no una etapa. La (C), la altivez, es otra acepci\xF3n de la palabra, pero no hay orgullo en esos versos. La (D), el follaje, sale de los \u201Crosales\u201D, no de su vida. Por eso, la respuesta correcta es la (B)."
    },
    "lectura-key2-30": {
      id: "lectura-key2-30",
      parte: "lectura",
      numero: 30,
      grupo: "lectura-key2-g4",
      tipo: "opcion",
      enunciado: "El tema principal del texto es",
      opciones: [
        {
          id: "A",
          texto: "la llegada inevitable de la vejez."
        },
        {
          id: "B",
          texto: "el orgullo por los logros obtenidos."
        },
        {
          id: "C",
          texto: "la aceptaci\xF3n serena de lo vivido."
        },
        {
          id: "D",
          texto: "la dicha de haber amado y sido amado."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de tema. El poema es un balance: el hablante reconoce que recibi\xF3 lo que sembr\xF3 (\u201Csi extraje la miel o la hiel de las cosas\u201D, fue porque las puso en ellas), acepta la vejez y las penas, y cierra sin reproches: \u201C\xA1Vida, nada me debes! \xA1Vida, estamos en paz!\u201D. La opci\xF3n (D) es el distractor m\xE1s fuerte, porque el \xFAltimo verso empieza con \u201CAm\xE9, fui amado\u201D, pero ese es un dato del cierre y no lo que une el poema, que tambi\xE9n recuerda \u201Clas noches de mis penas\u201D. La (B) se apoya en \u201Cyo fui el arquitecto de mi propio destino\u201D, pero el hablante no presume: admite tambi\xE9n la hiel. La (A) toma \u201Ca mis lozan\xEDas va a seguir el invierno\u201D, que es solo una parte del balance. Por lo tanto, la respuesta correcta es la (C)."
    },
    "lectura-key2-31": {
      id: "lectura-key2-31",
      parte: "lectura",
      numero: 31,
      grupo: "lectura-key2-g4",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: "Versos 4-5 (\u201Cporque veo... propio destino\u201D)"
        },
        {
          id: "B",
          texto: "Versos 6-8 (\u201Cque si extraje... siempre rosas\u201D)"
        },
        {
          id: "C",
          texto: "Versos 9-10 (\u201CCierto... mayo fuese eterno\u201D)"
        },
        {
          id: "D",
          texto: "Versos 14-15 (\u201CAm\xE9... estamos en paz\u201D)"
        }
      ],
      clave: "D",
      retroalimentacion: "En este ejercicio de an\xE1lisis, interpretaci\xF3n e inferencias se eval\xFAa la identificaci\xF3n de evidencias en el texto para validar las inferencias. La respuesta anterior sostiene que el tema es la aceptaci\xF3n serena de lo vivido, y lo prueba el cierre: \u201C\xA1Vida, nada me debes! \xA1Vida, estamos en paz!\u201D, donde el hablante termina su balance sin deudas. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque \u201Cyo fui el arquitecto de mi propio destino\u201D sostiene la opci\xF3n (B) del ejercicio anterior, el orgullo por los logros, pero solo muestra que se hace cargo de su vida. La (B), \u201Ccuando plant\xE9 rosales cosech\xE9 siempre rosas\u201D, refuerza esa misma opci\xF3n. La (C), \u201Ca mis lozan\xEDas va a seguir el invierno\u201D, sostiene la opci\xF3n (A) del ejercicio anterior, pero solo anuncia la vejez. La mejor opci\xF3n es la (D)."
    },
    "lectura-key2-32": {
      id: "lectura-key2-32",
      parte: "lectura",
      numero: 32,
      grupo: "lectura-key2-g4",
      tipo: "opcion",
      enunciado: "\xBFDe qu\xE9 est\xE1 compuesto el texto?",
      opciones: [
        {
          id: "A",
          texto: "Cuatro estrofas; la primera, de ocho versos"
        },
        {
          id: "B",
          texto: "Tres estrofas; la primera, de ocho versos"
        },
        {
          id: "C",
          texto: "Cuatro estrofas; la primera, de cuatro versos"
        },
        {
          id: "D",
          texto: "Cinco estrofas; la primera, de ocho versos"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de an\xE1lisis literario, espec\xEDficamente de la composici\xF3n del poema. Una estrofa es un grupo de versos separado de los dem\xE1s por un espacio en blanco, y un verso es cada una de las l\xEDneas del poema. El texto tiene cuatro estrofas: la primera va de \u201CMuy cerca de mi ocaso\u201D a \u201Ccosech\xE9 siempre rosas\u201D y tiene ocho versos; las otras tres tienen dos, tres y dos versos. La opci\xF3n (D) es el distractor m\xE1s fuerte, porque acierta con la primera estrofa de ocho versos, pero cuenta una estrofa de m\xE1s. La (C) acierta con el n\xFAmero de estrofas, pero toma como estrofa los cuatro primeros versos, aunque despu\xE9s de \u201Cmi rudo camino\u201D no hay un espacio en blanco. La (B), tres estrofas, deja fuera una de las estrofas breves del poema. Por lo tanto, la respuesta correcta es la (A)."
    },
    "lectura-key2-33": {
      id: "lectura-key2-33",
      parte: "lectura",
      numero: 33,
      grupo: "lectura-key2-g5",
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
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El autor dice que \u201CCursos dilatados, claro es que no se podr\xEDan hacer\u201D y los contrapone a unas pocas \u201Cideas g\xE9rmenes\u201D: lo que no cabe son cursos largos y completos, es decir, extensos. La opci\xF3n (A), aplazados, es el distractor m\xE1s fuerte, porque \u201Cdilatar\u201D tambi\xE9n significa retrasar, pero es otra acepci\xF3n de la palabra: el autor no habla de posponer cursos, sino de su amplitud. La (C), costosos, y la (D), dif\xEDciles, se contagian de \u201Cno se podr\xEDan hacer\u201D, aunque el texto no menciona costo ni dificultad. Por lo tanto, la respuesta correcta es la (B)."
    },
    "lectura-key2-34": {
      id: "lectura-key2-34",
      parte: "lectura",
      numero: 34,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "En la lectura A, la palabra \u201Ccontarlas\u201D (l\xEDnea 12) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "relatarlas."
        },
        {
          id: "B",
          texto: "numerarlas."
        },
        {
          id: "C",
          texto: "incluirlas."
        },
        {
          id: "D",
          texto: "reprimirlas."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El autor afirma que quien quiera mejorar al hombre \u201Cno ha de prescindir de sus malas pasiones, sino contarlas como factor important\xEDsimo\u201D: opone prescindir a contarlas, as\xED que el verbo equivale a incluirlas. La opci\xF3n (A), relatarlas, es el distractor m\xE1s fuerte, porque narrar es la acepci\xF3n m\xE1s frecuente de \u201Ccontar\u201D, pero aqu\xED nadie narra nada. La (B), numerarlas, es otra acepci\xF3n real, la de enumerar, que no cabe con \u201Cfactor important\xEDsimo\u201D. La (D), reprimirlas, se contagia de \u201Cmalas pasiones\u201D, pero el texto pide \u201Cno obrar contra ellas\u201D. As\xED, la respuesta correcta es la (C)."
    },
    "lectura-key2-35": {
      id: "lectura-key2-35",
      parte: "lectura",
      numero: 35,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "De la lectura A se INFIERE que la ense\xF1anza que necesita el campo debe",
      opciones: [
        {
          id: "A",
          texto: "estar a cargo de conversadores que respondan las dudas de los campesinos."
        },
        {
          id: "B",
          texto: "apoyarse en el conocimiento directo de las cosas y no en los libros."
        },
        {
          id: "C",
          texto: "corregir los errores de cultivo con el remedio a la vista."
        },
        {
          id: "D",
          texto: "comenzar por unas pocas ideas que despierten el apetito de saber."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de relaci\xF3n entre lo general y lo espec\xEDfico. El autor propone varias medidas: ideas g\xE9rmenes, conversadores, maestros pr\xE1cticos por \u201Cvalles, montes y rincones\u201D y ense\xF1anza cient\xEDfica en lugar de literaria. Todas comparten una idea, que el texto formula as\xED: \u201Curge sustituir al conocimiento indirecto y est\xE9ril de los libros, el conocimiento directo y fecundo de la naturaleza\u201D. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque los conversadores son la medida que m\xE1s se desarrolla, pero son un ejemplo de esa idea, no la idea misma. La (C), corregir \u201Cerrores de cultivo\u201D, es una tarea de esos conversadores, y la (D), las \u201Cideas g\xE9rmenes\u201D, es solo el modo de empezar. Por lo tanto, la respuesta correcta es la (B)."
    },
    "lectura-key2-36": {
      id: "lectura-key2-36",
      parte: "lectura",
      numero: 36,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: "L\xEDneas 1-4 (\u201CCursos dilatados... el \xEDmpetu\u201D)"
        },
        {
          id: "B",
          texto: "L\xEDneas 14-17 (\u201CNo enviar\xEDamos... les presentasen\u201D)"
        },
        {
          id: "C",
          texto: "L\xEDneas 18-21 (\u201Cy observando... de la demostraci\xF3n\u201D)"
        },
        {
          id: "D",
          texto: "L\xEDneas 27-29 (\u201CY en campos... de la naturaleza\u201D)"
        }
      ],
      clave: "D",
      retroalimentacion: "En este ejercicio de an\xE1lisis, interpretaci\xF3n e inferencias se eval\xFAa la identificaci\xF3n de evidencias en el texto para validar las inferencias. La respuesta anterior sostiene que la ense\xF1anza debe apoyarse en el conocimiento directo, y la prueba est\xE1 en las l\xEDneas 27-29: \u201Curge sustituir al conocimiento indirecto y est\xE9ril de los libros, el conocimiento directo y fecundo de la naturaleza\u201D. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque prueba la opci\xF3n (A) del ejercicio anterior, los conversadores que responden \u201Ca las dudas\u201D, pero esa es una medida concreta. La (C), sobre los \u201Cerrores de cultivo\u201D, prueba la opci\xF3n (C), y la (A), sobre las \u201Cideas g\xE9rmenes\u201D, prueba la opci\xF3n (D): los dos son ejemplos. Por eso, la mejor opci\xF3n es la (D)."
    },
    "lectura-key2-37": {
      id: "lectura-key2-37",
      parte: "lectura",
      numero: 37,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las siguientes opciones resume MEJOR la lectura A?",
      opciones: [
        {
          id: "A",
          texto: "La ense\xF1anza literaria es menos valiosa que la cient\xEDfica."
        },
        {
          id: "B",
          texto: "Las escuelas normales deben preparar maestros pr\xE1cticos para los campos."
        },
        {
          id: "C",
          texto: "Maestros itinerantes podr\xEDan llevar a los campesinos una instrucci\xF3n pr\xE1ctica."
        },
        {
          id: "D",
          texto: "Los campesinos cometen errores de cultivo por falta de instrucci\xF3n."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de resumen. El autor propone enviar a los campos, en lugar de \u201Cpedagogos\u201D, a \u201Cgente instruida\u201D que ense\xF1e \u201Ccosas pr\xE1cticas y provechosas\u201D: una ense\xF1anza itinerante y \xFAtil para el campesino. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque las escuelas normales s\xED aparecen, pero solo como el sitio donde se formar\xEDan los maestros que luego se regar\xEDan \u201Cpor valles, montes y rincones\u201D: es un detalle de organizaci\xF3n. La (A) toma la cr\xEDtica a \u201Cla ense\xF1anza elemental literaria\u201D, parte del argumento y no su propuesta. La (D) parte de los \u201Cerrores de cultivo\u201D, que son una ocasi\xF3n de ense\xF1ar, no el tema de la lectura. Entonces, la respuesta correcta es la (C)."
    },
    "lectura-key2-38": {
      id: "lectura-key2-38",
      parte: "lectura",
      numero: 38,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las siguientes opciones NO aparece en la lectura B?",
      opciones: [
        {
          id: "A",
          texto: "Un elogio de la educaci\xF3n como v\xEDa hacia la contemplaci\xF3n"
        },
        {
          id: "B",
          texto: "El riesgo de reducir la cultura a un inter\xE9s \xFAnico"
        },
        {
          id: "C",
          texto: "Una libertad interior posible aun bajo el peso del trabajo"
        },
        {
          id: "D",
          texto: "La lejan\xEDa de los ideales para muchas personas cultas"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de detalles de la lectura B. La lectura presenta a la educaci\xF3n como causa del problema: \u201Cla influencia de la educaci\xF3n o la costumbre reduce al automatismo de una actividad, en definitiva, material\u201D. Nada la propone como camino hacia la contemplaci\xF3n. La opci\xF3n (C) es el distractor m\xE1s fuerte, porque el trabajo se nombra poco, pero s\xED aparece: \u201CAun dentro de la esclavitud material hay la posibilidad de salvar la libertad interior\u201D. La (B) aparece en \u201Cla tiran\xEDa de un objetivo \xFAnico e interesado\u201D, y la (D), en \u201Cuna remota y quiz\xE1 no sospechada regi\xF3n, para una inmensa parte de los otros\u201D. Como las tres figuran en el texto, la respuesta correcta es la (A)."
    },
    "lectura-key2-39": {
      id: "lectura-key2-39",
      parte: "lectura",
      numero: 39,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura B, la meditaci\xF3n desinteresada permanece ignorada para muchas personas debido a",
      opciones: [
        {
          id: "A",
          texto: "la falta de tiempo libre que deja el trabajo."
        },
        {
          id: "B",
          texto: "la escasa instrucci\xF3n que han tenido."
        },
        {
          id: "C",
          texto: "la formaci\xF3n recibida o los h\xE1bitos adquiridos."
        },
        {
          id: "D",
          texto: "las pasiones que dominan su voluntad."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de ideas expl\xEDcitas e impl\xEDcitas, espec\xEDficamente de causa y efecto. El autor dice que la meditaci\xF3n desinteresada permanece ignorada para millones de almas \u201Ca quienes la influencia de la educaci\xF3n o la costumbre reduce al automatismo\u201D: la causa es la formaci\xF3n que reciben y los h\xE1bitos que adquieren. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque es lo esperable y el texto menciona \u201Cla absorci\xF3n del trabajo\u201D, pero lo hace para advertir que no debe usarse como justificaci\xF3n, y nada dice de tiempo libre. La (B) tambi\xE9n es lo esperable, pero el texto la niega al hablar de \u201Calmas civilizadas y cultas\u201D. La (D) no tiene apoyo: las pasiones aparecen solo en la exhortaci\xF3n a no entregarles m\xE1s que \u201Cuna parte de vosotros\u201D. Por eso, la respuesta correcta es la (C)."
    },
    "lectura-key2-40": {
      id: "lectura-key2-40",
      parte: "lectura",
      numero: 40,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "Seg\xFAn la lectura B, se puede INFERIR que el autor considera que el trabajo",
      opciones: [
        {
          id: "A",
          texto: "ha de abandonarse en favor de la contemplaci\xF3n."
        },
        {
          id: "B",
          texto: "es la mayor amenaza para la libertad interior."
        },
        {
          id: "C",
          texto: "debe ocupar en parte el esp\xEDritu, sin absorberlo."
        },
        {
          id: "D",
          texto: "tiene valor cuando produce bienes materiales."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de inferencia. El autor pide: \u201CNo entregu\xE9is nunca a la utilidad o a la pasi\xF3n sino una parte de vosotros\u201D, y advierte que no debe justificarse \u201Cpor la absorci\xF3n del trabajo\u201D la esclavitud del esp\xEDritu; de ah\xED se infiere que acepta el trabajo, pero no que absorba el esp\xEDritu. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque el autor valora la contemplaci\xF3n, aunque su \u201Ctregua\u201D es pasajera y no pide dejar el trabajo. La (B) va m\xE1s all\xE1: el texto liga el trabajo con la esclavitud material, pero afirma que dentro de ella \u201Chay la posibilidad de salvar la libertad interior\u201D. La (D) es la actitud que el autor critica: \u201Cla tiran\xEDa de un objetivo \xFAnico e interesado\u201D. Por lo tanto, la respuesta correcta es la (C)."
    },
    "lectura-key2-41": {
      id: "lectura-key2-41",
      parte: "lectura",
      numero: 41,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: "L\xEDneas 39-41 (\u201CCuando el... presente\u201D)"
        },
        {
          id: "B",
          texto: "L\xEDneas 49-53 (\u201CTodo g\xE9nero... las cosas\u201D)"
        },
        {
          id: "C",
          texto: "L\xEDneas 58-60 (\u201CY bien:... morales\u201D)"
        },
        {
          id: "D",
          texto: "L\xEDneas 63-64 (\u201CNo entregu\xE9is... de vosotros\u201D)"
        }
      ],
      clave: "D",
      retroalimentacion: "En este ejercicio de an\xE1lisis, interpretaci\xF3n e inferencias se eval\xFAa la identificaci\xF3n de evidencias en el texto para validar las inferencias. La respuesta anterior sostiene que el trabajo debe ocupar solo una parte del esp\xEDritu, y la prueba est\xE1 en las l\xEDneas 63-64: \u201CNo entregu\xE9is nunca a la utilidad o a la pasi\xF3n sino una parte de vosotros\u201D. La opci\xF3n (B) es el distractor m\xE1s fuerte, porque prueba la opci\xF3n (A) del ejercicio anterior: el autor valora la \u201Cmeditaci\xF3n desinteresada\u201D, pero esa tregua es pasajera y no pide dejar el trabajo. La (C), \u201Cla m\xE1s triste y oprobiosa de todas las condenaciones morales\u201D, prueba la opci\xF3n (B), y la (A), \u201Cel sentido de la utilidad material\u201D, prueba la (D), que es la actitud que el autor critica. Por eso, la mejor opci\xF3n es la (D)."
    },
    "lectura-key2-42": {
      id: "lectura-key2-42",
      parte: "lectura",
      numero: 42,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "En la lectura B, la palabra \u201Ctregua\u201D (l\xEDnea 50) se puede sustituir por",
      opciones: [
        {
          id: "A",
          texto: "renuncia."
        },
        {
          id: "B",
          texto: "rendici\xF3n."
        },
        {
          id: "C",
          texto: "pausa."
        },
        {
          id: "D",
          texto: "ensue\xF1o."
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de vocabulario en contexto, espec\xEDficamente de sinonimia en contexto. El autor habla de una \u201Ctregua \xEDntima\u201D en la que los afanes diarios ceden \u201Ctransitoriamente su imperio\u201D: un descanso breve, una pausa. La opci\xF3n (B), rendici\xF3n, es el distractor m\xE1s fuerte, porque el texto habla de \u201Cla milicia de la vida\u201D y sugiere un combate, pero en una tregua nadie se rinde. La (A), renuncia, falla por \u201Ctransitoriamente\u201D. La (D), ensue\xF1o, se contagia de \u201Ccontemplaci\xF3n ideal\u201D, pero el texto describe \u201Cuna mirada noble y serena\u201D. Por lo tanto, la respuesta correcta es la (C)."
    },
    "lectura-key2-43": {
      id: "lectura-key2-43",
      parte: "lectura",
      numero: 43,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "A diferencia de la lectura B, la lectura A",
      opciones: [
        {
          id: "A",
          texto: "valora la contemplaci\xF3n desinteresada de las ideas."
        },
        {
          id: "B",
          texto: "denuncia los efectos de una educaci\xF3n deficiente."
        },
        {
          id: "C",
          texto: "ve en la ciencia una amenaza para el esp\xEDritu."
        },
        {
          id: "D",
          texto: "apela, principalmente, al provecho propio para educar."
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de comparaci\xF3n y contraste. La lectura A apela al inter\xE9s del campesino: la ciencia \u201Ccomienza por halagar y servir su inter\xE9s\u201D, y se obra \u201Ccon ellas\u201D, con las pasiones. La lectura B pide, en cambio, no entregar a la utilidad o a la pasi\xF3n \u201Csino una parte de vosotros\u201D. La opci\xF3n (A) es el distractor m\xE1s fuerte, porque es cierta de la lectura B, que valora la \u201Cmeditaci\xF3n desinteresada\u201D, pero la A no habla de contemplaci\xF3n. La (B) vale para las dos lecturas, pues A critica la \u201Cense\xF1anza elemental literaria\u201D y B, la \u201Cinfluencia de la educaci\xF3n\u201D; por eso no marca una diferencia. La (C) no aparece en ninguna: A reclama la \u201Cense\xF1anza elemental cient\xEDfica\u201D. As\xED, la respuesta correcta es la (D)."
    },
    "lectura-key2-44": {
      id: "lectura-key2-44",
      parte: "lectura",
      numero: 44,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "\xBFQu\xE9 opci\xF3n evidencia MEJOR la respuesta del ejercicio anterior?",
      opciones: [
        {
          id: "A",
          texto: "L\xEDneas 7-10 (\u201Cporque como... su inter\xE9s\u201D)"
        },
        {
          id: "B",
          texto: "L\xEDneas 35-37 (\u201CSe pierde... vac\xEDos\u201D)"
        },
        {
          id: "C",
          texto: "L\xEDneas 49-53 (\u201CTodo g\xE9nero... las cosas\u201D)"
        },
        {
          id: "D",
          texto: "L\xEDneas 60-62 (\u201CYo os ruego... e interesado\u201D)"
        }
      ],
      clave: "A",
      retroalimentacion: "En este ejercicio de an\xE1lisis, interpretaci\xF3n e inferencias se eval\xFAa la identificaci\xF3n de evidencias en el texto para validar las inferencias. La respuesta anterior sostiene que la lectura A apela al provecho propio para educar, y lo prueban las l\xEDneas 7-10: el maestro ense\xF1ar\xEDa \u201Ccosas pr\xE1cticas y provechosas\u201D, con una ciencia que \u201Ccomienza por halagar y servir su inter\xE9s\u201D. La opci\xF3n (C) es el distractor m\xE1s fuerte, porque prueba la opci\xF3n (A) del ejercicio anterior, la \u201Cmeditaci\xF3n desinteresada\u201D, pero ese tramo es de la lectura B. La (D) tambi\xE9n es de B y habla de \u201Cla tiran\xEDa de un objetivo \xFAnico e interesado\u201D, no de la ciencia. La (B) prueba una cr\xEDtica a la educaci\xF3n que comparten las dos lecturas. Por eso, la mejor opci\xF3n es la (A)."
    },
    "lectura-key2-45": {
      id: "lectura-key2-45",
      parte: "lectura",
      numero: 45,
      grupo: "lectura-key2-g5",
      tipo: "opcion",
      enunciado: "En las lecturas A y B, se recoge la opini\xF3n de",
      opciones: [
        {
          id: "A",
          texto: "dos autores que valoran la ense\xF1anza de lo \xFAtil."
        },
        {
          id: "B",
          texto: "dos autores que objetan una manera de formar personas."
        },
        {
          id: "C",
          texto: "dos autores que advierten contra la utilidad material."
        },
        {
          id: "D",
          texto: "dos autores que desconf\xEDan de la ense\xF1anza cient\xEDfica."
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de an\xE1lisis, interpretaci\xF3n e inferencias, espec\xEDficamente de comparaci\xF3n y contraste. Cada autor cuestiona una manera de formar: el de la lectura A, el \u201Cconocimiento indirecto y est\xE9ril de los libros\u201D y la ense\xF1anza literaria, y el de la B, la educaci\xF3n o la costumbre que reducen al automatismo. La opci\xF3n (C) es el distractor m\xE1s fuerte, porque la B s\xED advierte contra \u201Cla tiran\xEDa de un objetivo \xFAnico e interesado\u201D, pero es cierto solo de ella: la lectura A parte de lo \xFAtil. La (A) es cierta solo de la lectura A, que ofrece \u201Ccosas pr\xE1cticas y provechosas\u201D; la B limita la utilidad a \u201Cuna parte de vosotros\u201D. La (D) contradice a A, que defiende \u201Cla ense\xF1anza elemental cient\xEDfica\u201D. Por tanto, la respuesta correcta es la (B)."
    },
    "redaccion-key2-1": {
      id: "redaccion-key2-1",
      parte: "redaccion",
      numero: 1,
      grupo: "redaccion-key2-g1",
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
    "redaccion-key2-2": {
      id: "redaccion-key2-2",
      parte: "redaccion",
      numero: 2,
      grupo: "redaccion-key2-g1",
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
    "redaccion-key2-3": {
      id: "redaccion-key2-3",
      parte: "redaccion",
      numero: 3,
      grupo: "redaccion-key2-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 1 al 6 del Segmento I sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "... ancha faja de luz... (1)"
        },
        {
          id: "B",
          texto: "... como un tropel de pilluelos perseguidos,... (3)"
        },
        {
          id: "C",
          texto: "... las copas de los \xE1rboles empezaban \xE1 estremecerse... (4)"
        },
        {
          id: "D",
          texto: "... los ladridos de los mastines vigilantes. (6)"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de adici\xF3n. La respuesta correcta es la opci\xF3n (B) porque *como un tropel de pilluelos perseguidos* es un s\xEDmil vivo: compara las bandadas de gorriones con ni\xF1os traviesos que huyen en desorden, y as\xED enriquece la escena. La opci\xF3n (A) es la m\xE1s tentadora porque *ancha faja de luz* suena figurada, pero *faja* ya significa en el diccionario \xABfranja larga\xBB: es una met\xE1fora gastada, casi literal. Las opciones (C) y (D) son literales: los \xE1rboles que tiemblan y el ladrido de los perros."
    },
    "redaccion-key2-4": {
      id: "redaccion-key2-4",
      parte: "redaccion",
      numero: 4,
      grupo: "redaccion-key2-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 6 del Segmento I?",
      opciones: [
        {
          id: "A",
          texto: "Los p\xE1jaros del alba"
        },
        {
          id: "B",
          texto: "Los rumores nocturnos"
        },
        {
          id: "C",
          texto: "La luz del Mediterr\xE1neo"
        },
        {
          id: "D",
          texto: "El final de la noche"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de integraci\xF3n. La respuesta correcta es la opci\xF3n (D) porque *El final de la noche* cubre los tres p\xE1rrafos: el resplandor del amanecer sobre la vega, el \xFAltimo canto de los ruise\xF1ores y los rumores nocturnos que se apagan. La opci\xF3n (B) es la m\xE1s tentadora porque nombra lo que dice el tercer p\xE1rrafo, pero deja fuera la luz y los p\xE1jaros. Las opciones (A) y (C) cubren solo una parte: los p\xE1jaros del segundo p\xE1rrafo y la luz que asoma por el mar en el primero."
    },
    "redaccion-key2-5": {
      id: "redaccion-key2-5",
      parte: "redaccion",
      numero: 5,
      grupo: "redaccion-key2-g1",
      tipo: "opcion",
      enunciado: "Los enunciados del 5 al 12 del Segmento I describen los sonidos del campo al amanecer. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "Apag\xE1banse lentamente los rumores que hab\xEDan poblado la noche:... (5)"
        },
        {
          id: "B",
          texto: "Despertaba la huerta, y sus bostezos eran cada vez m\xE1s ruidosos. (7)"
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
      clave: "B",
      retroalimentacion: "Este ejercicio es de generalizaci\xF3n. La respuesta correcta es la opci\xF3n (B) porque *Despertaba la huerta, y sus bostezos eran cada vez m\xE1s ruidosos* anuncia lo que desarrollan los enunciados siguientes: el canto del gallo, las campanas y el ruido de los corrales son ese despertar cada vez m\xE1s sonoro. La opci\xF3n (A) es la m\xE1s tentadora porque tambi\xE9n es general, pero solo abarca los ruidos de la noche que se apagan (enunciados 5 y 6). Las opciones (C) y (D) son detalles: las campanas y uno de los animales."
    },
    "redaccion-key2-6": {
      id: "redaccion-key2-6",
      parte: "redaccion",
      numero: 6,
      grupo: "redaccion-key2-g1",
      tipo: "opcion",
      enunciado: "Los enunciados del 7 al 15 del Segmento I describen el despertar de la huerta. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... de barraca en barraca. (8)"
        },
        {
          id: "B",
          texto: "... de misa primera... (9)"
        },
        {
          id: "C",
          texto: "... por la distancia. (9)"
        },
        {
          id: "D",
          texto: "... cargada de acre perfume de vegetaci\xF3n,... (12)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (C) porque *por la distancia* repite lo que el mismo enunciado 9 ya dijo con *\xE1 lo lejos*: las torres de Valencia est\xE1n lejos y por eso se ven *esfumadas*. Sin el fragmento, la oraci\xF3n queda completa. La opci\xF3n (B) es la m\xE1s tentadora porque parece un dato menor, pero *de misa primera* dice qu\xE9 toque devolv\xEDan las campanas. Las opciones (A) y (D) aportan informaci\xF3n nueva: c\xF3mo se extend\xEDa el canto del gallo y a qu\xE9 ol\xEDa el alba."
    },
    "redaccion-key2-7": {
      id: "redaccion-key2-7",
      parte: "redaccion",
      numero: 7,
      grupo: "redaccion-key2-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 7 al 15 del Segmento I sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "Rodaba el canto del gallo... (8)"
        },
        {
          id: "B",
          texto: "... disolv\xEDanse las sombras,... (14)"
        },
        {
          id: "C",
          texto: "... las ondulantes l\xEDneas de ca\xF1as,... (15)"
        },
        {
          id: "D",
          texto: "... semejantes \xE1 enormes pa\xF1uelos verdes,... (15)"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de adici\xF3n. La respuesta correcta es la opci\xF3n (D) porque *semejantes \xE1 enormes pa\xF1uelos verdes* es un s\xEDmil vivo: compara los cuadros de hortalizas con pa\xF1uelos tendidos sobre la tierra y as\xED enriquece la imagen del campo. La opci\xF3n (B) es la m\xE1s tentadora porque *disolv\xEDanse las sombras* parece una met\xE1fora, pero el diccionario ya registra *disolver* como \xABdeshacer, destruir\xBB: es una figura gastada. La opci\xF3n (A) tambi\xE9n usa un verbo de movimiento ya habitual para el sonido, y la (C) describe de forma literal la forma de las ca\xF1as."
    },
    "redaccion-key2-8": {
      id: "redaccion-key2-8",
      parte: "redaccion",
      numero: 8,
      grupo: "redaccion-key2-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 7 al 12 del Segmento I expresa INDIRECTAMENTE MEJOR lo que se o\xEDa en los corrales?",
      opciones: [
        {
          id: "A",
          texto: "... sal\xEDa un discordante concierto animal:... (10)"
        },
        {
          id: "B",
          texto: "... balidos de corderos, ronquidos de cerdos;... (11)"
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
      clave: "A",
      retroalimentacion: "Este ejercicio es de particularizaci\xF3n. La respuesta correcta es la opci\xF3n (A) porque *sal\xEDa un discordante concierto animal* expresa lo que se o\xEDa en los corrales sin nombrarlo: llama *concierto* a la mezcla de voces de los animales y lo califica de *discordante*. La opci\xF3n (C) es la m\xE1s tentadora, pero *un despertar ruidoso de bestias* dice el ruido de forma directa. La opci\xF3n (B) tambi\xE9n es directa: nombra los balidos y los ronquidos. La (D) habla de las ganas de los animales de salir al campo, no de lo que se o\xEDa."
    },
    "redaccion-key2-9": {
      id: "redaccion-key2-9",
      parte: "redaccion",
      numero: 9,
      grupo: "redaccion-key2-g1",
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
          texto: "Una noche de oto\xF1o en la huerta"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de integraci\xF3n. La respuesta correcta es la opci\xF3n (C) porque *La llegada del d\xEDa al campo* cubre todo el texto: el fin de la noche, el despertar ruidoso de la huerta y la luz que descubre los campos. La opci\xF3n (A) es la m\xE1s tentadora, pero *La luz sobre los campos* recoge solo la luz del primer y del \xFAltimo p\xE1rrafo. La (B) se limita a los enunciados 10 a 12. La (D) pone el foco en el escenario, la noche de oto\xF1o que se acaba, y no en lo que el texto cuenta: la llegada del d\xEDa."
    },
    "redaccion-key2-10": {
      id: "redaccion-key2-10",
      parte: "redaccion",
      numero: 10,
      grupo: "redaccion-key2-g2",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 12 del Segmento II tratan sobre los juegos de unos ni\xF1os. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "Pas\xE1bamos el d\xEDa entero huroneando por la quinta... (1)"
        },
        {
          id: "B",
          texto: "El pozo tambi\xE9n suscitaba nuestras preocupaciones geogr\xE1ficas. (2)"
        },
        {
          id: "C",
          texto: "... lo que sobre todo atrajo nuestros asaltos diarios fu\xE9 el ca\xF1averal. (8)"
        },
        {
          id: "D",
          texto: "... gozamos horas enteras el orgullo de no sentir miedo. (12)"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de generalizaci\xF3n. La respuesta correcta es la opci\xF3n (A) porque *Pas\xE1bamos el d\xEDa entero huroneando por la quinta* anuncia lo que el resto del segmento desarrolla: las dos exploraciones de los ni\xF1os, la del pozo y la del ca\xF1averal. La opci\xF3n (C) es la m\xE1s tentadora porque tambi\xE9n presenta un tema, pero solo el de la segunda parte, el ca\xF1averal. La opci\xF3n (B) hace lo mismo con la primera parte, el pozo, y la (D) es un detalle: lo que sent\xEDan en el escondite."
    },
    "redaccion-key2-11": {
      id: "redaccion-key2-11",
      parte: "redaccion",
      numero: 11,
      grupo: "redaccion-key2-g2",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 12 del Segmento II tratan sobre los juegos de unos ni\xF1os. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... dos semanas enteras... (9)"
        },
        {
          id: "B",
          texto: "... sin embargo;... (11)"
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
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (D) porque *en la semioscuridad* repite lo que ya dijo *la sombr\xEDa guarida* del mismo enunciado 12; si se omite, la oraci\xF3n queda completa y se sabe igual que el rinc\xF3n era oscuro. La opci\xF3n (B) es la m\xE1s tentadora porque parece una muletilla, pero *sin embargo* marca el contraste entre lo dif\xEDcil del ca\xF1averal y el secreto aclarado: sin ella se pierde esa relaci\xF3n. Las opciones (A) y (C) aportan informaci\xF3n: cu\xE1nto dur\xF3 la exploraci\xF3n y c\xF3mo estaban los ni\xF1os."
    },
    "redaccion-key2-12": {
      id: "redaccion-key2-12",
      parte: "redaccion",
      numero: 12,
      grupo: "redaccion-key2-g2",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 1 al 12 del Segmento II sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "... huroneando por la quinta... (1)"
        },
        {
          id: "B",
          texto: "... a los catorce metros sobre el fondo de piedra,... (3)"
        },
        {
          id: "C",
          texto: "... atrajo nuestros asaltos diarios... (8)"
        },
        {
          id: "D",
          texto: "... entretej\xEDan el macizo,... (10)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de adici\xF3n. La respuesta correcta es la opci\xF3n (C) porque *atrajo nuestros asaltos diarios* es una met\xE1fora viva: presenta el juego de los ni\xF1os como el ataque a una fortaleza, y as\xED enriquece el relato. La opci\xF3n (A) es la m\xE1s tentadora porque *huroneando* parece figurado, pero el diccionario ya registra *huronear* como \xABescudri\xF1ar\xBB: es una met\xE1fora gastada. La opci\xF3n (D) tambi\xE9n usa un verbo con sentido figurado ya registrado, *entretejer* (\xABtrabar y enlazar una cosa con otra\xBB), y la (B) es literal: da la profundidad del pozo."
    },
    "redaccion-key2-13": {
      id: "redaccion-key2-13",
      parte: "redaccion",
      numero: 13,
      grupo: "redaccion-key2-g2",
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
    "redaccion-key2-14": {
      id: "redaccion-key2-14",
      parte: "redaccion",
      numero: 14,
      grupo: "redaccion-key2-g2",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 12 del Segmento II?",
      opciones: [
        {
          id: "A",
          texto: "El viejo pozo de la quinta"
        },
        {
          id: "B",
          texto: "Recuerdos de la infancia"
        },
        {
          id: "C",
          texto: "Los secretos del ca\xF1averal"
        },
        {
          id: "D",
          texto: "Dos peque\xF1os exploradores"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de integraci\xF3n. La respuesta correcta es la opci\xF3n (D) porque *Dos peque\xF1os exploradores* recoge las dos partes del segmento, la exploraci\xF3n del pozo (enunciados 1 al 7) y la del ca\xF1averal (8 al 12), y adem\xE1s el tono del narrador, que cuenta sus juegos como expediciones. La opci\xF3n (B) es la m\xE1s tentadora porque el narrador recuerda su ni\xF1ez, pero es demasiado amplia: el texto no repasa la infancia en general, sino dos exploraciones concretas en la quinta. La (C) solo cubre la segunda parte y la (A), la primera."
    },
    "redaccion-key2-15": {
      id: "redaccion-key2-15",
      parte: "redaccion",
      numero: 15,
      grupo: "redaccion-key2-g3",
      tipo: "opcion",
      enunciado: "Los enunciados del 1 al 7 del Segmento III describen c\xF3mo se trabaja un material. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "... donde hacen los jarros, hacen los cubiertos;... (1)"
        },
        {
          id: "B",
          texto: "... lo mismo tienen que hervirlo, y mezclarlo, y enfriarlo, y aplastarlo en l\xE1minas... (2)"
        },
        {
          id: "C",
          texto: "... parece que est\xE1 uno en las entra\xF1as de la tierra,... (3)"
        },
        {
          id: "D",
          texto: "En una caldera hierven juntos el n\xEDquel, el cobre y el zinc,... (7)"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de generalizaci\xF3n. La respuesta correcta es la opci\xF3n (B) porque *lo mismo tienen que hervirlo, y mezclarlo, y enfriarlo, y aplastarlo en l\xE1minas* resume el trabajo que los enunciados siguientes muestran: el metal que se derrite, las piedras que se cuecen en el horno y la mezcla que hierve, se enfr\xEDa y se corta. La opci\xF3n (C) es la m\xE1s tentadora porque es amplia, pero solo dice la impresi\xF3n que causa el taller. La (A) dice d\xF3nde se hacen los objetos, y la (D) es uno de los pasos."
    },
    "redaccion-key2-16": {
      id: "redaccion-key2-16",
      parte: "redaccion",
      numero: 16,
      grupo: "redaccion-key2-g3",
      tipo: "opcion",
      enunciado: "Los enunciados del 5 al 9 del Segmento III tratan de lo que pasa en los hornos. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... que dan humo... (6)"
        },
        {
          id: "B",
          texto: "... y se van desmoronando,... (6)"
        },
        {
          id: "C",
          texto: "... de los tres metales,... (7)"
        },
        {
          id: "D",
          texto: "... antes que se acabe de enfriar. (7)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (C) porque *de los tres metales* repite lo que el mismo enunciado 7 acaba de decir: en la caldera hierven *el n\xEDquel, el cobre y el zinc*. Sin el fragmento queda *enfr\xEDan la mezcla*, y se sabe de qu\xE9. La opci\xF3n (B) es la m\xE1s tentadora porque parece un detalle de paso, pero *y se van desmoronando* dice qu\xE9 les pasa a las piedras en el horno. Las opciones (A) y (D) tambi\xE9n dan informaci\xF3n nueva: que las piedras echan humo y en qu\xE9 momento se cortan las barras."
    },
    "redaccion-key2-17": {
      id: "redaccion-key2-17",
      parte: "redaccion",
      numero: 17,
      grupo: "redaccion-key2-g3",
      tipo: "opcion",
      enunciado: "Los enunciados del 8 al 13 del Segmento III tratan de lo que ocurre en el taller. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... pero... (9)"
        },
        {
          id: "B",
          texto: "... aquellos hombres de cachucha:... (10)"
        },
        {
          id: "C",
          texto: "... con el calor del horno,... (12)"
        },
        {
          id: "D",
          texto: "... hirviendo con un ruido que parece susurro,... (13)"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (B) porque *aquellos hombres de cachucha* repite el sujeto que el enunciado 9 acaba de presentar, *aquellos hombres de delantal y cachucha*. Sin \xE9l queda *tienen cara de gente buena*, y se entiende de qui\xE9n se habla. La opci\xF3n (A) es la m\xE1s tentadora porque parece una palabra de relleno, pero *pero* marca el contraste entre no saber qu\xE9 es el metal y mirar con respeto a quienes lo trabajan: sin ella se pierde esa relaci\xF3n. La (C) dice por qu\xE9 la piedra se volvi\xF3 barro y ceniza, y la (D), c\xF3mo suena el metal en la caldera."
    },
    "redaccion-key2-18": {
      id: "redaccion-key2-18",
      parte: "redaccion",
      numero: 18,
      grupo: "redaccion-key2-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados le a\xF1ade informaci\xF3n y enriquece ESTIL\xCDSTICAMENTE la secuencia de los enunciados del 1 al 16 del Segmento III sin negar lo que en ellos se expresa?",
      opciones: [
        {
          id: "A",
          texto: "... el metal hirviente;... (9)"
        },
        {
          id: "B",
          texto: "... tienen cara de gente buena,... (10)"
        },
        {
          id: "C",
          texto: "... como cuando se tiende la espuma por la playa,... (14)"
        },
        {
          id: "D",
          texto: "... en el taller de las calderas. (16)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de adici\xF3n. La respuesta correcta es la opci\xF3n (C) porque *como cuando se tiende la espuma por la playa* es un s\xEDmil: compara el ruido suave del metal que hierve con el de la espuma que se extiende en la arena, y as\xED enriquece la escena. La opci\xF3n (A) es la m\xE1s tentadora porque *hirviente* es una palabra intensa, pero describe de forma literal el metal caliente. Las opciones (B) y (D) tambi\xE9n son literales: el aspecto de los trabajadores y el nombre del lugar."
    },
    "redaccion-key2-19": {
      id: "redaccion-key2-19",
      parte: "redaccion",
      numero: 19,
      grupo: "redaccion-key2-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 9 al 16 del Segmento III expresa INDIRECTAMENTE MEJOR el respeto que inspira el trabajo en el taller?",
      opciones: [
        {
          id: "A",
          texto: "... pero uno ve con respeto,... (9)"
        },
        {
          id: "B",
          texto: "... ya no es piedra el metal,... (11)"
        },
        {
          id: "C",
          texto: "... y el metal est\xE1 en la caldera,... (13)"
        },
        {
          id: "D",
          texto: "Sin saber por qu\xE9, se calla uno,... (15)"
        }
      ],
      clave: "D",
      retroalimentacion: "Este ejercicio es de particularizaci\xF3n. La respuesta correcta es la opci\xF3n (D) porque *Sin saber por qu\xE9, se calla uno* expresa el respeto sin nombrarlo, por su efecto: quien mira el trabajo de la fundici\xF3n guarda silencio, como en un lugar solemne. La opci\xF3n (A) es la m\xE1s tentadora, pero *pero uno ve con respeto* dice ese sentimiento de forma directa. Las opciones (B) y (C) no tratan el rasgo: dicen c\xF3mo cambia la piedra y d\xF3nde est\xE1 el metal."
    },
    "redaccion-key2-20": {
      id: "redaccion-key2-20",
      parte: "redaccion",
      numero: 20,
      grupo: "redaccion-key2-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del 1 al 16 del Segmento III?",
      opciones: [
        {
          id: "A",
          texto: "Asombro ante la fundici\xF3n del metal"
        },
        {
          id: "B",
          texto: "Del horno a la caldera"
        },
        {
          id: "C",
          texto: "Los volcanes y los terremotos"
        },
        {
          id: "D",
          texto: "Los hombres de cachucha"
        }
      ],
      clave: "A",
      retroalimentacion: "Este ejercicio es de integraci\xF3n. La respuesta correcta es la opci\xF3n (A) porque *Asombro ante la fundici\xF3n del metal* cubre todo el texto: c\xF3mo se trabaja el metal, el taller que parece el fuego de la tierra, los pasos de la fundici\xF3n y la emoci\xF3n de quien lo mira. La opci\xF3n (B) es la m\xE1s tentadora porque nombra el proceso, pero deja fuera la emoci\xF3n del narrador, que recorre todo el texto. La (C) toma por tema la comparaci\xF3n de los enunciados 3 y 4, y la (D) se limita a los trabajadores."
    },
    "redaccion-key2-21": {
      id: "redaccion-key2-21",
      parte: "redaccion",
      numero: 21,
      grupo: "redaccion-key2-g4",
      tipo: "opcion",
      enunciado: "Los enunciados del 13 al 17 del Segmento IV tratan sobre el destino del genio. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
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
          texto: "... superior \xE1 todos los obst\xE1culos,... (16)"
        },
        {
          id: "D",
          texto: "... si se acomodara \xE1 alguna de sus vocaciones adventicias,... (17)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (C) porque *superior \xE1 todos los obst\xE1culos* repite lo que el mismo enunciado 16 ya dijo con *rectil\xEDneo \xE9 incontrastable*: que nada detiene al genio. Sin el fragmento queda *vuela y vuela, hasta alcanzar la genialidad*, completa. La opci\xF3n (D) es la m\xE1s tentadora porque parece un a\xF1adido, pero es una condici\xF3n: sin ella, el texto afirmar\xEDa que el ingenio llega al talento sin m\xE1s. La (A) dice la segunda situaci\xF3n en que aparece el genio, y la (B), uno de sus papeles."
    },
    "redaccion-key2-22": {
      id: "redaccion-key2-22",
      parte: "redaccion",
      numero: 22,
      grupo: "redaccion-key2-g4",
      tipo: "opcion",
      enunciado: "Los enunciados del 11 al 18 del Segmento IV tratan sobre el hombre de excepci\xF3n. \xBFCu\xE1l de ellos puede omitirse sin perder informaci\xF3n necesaria?",
      opciones: [
        {
          id: "A",
          texto: "... tampoco,... (11)"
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
      retroalimentacion: "Este ejercicio es de elisi\xF3n. La respuesta correcta es la opci\xF3n (D) porque *No podr\xEDa serlo. Nunca.* repite lo que el enunciado 17 acaba de afirmar: *pero no ser\xEDa un genio*; sin esas palabras, el texto no pierde ninguna idea, solo \xE9nfasis. La opci\xF3n (A) es la m\xE1s tentadora porque parece una palabra de relleno, pero *tampoco* suma esta negaci\xF3n a las anteriores y la marca como una m\xE1s de la serie. La (B) dice qu\xE9 representa el genio cuando aparece, y la (C) completa la lista de sus papeles."
    },
    "redaccion-key2-23": {
      id: "redaccion-key2-23",
      parte: "redaccion",
      numero: 23,
      grupo: "redaccion-key2-g4",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de los siguientes enunciados del 6 al 10 del Segmento IV expresa INDIRECTAMENTE MEJOR la condici\xF3n del \xE9xito de un ingenio?",
      opciones: [
        {
          id: "A",
          texto: "Uno, entre cien,... (7)"
        },
        {
          id: "B",
          texto: "... es como si la buena semilla cayera en terreno f\xE9rtil... (8)"
        },
        {
          id: "C",
          texto: "... coincidir con la oportunidad que necesita de \xE9l. (9)"
        },
        {
          id: "D",
          texto: "... sintetizando un ideal impl\xEDcito en el porvenir inminente \xF3 remoto:... (10)"
        }
      ],
      clave: "B",
      retroalimentacion: "Este ejercicio es de particularizaci\xF3n. La respuesta correcta es la opci\xF3n (B) porque *es como si la buena semilla cayera en terreno f\xE9rtil* expresa la condici\xF3n del \xE9xito sin nombrarla, por medio de una analog\xEDa: el ingenio triunfa como la semilla que cae en buena tierra y a buen tiempo. La opci\xF3n (C) es la m\xE1s tentadora, pero *coincidir con la oportunidad que necesita de \xE9l* dice esa condici\xF3n de forma directa. Las opciones (A) y (D) no la tratan: una dice qu\xE9 proporci\xF3n llega a la cumbre y la otra, qu\xE9 hace el genio cuando aparece."
    },
    "redaccion-key2-24": {
      id: "redaccion-key2-24",
      parte: "redaccion",
      numero: 24,
      grupo: "redaccion-key2-g4",
      tipo: "opcion",
      enunciado: "Los enunciados del 11 al 18 del Segmento IV tratan sobre el hombre de excepci\xF3n. \xBFCu\xE1l de ellos recoge MEJOR su contenido general?",
      opciones: [
        {
          id: "A",
          texto: "El genio no es un azar ni una enfermedad;... (11)"
        },
        {
          id: "B",
          texto: "... ni es, tampoco, un capricho intercalado en el curso de la historia. (11)"
        },
        {
          id: "C",
          texto: "Es una convergencia de aptitudes personales y de circunstancias infinitas. (12)"
        },
        {
          id: "D",
          texto: "Sus obras le sobreviven y permiten reconocer su huella \xE1 trav\xE9s del tiempo. (15)"
        }
      ],
      clave: "C",
      retroalimentacion: "Este ejercicio es de generalizaci\xF3n. La respuesta correcta es la opci\xF3n (C) porque *Es una convergencia de aptitudes personales y de circunstancias infinitas* define al genio, y el resto del tramo lo desarrolla: cu\xE1ndo aparece, qu\xE9 papeles cumple, qu\xE9 deja y qu\xE9 le pasa si llega a deshoras. La opci\xF3n (A) es la m\xE1s tentadora porque tambi\xE9n habla del genio en general, pero solo descarta dos ideas falsas sobre \xE9l. La (B) descarta otra idea falsa, y la (D) trata solo de la permanencia de su obra."
    },
    "redaccion-key2-25": {
      id: "redaccion-key2-25",
      parte: "redaccion",
      numero: 25,
      grupo: "redaccion-key2-g4",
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
    "matematicas-key2-1": {
      id: "matematicas-key2-1",
      parte: "matematicas",
      numero: 1,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "En la figura anterior, \xBFcu\xE1l es el n\xFAmero que est\xE1 representado por el punto $A$ ?",
      opciones: [
        {
          id: "A",
          texto: "$\\dfrac{1}{2}$"
        },
        {
          id: "B",
          texto: "2.3"
        },
        {
          id: "C",
          texto: "$\\dfrac{5}{2}$"
        },
        {
          id: "D",
          texto: "$3 - \\dfrac{1}{4}$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-1.webp",
      descripcionFigura: "Recta num\xE9rica horizontal con marcas en los enteros de \u22123 a 3. El punto A, s\xF3lido, est\xE1 a la mitad entre las marcas 2 y 3.",
      clave: "C",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Propiedades y operaciones de los n\xFAmeros reales \xB7 **Capacidad que se mide:** reconocer representaciones diferentes de un mismo n\xFAmero \xB7 **Habilidad:** Uso de diferentes representaciones\n\n**Soluci\xF3n.** El punto A est\xE1 justo a la mitad entre las marcas 2 y 3.\nPunto medio: (2 + 3) \xF7 2 = 5 \xF7 2 = 2.5.\nComo 2.5 = 2 + 1/2 = 4/2 + 1/2, se escribe 5/2.\nLas dem\xE1s opciones son otros n\xFAmeros: 1/2 = 0.5, 2.3 y 3 \u2212 1/4 = 2.75.\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Escribir cada opci\xF3n como decimal (0.5; 2.3; 2.5; 2.75) y ubicarla en la recta: solo 2.5 cae exactamente a la mitad entre 2 y 3, donde est\xE1 A.\n\n**Otro camino.** Dividir mentalmente el segmento de 2 a 3 en dos partes iguales: cada una mide 1/2, as\xED que A = 2 + 1/2 = 5/2.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) $\\dfrac{1}{2}$: ley\xF3 bien que A est\xE1 a \xABmedio paso\xBB de la marca 2, pero se qued\xF3 con la fracci\xF3n sobrante y olvid\xF3 sumarle las 2 unidades enteras.\n- (B) 2.3: pens\xF3 que \xABentre 2 y 3\xBB se escribe 2.3, pegando los dos enteros como si fueran la parte entera y la decimal.\n- (D) $3 - \\dfrac{1}{4}$: rest\xF3 un cuarto a 3 en lugar de medio; esa expresi\xF3n vale 2.75, que queda m\xE1s cerca del 3 que A."
    },
    "matematicas-key2-2": {
      id: "matematicas-key2-2",
      parte: "matematicas",
      numero: 2,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "Tres socios abrieron un negocio. Ana aport\xF3 \\$4,000, Beto \\$5,000 y Carla \\$3,000. Al final del a\xF1o repartieron una ganancia de \\$24,000 en proporci\xF3n a lo aportado. \xBFCu\xE1nto recibi\xF3 Ana?",
      opciones: [
        {
          id: "A",
          texto: "\\$10,000"
        },
        {
          id: "B",
          texto: "\\$8,000"
        },
        {
          id: "C",
          texto: "\\$6,000"
        },
        {
          id: "D",
          texto: "\\$2,000"
        }
      ],
      clave: "B",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Raz\xF3n, proporci\xF3n y porcentaje \xB7 **Capacidad que se mide:** aplicar los conceptos de raz\xF3n, proporci\xF3n y por cientos \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Primero se suma lo aportado: 4,000 + 5,000 + 3,000 = 12,000 d\xF3lares.\nAna puso 4,000 de esos 12,000, es decir 4/12 = 1/3 del total.\nSu parte de la ganancia es 4/12 de 24,000.\n24,000 \xF7 12 = 2,000 es lo que corresponde a cada parte de 1,000 d\xF3lares aportados.\n2,000 \xD7 4 = 8,000.\nPor consiguiente, la opci\xF3n correcta es la B.\n\n**Otro camino.** Razonar con el modelo de partes: la ganancia se reparte en 12 partes iguales de 2,000; Ana recibe 4 partes y 4 \xD7 2,000 = 8,000.\n\n**Otro camino.** Comprobar que las tres partes suman la ganancia: Ana 8,000, Beto 10,000 y Carla 6,000 dan 24,000.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) \\$10,000: calcul\xF3 la parte de Beto (5 de 12 partes) en vez de la de Ana; respondi\xF3 otra cantidad del problema.\n- (C) \\$6,000: calcul\xF3 la parte de Carla (3 de 12 partes), otra persona distinta de la que pide el enunciado.\n- (D) \\$2,000: dividi\xF3 la ganancia entre 12, pero se detuvo ah\xED y no multiplic\xF3 por las 4 partes que aport\xF3 Ana."
    },
    "matematicas-key2-3": {
      id: "matematicas-key2-3",
      parte: "matematicas",
      numero: 3,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "En una f\xE1brica de dulces, una m\xE1quina pega una etiqueta roja a cada cuarto frasco que pasa por la cinta transportadora. Otra m\xE1quina pega una etiqueta azul a cada quinto frasco de la misma cinta. \xBFQu\xE9 n\xFAmero de frasco ser\xE1 el segundo que reciba las dos etiquetas?",
      opciones: [
        {
          id: "A",
          texto: "9"
        },
        {
          id: "B",
          texto: "20"
        },
        {
          id: "C",
          texto: "40"
        },
        {
          id: "D",
          texto: "60"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Conceptos simples de teor\xEDa de n\xFAmeros: divisibilidad, factorizaci\xF3n prima, m\xFAltiplos, m\xE1ximo com\xFAn divisor y m\xEDnimo com\xFAn m\xFAltiplo \xB7 **Capacidad que se mide:** hallar factores, m\xFAltiplos y factorizaci\xF3n prima \xB7 **Habilidad:** Razonamiento inductivo y deductivo en problemas no rutinarios\n\n**Soluci\xF3n.** Las dos m\xE1quinas coinciden en los frascos que son m\xFAltiplos de 4 y de 5 a la vez.\nComo 4 y 5 no tienen factores comunes, el primer frasco con ambas etiquetas es 4 \xD7 5 = 20.\nEl siguiente m\xFAltiplo com\xFAn se obtiene sumando otros 20: 20 \xD7 2 = 40.\nEl segundo frasco con las dos etiquetas es el 40.\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Hacer una lista: m\xFAltiplos de 4: 4, 8, 12, 16, 20, 24, 28, 32, 36, 40; m\xFAltiplos de 5: 5, 10, 15, 20, 25, 30, 35, 40. Coinciden en 20 y en 40; el segundo es 40.\n\n**Otro camino.** Reconocer un patr\xF3n: las coincidencias se repiten cada 20 frascos, as\xED que son 20, 40, 60\u2026\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 9: sum\xF3 4 + 5 en lugar de buscar el primer n\xFAmero que sea m\xFAltiplo de ambos; confundi\xF3 la operaci\xF3n.\n- (B) 20: encontr\xF3 el primer frasco que recibe las dos etiquetas, pero la pregunta pide el segundo y se detuvo antes.\n- (D) 60: cont\xF3 un m\xFAltiplo de m\xE1s; lleg\xF3 al tercer frasco con las dos etiquetas en vez del segundo."
    },
    "matematicas-key2-4": {
      id: "matematicas-key2-4",
      parte: "matematicas",
      numero: 4,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "Si $p$ es un n\xFAmero primo, $p > 3$, \xBFcu\xE1ntos factores positivos tiene $9p$ ?",
      opciones: [
        {
          id: "A",
          texto: "6"
        },
        {
          id: "B",
          texto: "7"
        },
        {
          id: "C",
          texto: "8"
        },
        {
          id: "D",
          texto: "9"
        }
      ],
      clave: "A",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Conceptos simples de teor\xEDa de n\xFAmeros: divisibilidad, factorizaci\xF3n prima, m\xFAltiplos, m\xE1ximo com\xFAn divisor y m\xEDnimo com\xFAn m\xFAltiplo \xB7 **Capacidad que se mide:** hallar factores, m\xFAltiplos y factorizaci\xF3n prima \xB7 **Habilidad:** Razonamiento inductivo y deductivo en problemas no rutinarios\n\n**Soluci\xF3n.** Se puede probar con un primo mayor que 3, por ejemplo p = 5: 9p = 45.\nLos factores positivos de 45 son 1, 3, 5, 9, 15 y 45: son 6.\nTambi\xE9n se puede factorizar: 9p = 3 \xD7 3 \xD7 p. Los factores son 1, 3, 9, p, 3p y 9p, que otra vez son 6.\nCon cualquier primo p > 3 el conteo es el mismo.\nPor consiguiente, la opci\xF3n correcta es la A.\n\n**Otro camino.** Probar con otro primo, p = 7: 9p = 63 y sus factores son 1, 3, 7, 9, 21 y 63. Vuelve a dar 6.\n\n**Otro camino.** Contar con los exponentes: 9p = 3\xB2 \xD7 p\xB9 y el n\xFAmero de factores es (2 + 1)(1 + 1) = 3 \xD7 2 = 6.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (B) 7: list\xF3 bien los seis factores pero cont\xF3 uno de m\xE1s, por ejemplo agregando un factor que no existe.\n- (C) 8: trat\xF3 3 \xD7 3 como si fueran dos primos distintos y multiplic\xF3 2 \xD7 2 \xD7 2, sin darse cuenta de que el 3 se repite.\n- (D) 9: tom\xF3 los tres factores de 9 (1, 3 y 9) y los multiplic\xF3 por 3 sin combinarlos de verdad con p, qued\xE1ndose a medio camino."
    },
    "matematicas-key2-5": {
      id: "matematicas-key2-5",
      parte: "matematicas",
      numero: 5,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "En la multiplicaci\xF3n anterior $p$ y $q$ representan d\xEDgitos diferentes a 0. \xBFCu\xE1l es el valor de $q$ ?",
      opciones: [
        {
          id: "A",
          texto: "2"
        },
        {
          id: "B",
          texto: "3"
        },
        {
          id: "C",
          texto: "6"
        },
        {
          id: "D",
          texto: "9"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-5.webp",
      descripcionFigura: "Multiplicaci\xF3n escrita en columna: arriba el n\xFAmero de dos d\xEDgitos pp; debajo, \xAB\xD7 p\xBB; bajo la raya, el resultado de tres d\xEDgitos q 9 p.",
      clave: "B",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Propiedades y operaciones de los n\xFAmeros reales \xB7 **Capacidad que se mide:** aplicar los conceptos de contar, agrupar, notaci\xF3n cient\xEDfica y valor posicional \xB7 **Habilidad:** Razonamiento inductivo y deductivo en problemas no rutinarios\n\n**Soluci\xF3n.** En pp \xD7 p = q9p, el producto termina en p. Eso solo pasa si p es 1, 5 o 6 (p \xD7 p termina en p).\nSi p = 1: 11 \xD7 1 = 11, que no tiene tres cifras. No sirve.\nSi p = 5: 55 \xD7 5 = 275, y el producto deber\xEDa terminar en 5 pero tiene 7 en el centro y no 9. No sirve.\nSi p = 6: 66 \xD7 6 = 396, que tiene la forma q9p con q = 3 y p = 6. Sirve.\nPor consiguiente, la opci\xF3n correcta es la B.\n\n**Otro camino.** Probar las opciones de q: con q = 3 hay que encontrar p tal que pp \xD7 p = 39p; 66 \xD7 6 = 396 lo cumple. Con q = 2 o q = 6 o q = 9 ning\xFAn pp \xD7 p da 29p, 69p ni 99p.\n\n**Otro camino.** Trabajar hacia atr\xE1s desde el 9 central: el producto est\xE1 entre 300 y 400, as\xED que pp \xD7 p \u2248 396; p es 6 porque 66 \xD7 6 = 396.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 2: prob\xF3 p = 5, vio 275 y tom\xF3 el 2 inicial sin comprobar que el producto no tiene la forma q9p; se qued\xF3 con un intento parcial.\n- (C) 6: respondi\xF3 el valor de p (d\xEDgito de las unidades) en lugar del valor de q que pide la pregunta.\n- (D) 9: copi\xF3 el d\xEDgito que ya est\xE1 escrito en el producto sin resolver la multiplicaci\xF3n."
    },
    "matematicas-key2-6": {
      id: "matematicas-key2-6",
      parte: "matematicas",
      numero: 6,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "Si $360 = 2^3 \\times 3^2 \\times 5$, \xBFcu\xE1l de los siguientes es un m\xFAltiplo de 360 ?",
      opciones: [
        {
          id: "A",
          texto: "$2^2 \\times 3^3 \\times 5^2$"
        },
        {
          id: "B",
          texto: "$2^4 \\times 3 \\times 5^2$"
        },
        {
          id: "C",
          texto: "$2^4 \\times 3^2 \\times 5$"
        },
        {
          id: "D",
          texto: "$2 \\times 3 \\times 5$"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Conceptos simples de teor\xEDa de n\xFAmeros: divisibilidad, factorizaci\xF3n prima, m\xFAltiplos, m\xE1ximo com\xFAn divisor y m\xEDnimo com\xFAn m\xFAltiplo \xB7 **Capacidad que se mide:** hallar factores, m\xFAltiplos y factorizaci\xF3n prima \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Un n\xFAmero es m\xFAltiplo de 360 = 2\xB3 \xD7 3\xB2 \xD7 5 solo si contiene cada primo con exponente igual o mayor.\nSe necesita: 2 al menos a la 3, 3 al menos a la 2 y 5 al menos a la 1.\nOpci\xF3n A: 2\xB2 tiene exponente 2 < 3. No sirve.\nOpci\xF3n B: 3 tiene exponente 1 < 2. No sirve.\nOpci\xF3n C: 2\u2074 (4 \u2265 3), 3\xB2 (2 \u2265 2), 5 (1 \u2265 1). Sirve: es 2 \xD7 360 = 720.\nOpci\xF3n D: es 30, un divisor de 360 y no un m\xFAltiplo.\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Calcular el cociente: 2\u2074 \xD7 3\xB2 \xD7 5 = 720 y 720 \xF7 360 = 2, exacto. Con las otras: 2\xB2 \xD7 3\xB3 \xD7 5\xB2 = 2,700 y 2,700 \xF7 360 = 7.5; 2\u2074 \xD7 3 \xD7 5\xB2 = 1,200 y 1,200 \xF7 360 no es entero.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) $2^2 \\times 3^3 \\times 5^2$: revis\xF3 3 y 5 pero dej\xF3 el 2 con exponente 2, menor que el 3 que se pide.\n- (B) $2^4 \\times 3 \\times 5^2$: puso el 2 y el 5 con exponentes grandes, pero el 3 queda con exponente 1, menor que el 2 requerido.\n- (D) $2 \\times 3 \\times 5$: confundi\xF3 m\xFAltiplo con divisor; escogi\xF3 el producto de los primos distintos, que es mucho menor que 360."
    },
    "matematicas-key2-7": {
      id: "matematicas-key2-7",
      parte: "matematicas",
      numero: 7,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "Una bicicleta tiene un 40% de descuento sobre su precio original. Adem\xE1s, quien paga en efectivo recibe un 50% de descuento adicional sobre el precio ya rebajado. \xBFCu\xE1l es el porcentaje de descuento real, sobre el precio original, que recibe quien paga en efectivo?",
      opciones: [
        {
          id: "A",
          texto: "20"
        },
        {
          id: "B",
          texto: "30"
        },
        {
          id: "C",
          texto: "60"
        },
        {
          id: "D",
          texto: "70"
        }
      ],
      clave: "D",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Raz\xF3n, proporci\xF3n y porcentaje \xB7 **Capacidad que se mide:** aplicar los conceptos de raz\xF3n, proporci\xF3n y por cientos \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Se toma el precio original como 100.\nCon el 40% de descuento queda 100 \u2212 40 = 60.\nEl descuento adicional es 50% del precio rebajado: 60 \xF7 2 = 30.\nEl precio final es 60 \u2212 30 = 30.\nEl descuento real sobre el precio original es 100 \u2212 30 = 70, es decir 70%.\nPor consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Multiplicar lo que se paga: 60% del precio, luego la mitad: 0.60 \xD7 0.50 = 0.30. Se paga 30% y se ahorra 70%.\n\n**Otro camino.** Probar con un precio concreto, por ejemplo 200: rebaja de 80 deja 120; la mitad deja 60; ahorr\xF3 140 de 200 = 70%.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 20: multiplic\xF3 los porcentajes 40 \xD7 50 \xF7 100 como si el descuento fuera el producto de ambos.\n- (B) 30: calcul\xF3 bien el precio final pero lo dio como si fuera el descuento, sin restarlo de 100.\n- (C) 60: se detuvo despu\xE9s del primer paso (precio tras el 40%) y no aplic\xF3 el descuento adicional."
    },
    "matematicas-key2-8": {
      id: "matematicas-key2-8",
      parte: "matematicas",
      numero: 8,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "Marta compr\xF3 7 litros de pintura y us\xF3 $\\dfrac{5}{6}$ de esa cantidad. \xBFCu\xE1ntos litros de pintura le sobraron?",
      opciones: [
        {
          id: "A",
          texto: "$\\dfrac{1}{6}$"
        },
        {
          id: "B",
          texto: "$1\\dfrac{1}{6}$"
        },
        {
          id: "C",
          texto: "$5\\dfrac{5}{6}$"
        },
        {
          id: "D",
          texto: "$6\\dfrac{1}{6}$"
        }
      ],
      clave: "B",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Propiedades y operaciones de los n\xFAmeros reales \xB7 **Capacidad que se mide:** efectuar operaciones con n\xFAmeros reales e identificar sus propiedades \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Marta us\xF3 5/6 de la pintura, as\xED que le sobra 1 \u2212 5/6 = 1/6 de los 7 litros.\n1/6 de 7 = 7 \xF7 6 = 7/6.\nComo 7/6 = 6/6 + 1/6, queda 1 + 1/6 litros.\nPor consiguiente, la opci\xF3n correcta es la B.\n\n**Otro camino.** Calcular cu\xE1nto us\xF3 y restar: 5/6 de 7 = 35/6 = 5 5/6 litros; 7 \u2212 5 5/6 = 1 1/6.\n\n**Otro camino.** Dibujar una barra de 7 litros dividida en sextos: cada litro tiene 6 sextos, hay 42 sextos en total; us\xF3 35 y sobran 7 sextos = 1 1/6.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) $\\dfrac{1}{6}$: hall\xF3 la fracci\xF3n que sobra, pero no la aplic\xF3 a los 7 litros y se detuvo en ese paso.\n- (C) $5\\dfrac{5}{6}$: calcul\xF3 5/6 de 7, que es lo que Marta us\xF3, y no lo que le sobr\xF3.\n- (D) $6\\dfrac{1}{6}$: rest\xF3 7 \u2212 5/6 como si la fracci\xF3n fueran litros, en lugar de tomar la fracci\xF3n de los 7 litros."
    },
    "matematicas-key2-9": {
      id: "matematicas-key2-9",
      parte: "matematicas",
      numero: 9,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "El valor de \u20133 \u2013 2(4 + 1)(2 \u2013 5) es",
      opciones: [
        {
          id: "A",
          texto: "\u201333"
        },
        {
          id: "B",
          texto: "\u201313"
        },
        {
          id: "C",
          texto: "27"
        },
        {
          id: "D",
          texto: "75"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Propiedades y operaciones de los n\xFAmeros reales \xB7 **Capacidad que se mide:** efectuar operaciones con n\xFAmeros reales e identificar sus propiedades \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Primero los par\xE9ntesis: 4 + 1 = 5 y 2 \u2013 5 = \u20133.\nLa expresi\xF3n queda \u20133 \u2013 2(5)(\u20133).\nLa multiplicaci\xF3n va antes de la resta: 2 \xD7 5 = 10 y 10 \xD7 (\u20133) = \u201330.\nAhora \u20133 \u2013 (\u201330) = \u20133 + 30 = 27.\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Ir paso a paso con los signos: el producto 2(5)(\u20133) es negativo, y restar un negativo equivale a sumar su valor: \u20133 + 30.\n\n**Otro camino.** Comprobar con una estimaci\xF3n: el t\xE9rmino que se resta es \u201330, as\xED que el resultado debe ser 30 menos 3, o sea positivo y cercano a 30.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) \u201333: trat\xF3 (2 \u2013 5) como 3 y rest\xF3 30 del \u20133, perdiendo el signo negativo que hace que se sume.\n- (B) \u201313: hizo \u20133 \u2013 2 \xD7 5 y se detuvo, sin multiplicar por el valor del \xFAltimo par\xE9ntesis.\n- (D) 75: rest\xF3 primero (\u20133 \u2013 2 = \u20135) y luego multiplic\xF3, cuando el producto debe resolverse antes de la resta."
    },
    "matematicas-key2-10": {
      id: "matematicas-key2-10",
      parte: "matematicas",
      numero: 10,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l es la simplificaci\xF3n de la expresi\xF3n $\\sqrt{20} + \\sqrt{45} - \\sqrt{5}$ ?",
      opciones: [
        {
          id: "A",
          texto: "$2\\sqrt{15}$"
        },
        {
          id: "B",
          texto: "$4\\sqrt{5}$"
        },
        {
          id: "C",
          texto: "$5\\sqrt{5}$"
        },
        {
          id: "D",
          texto: "$6\\sqrt{5}$"
        }
      ],
      clave: "B",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica (con conexi\xF3n a \xC1lgebra) \xB7 **Tema:** Exponentes racionales y radicales \xB7 **Capacidad que se mide:** efectuar operaciones con n\xFAmeros reales e identificar sus propiedades \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Se extrae del radical el cuadrado perfecto de cada t\xE9rmino.\n\u221A20 = \u221A(4 \xD7 5) = 2\u221A5.\n\u221A45 = \u221A(9 \xD7 5) = 3\u221A5.\nLa expresi\xF3n queda 2\u221A5 + 3\u221A5 \u2013 \u221A5.\nComo los tres tienen el mismo radical, se suman los coeficientes: 2 + 3 \u2013 1 = 4.\nResultado: 4\u221A5.\nPor consiguiente, la opci\xF3n correcta es la B.\n\n**Otro camino.** Estimar con valores: \u221A20 \u2248 4.5, \u221A45 \u2248 6.7 y \u221A5 \u2248 2.2; 4.5 + 6.7 \u2013 2.2 \u2248 9. Entre las opciones, 4\u221A5 \u2248 8.9 es la que se acerca; 2\u221A15 \u2248 7.7 y 5\u221A5 \u2248 11.2 no.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) $2\\sqrt{15}$: junt\xF3 todo bajo un solo radical, \u221A(20 + 45 \u2013 5) = \u221A60, como si la ra\xEDz de una suma fuera la suma de ra\xEDces.\n- (C) $5\\sqrt{5}$: sum\xF3 2\u221A5 + 3\u221A5 y olvid\xF3 restar el \xFAltimo \u221A5.\n- (D) $6\\sqrt{5}$: tom\xF3 el \xFAltimo \u221A5 con signo positivo en lugar de restarlo."
    },
    "matematicas-key2-11": {
      id: "matematicas-key2-11",
      parte: "matematicas",
      numero: 11,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "Al simplificar la expresi\xF3n $\\dfrac{3^2 + 2^0}{4^2 - 2}$ se obtiene",
      opciones: [
        {
          id: "A",
          texto: "$\\dfrac{1}{2}$"
        },
        {
          id: "B",
          texto: "$\\dfrac{4}{7}$"
        },
        {
          id: "C",
          texto: "$\\dfrac{9}{14}$"
        },
        {
          id: "D",
          texto: "$\\dfrac{5}{7}$"
        }
      ],
      clave: "D",
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Propiedades y operaciones de los n\xFAmeros reales \xB7 **Capacidad que se mide:** simplificar expresiones con exponentes enteros \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Se calcula cada potencia: 3\xB2 = 9, 2\u2070 = 1 (todo n\xFAmero distinto de cero elevado a 0 vale 1) y 4\xB2 = 16.\nNumerador: 9 + 1 = 10.\nDenominador: 16 \u2013 2 = 14.\nLa fracci\xF3n es 10/14.\nSe simplifica dividiendo entre 2: 5/7.\nPor consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Simplificar al final con el m\xE1ximo com\xFAn divisor: 10 y 14 comparten solo el factor 2, as\xED que 10/14 = 5/7 y ya no se puede reducir m\xE1s.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) $\\dfrac{1}{2}$: tom\xF3 3\xB2 como 3 \xD7 2 = 6, de modo que el numerador qued\xF3 6 + 1 = 7 y la fracci\xF3n 7/14.\n- (B) $\\dfrac{4}{7}$: calcul\xF3 3\xB2 como 6 y adem\xE1s tom\xF3 2\u2070 como 2, con lo que el numerador fue 8 y la fracci\xF3n 8/14.\n- (C) $\\dfrac{9}{14}$: pens\xF3 que 2\u2070 = 0 y el numerador qued\xF3 solo en 9."
    },
    "matematicas-key2-12": {
      id: "matematicas-key2-12",
      parte: "matematicas",
      numero: 12,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "En una escuela, 40% de los estudiantes participa en el taller de m\xFAsica, 35% en el de teatro y 20% en ambos talleres. Si se selecciona al azar a uno de los estudiantes, \xBFcu\xE1l es la probabilidad de que NO participe en m\xFAsica ni en teatro?",
      opciones: [
        {
          id: "A",
          texto: "0.05"
        },
        {
          id: "B",
          texto: "0.25"
        },
        {
          id: "C",
          texto: "0.45"
        },
        {
          id: "D",
          texto: "0.55"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** Probabilidad de un evento \xB7 **Capacidad que se mide:** determinar la probabilidad de un evento simple \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Paso 1. Los estudiantes que participan en m\xFAsica o en teatro (o en ambos) son la uni\xF3n de los dos grupos. Al sumar 40% + 35% se cuenta dos veces a quienes participan en ambos talleres, por eso se resta ese 20%:\n40% + 35% \u2013 20% = 55%.\nPaso 2. Los que NO participan en ninguno de los dos son el resto del total:\n100% \u2013 55% = 45%.\nPaso 3. Como probabilidad, 45% = 0.45.\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Con un diagrama de Venn de dos c\xEDrculos que se cruzan: en la intersecci\xF3n van 20%; solo m\xFAsica son 40% \u2013 20% = 20%; solo teatro son 35% \u2013 20% = 15%. Dentro de los c\xEDrculos hay 20% + 20% + 15% = 55%, y fuera quedan 100% \u2013 55% = 45%, es decir, 0.45.\n\n**Otro camino.** Imaginando 100 estudiantes: 20 participan en ambos talleres, 20 solo en m\xFAsica y 15 solo en teatro. Son 55 los que participan en alguno, as\xED que 45 no participan en ninguno y la probabilidad es 45/100 = 0.45.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 0.05: sum\xF3 los tres porcentajes (40% + 35% + 20% = 95%) como si el 20% fuera un grupo aparte, y le quit\xF3 ese total al 100%.\n- (B) 0.25: rest\xF3 de 100% solo el 40% y el 35% (75%) y olvid\xF3 que los que participan en ambos talleres est\xE1n contados dos veces; no quit\xF3 la intersecci\xF3n.\n- (D) 0.55: calcul\xF3 bien cu\xE1ntos participan en m\xFAsica, en teatro o en ambos (55%), pero esa es la probabilidad contraria; se detuvo antes de restarla de 100%."
    },
    "matematicas-key2-13": {
      id: "matematicas-key2-13",
      parte: "matematicas",
      numero: 13,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "En una cooperativa de panader\xEDa, cuatro socios descubrieron que pod\xEDan formarse en fila para recibir su pago de 24 formas diferentes. \xBFDe cu\xE1ntas formas diferentes, en total, se podr\xEDan formar 5 socios, uno detr\xE1s del otro?",
      opciones: [
        {
          id: "A",
          texto: "20"
        },
        {
          id: "B",
          texto: "120"
        },
        {
          id: "C",
          texto: "125"
        },
        {
          id: "D",
          texto: "144"
        }
      ],
      clave: "B",
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** T\xE9cnicas de conteo: combinaciones y permutaciones \xB7 **Capacidad que se mide:** aplicar los conceptos de contar, agrupar, notaci\xF3n cient\xEDfica y valor posicional \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Paso 1. Dato: con 4 socios hay 24 formas de ponerse en fila.\nPaso 2. Al agregar un quinto socio, este puede quedar en cualquiera de las 5 posiciones de la fila, y en cada caso los otros 4 se ordenan de las 24 formas conocidas. Entonces las formas se multiplican por 5:\n5 \xD7 24 = 120.\nPor consiguiente, la opci\xF3n correcta es la B.\n\n**Otro camino.** Con el patr\xF3n: con 3 socios son 6 formas y con 4 socios son 24 = 4 \xD7 6; cada vez que se agrega uno, se multiplica por el nuevo n\xFAmero de socios. Con 5 socios: 24 \xD7 5 = 120.\n\n**Otro camino.** Armando la fila lugar por lugar: el primer lugar lo puede ocupar cualquiera de los 5 socios, el segundo cualquiera de los 4 que quedan, y as\xED: 5 \xD7 4 \xD7 3 \xD7 2 \xD7 1 = 120.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 20: multiplic\xF3 los n\xFAmeros de socios (5 \xD7 4) y dej\xF3 de lado las 24 formas que ya conoc\xEDa.\n- (C) 125: multiplic\xF3 el 5 por s\xED mismo tres veces (5 \xD7 5 \xD7 5) en lugar de usar las 24 formas que ya conoc\xEDa.\n- (D) 144: cont\xF3 una posici\xF3n de m\xE1s y multiplic\xF3 24 por 6, como si hubiera 6 lugares donde poner al nuevo socio."
    },
    "matematicas-key2-14": {
      id: "matematicas-key2-14",
      parte: "matematicas",
      numero: 14,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l es el promedio de los factores primos de 78 ?",
      opciones: [
        {
          id: "A",
          texto: "2"
        },
        {
          id: "B",
          texto: "3"
        },
        {
          id: "C",
          texto: "6"
        },
        {
          id: "D",
          texto: "18"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** Medidas de tendencia central: media, mediana y moda \xB7 **Capacidad que se mide:** determinar medidas de tendencia central (media aritm\xE9tica o promedio, mediana y moda) \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Paso 1. Se descompone 78 en factores primos:\n78 \xF7 2 = 39\n39 \xF7 3 = 13\nY 13 ya es primo, as\xED que 78 = 2 \xB7 3 \xB7 13.\nPaso 2. El promedio es la suma de los factores dividida entre cu\xE1ntos son:\n(2 + 3 + 13) \xF7 3 = 18 \xF7 3 = 6.\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Probando que cada factor sea primo: 2, 3 y 13 solo se dividen entre 1 y entre s\xED mismos, y su producto 2 \xD7 3 \xD7 13 = 78 confirma que no falta ninguno. Luego se promedian como en el paso 2.\n\n**Otro camino.** Estimando: el promedio de tres n\xFAmeros queda entre el menor (2) y el mayor (13). Eso descarta 18; entre 2, 3 y 6 hay que calcular, porque 2 y 3 son factores y no promedios.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 2: tom\xF3 el menor de los factores primos en lugar de calcular el promedio.\n- (B) 3: tom\xF3 el factor que queda en medio de la lista (2, 3, 13), es decir, la mediana, sin sumar ni dividir.\n- (D) 18: sum\xF3 los factores (2 + 3 + 13 = 18) y se olvid\xF3 de dividir entre 3."
    },
    "matematicas-key2-15": {
      id: "matematicas-key2-15",
      parte: "matematicas",
      numero: 15,
      grupo: "matematicas-key2-g1",
      tipo: "opcion",
      enunciado: "La gr\xE1fica anterior representa la cantidad de bolas de cada color que hay en una bolsa. Si se saca una bola al azar, \xBFcu\xE1l es la probabilidad de que esta sea azul?",
      opciones: [
        {
          id: "A",
          texto: "0.2"
        },
        {
          id: "B",
          texto: "0.3"
        },
        {
          id: "C",
          texto: "0.4"
        },
        {
          id: "D",
          texto: "0.8"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-15.webp",
      descripcionFigura: "Diagrama de puntos con una cruz por cada bola, sobre una recta con cuatro colores: azul, 4 cruces; verde, 6; rojo, 3; amarillo, 7.",
      clave: "A",
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** Interpretaci\xF3n de tablas, gr\xE1ficas y figuras \xB7 **Capacidad que se mide:** determinar la probabilidad de un evento simple \xB7 **Habilidad:** Uso de diferentes representaciones\n\n**Soluci\xF3n.** Paso 1. Cada marca \xD7 es una bola. Se cuentan las de cada color: azul 4, verde 6, rojo 3 y amarillo 7.\nPaso 2. El total de bolas en la bolsa es:\n4 + 6 + 3 + 7 = 20.\nPaso 3. La probabilidad es los casos favorables entre los casos posibles:\n4/20 = 1/5 = 0.2.\nPor consiguiente, la opci\xF3n correcta es la A.\n\n**Otro camino.** Con una tabla de conteo: azul 4, verde 6, rojo 3, amarillo 7. La fila de azul representa 4 de 20, y como 20 se divide en 5 grupos de 4, la fracci\xF3n es 1/5 = 0.2.\n\n**Otro camino.** Pensando en porcentaje: 4 de 20 bolas es 4 \xD7 5 = 20 de cada 100, es decir, 20% = 0.2.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (B) 0.3: ley\xF3 la columna de al lado (verde, con 6 bolas) en vez de la azul y dividi\xF3 6/20.\n- (C) 0.4: tom\xF3 como total solo las bolas de las dos primeras columnas (4 + 6 = 10) y dividi\xF3 4/10, en lugar de contar todas las bolas.\n- (D) 0.8: calcul\xF3 la probabilidad de que la bola NO sea azul (16/20); respondi\xF3 por el evento contrario."
    },
    "matematicas-key2-16": {
      id: "matematicas-key2-16",
      parte: "matematicas",
      numero: 16,
      grupo: "matematicas-key2-g2",
      tipo: "opcion",
      enunciado: "En la gr\xE1fica anterior, \xBFcu\xE1l es la moda de la cantidad de libros le\xEDdos durante las vacaciones?",
      opciones: [
        {
          id: "A",
          texto: "0"
        },
        {
          id: "B",
          texto: "1"
        },
        {
          id: "C",
          texto: "4"
        },
        {
          id: "D",
          texto: "5"
        }
      ],
      clave: "B",
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** Medidas de tendencia central: media, mediana y moda \xB7 **Capacidad que se mide:** determinar medidas de tendencia central (media aritm\xE9tica o promedio, mediana y moda) \xB7 **Habilidad:** Uso de diferentes representaciones\n\n**Soluci\xF3n.** Paso 1. La moda es el dato que m\xE1s se repite. En la gr\xE1fica, la altura de cada barra dice cu\xE1ntos estudiantes leyeron esa cantidad de libros.\nPaso 2. La barra m\xE1s alta es la de 1 libro le\xEDdo, con 5 estudiantes; las dem\xE1s son 2, 4, 1, 0 y 3.\nPor consiguiente, la opci\xF3n correcta es la B.\n\n**Otro camino.** Con una lista de los datos: 1 se repite 5 veces, 2 se repite 2 veces, 3 se repite 4 veces, 4 una vez, 5 ninguna y 6 tres veces. El dato con m\xE1s repeticiones es 1.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 0: eligi\xF3 un valor que no tiene barra (nadie ley\xF3 0 libros en la gr\xE1fica) pensando en la menor frecuencia; la moda es la mayor.\n- (C) 4: ley\xF3 la altura de la barra de 3 libros (4 estudiantes) y la tom\xF3 como el dato; confundi\xF3 la frecuencia con el valor.\n- (D) 5: dio la altura de la barra m\xE1s alta, que es cu\xE1ntos estudiantes son, en vez de la cantidad de libros a la que corresponde esa barra."
    },
    "matematicas-key2-17": {
      id: "matematicas-key2-17",
      parte: "matematicas",
      numero: 17,
      grupo: "matematicas-key2-g2",
      tipo: "opcion",
      enunciado: "En la gr\xE1fica anterior, \xBFcu\xE1l es la mediana de la cantidad de libros le\xEDdos durante las vacaciones?",
      opciones: [
        {
          id: "A",
          texto: "1"
        },
        {
          id: "B",
          texto: "2.5"
        },
        {
          id: "C",
          texto: "3"
        },
        {
          id: "D",
          texto: "3.5"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** Medidas de tendencia central: media, mediana y moda \xB7 **Capacidad que se mide:** determinar medidas de tendencia central (media aritm\xE9tica o promedio, mediana y moda) \xB7 **Habilidad:** Uso de diferentes representaciones\n\n**Soluci\xF3n.** Paso 1. Se suman las alturas de las barras para saber cu\xE1ntos datos hay: 5 + 2 + 4 + 1 + 0 + 3 = 15 estudiantes.\nPaso 2. Con 15 datos ordenados, la mediana es el dato del medio, el 8.\xBA (7 quedan a cada lado).\nPaso 3. Se acumulan las frecuencias: con 1 libro hay 5 datos (del 1.\xBA al 5.\xBA); con 2 libros, 5 + 2 = 7 datos (6.\xBA y 7.\xBA); con 3 libros, 7 + 4 = 11 datos (del 8.\xBA al 11.\xBA). El 8.\xBA dato es 3.\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Escribiendo la lista ordenada: 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 4, 6, 6, 6. Tiene 15 datos y el que est\xE1 en la posici\xF3n 8 es 3.\n\n**Otro camino.** Tachando de los dos extremos: se quita un dato de cada lado, de a uno, hasta que queda uno solo. Al quitar 7 datos de cada lado, el que sobra es el primer 3 de la lista, es decir, 3.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 1: tom\xF3 el dato de la barra m\xE1s alta (la moda) y no la mediana.\n- (B) 2.5: promedi\xF3 2 y 3 como si la mediana estuviera entre ellos, sin ver que los datos son 15 y el del medio es el 8.\xBA.\n- (D) 3.5: promedi\xF3 el menor y el mayor valor del eje (1 y 6), o sea el centro del eje, sin tomar en cuenta cu\xE1ntos estudiantes hay en cada barra."
    },
    "matematicas-key2-18": {
      id: "matematicas-key2-18",
      parte: "matematicas",
      numero: 18,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Una empresa de transporte quiere saber la proporci\xF3n de las familias de cierto barrio que usan el autob\xFAs para ir al trabajo. Para ello, selecciona al azar 150 familias del barrio y les pregunta. \xBFCu\xE1l es la poblaci\xF3n del estudio?",
      opciones: [
        {
          id: "A",
          texto: "Las familias del pa\xEDs"
        },
        {
          id: "B",
          texto: "Las familias del barrio"
        },
        {
          id: "C",
          texto: "Las 150 familias seleccionadas"
        },
        {
          id: "D",
          texto: "Las familias del barrio que usan el autob\xFAs"
        }
      ],
      clave: "B",
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** Poblaci\xF3n y muestra \xB7 **Capacidad que se mide:** identificar la poblaci\xF3n y la muestra en un problema estad\xEDstico \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Paso 1. La poblaci\xF3n del estudio es el conjunto completo sobre el que se quiere saber algo. La empresa quiere la proporci\xF3n de las familias del barrio que usan el autob\xFAs, as\xED que la poblaci\xF3n son todas las familias del barrio.\nPaso 2. Las 150 familias que se escogen al azar son solo una muestra de esa poblaci\xF3n, y las familias que usan el autob\xFAs son la caracter\xEDstica que se mide, no el conjunto completo.\nPor consiguiente, la opci\xF3n correcta es la B.\n\n**Otro camino.** Probando cada opci\xF3n con la pregunta \xAB\xBFa qui\xE9nes se quiere generalizar el resultado?\xBB. El resultado vale para las familias del barrio completo, no para todo el pa\xEDs ni solo para las 150 que respondieron.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) Las familias del pa\xEDs: tom\xF3 un grupo m\xE1s grande de lo que estudia la empresa; el estudio es de un solo barrio.\n- (C) Las 150 familias seleccionadas: confundi\xF3 la poblaci\xF3n con la muestra; esas 150 familias solo sirven para estimar lo que pasa en todo el barrio.\n- (D) Las familias del barrio que usan el autob\xFAs: tom\xF3 como poblaci\xF3n a las familias que tienen la caracter\xEDstica que se mide; la proporci\xF3n se calcula sobre todas las familias del barrio, no solo sobre ellas."
    },
    "matematicas-key2-19": {
      id: "matematicas-key2-19",
      parte: "matematicas",
      numero: 19,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "En un examen de Ciencias, la media aritm\xE9tica de los puntos fue 62 con una desviaci\xF3n est\xE1ndar de 4. Si la puntuaci\xF3n de una estudiante est\xE1 a 3 desviaciones est\xE1ndar sobre la media aritm\xE9tica, \xBFqu\xE9 puntuaci\xF3n obtuvo esta estudiante?",
      opciones: [
        {
          id: "A",
          texto: "74"
        },
        {
          id: "B",
          texto: "65"
        },
        {
          id: "C",
          texto: "62"
        },
        {
          id: "D",
          texto: "50"
        }
      ],
      clave: "A",
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** Medidas de dispersi\xF3n \xB7 **Capacidad que se mide:** determinar medidas de tendencia central (media aritm\xE9tica o promedio, mediana y moda) \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Paso 1. Una desviaci\xF3n est\xE1ndar vale 4 puntos, as\xED que 3 desviaciones est\xE1ndar son:\n3 \xD7 4 = 12.\nPaso 2. Como la puntuaci\xF3n est\xE1 sobre la media, se suma ese valor a la media:\n62 + 12 = 74.\nPor consiguiente, la opci\xF3n correcta es la A.\n\n**Otro camino.** Con una recta num\xE9rica centrada en la media: 62, y cada salto de 4 puntos hacia la derecha es una desviaci\xF3n est\xE1ndar. Tres saltos: 66, 70, 74.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (B) 65: sum\xF3 el 3 a la media (62 + 3) en vez de multiplicar 3 por la desviaci\xF3n est\xE1ndar, y se detuvo.\n- (C) 62: respondi\xF3 con la media aritm\xE9tica, que es un dato del enunciado, sin usar las desviaciones.\n- (D) 50: rest\xF3 las 3 desviaciones est\xE1ndar de la media (62 \u2013 12); la puntuaci\xF3n est\xE1 sobre la media, no debajo."
    },
    "matematicas-key2-20": {
      id: "matematicas-key2-20",
      parte: "matematicas",
      numero: 20,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "En la figura anterior se muestra un diagrama de tallo y hoja de las puntuaciones de un examen de un m\xE1ximo de 40 puntos para optar por una beca. \xBFCu\xE1ntos estudiantes tienen la oportunidad de recibirla si se requiere obtener al menos un 60% del examen?",
      opciones: [
        {
          id: "A",
          texto: "3"
        },
        {
          id: "B",
          texto: "7"
        },
        {
          id: "C",
          texto: "8"
        },
        {
          id: "D",
          texto: "11"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-20.webp",
      descripcionFigura: "Diagrama de tallo y hoja. Tallo 0: sin hojas. Tallo 1: 1, 2, 2, 4, 5, 8. Tallo 2: 0, 1, 2, 3, 5, 6, 8, 9. Tallo 3: 1, 5, 8. Tallo 4: sin hojas.",
      clave: "B",
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** Interpretaci\xF3n de tablas, gr\xE1ficas y figuras \xB7 **Capacidad que se mide:** leer e interpretar tablas y gr\xE1ficas de datos \xB7 **Habilidad:** Uso de diferentes representaciones\n\n**Soluci\xF3n.** Paso 1. Se calcula la puntuaci\xF3n m\xEDnima: 60% de 40 es\n40 \xD7 6/10 = 24 puntos.\nPaso 2. Se buscan las hojas que corresponden a 24 o m\xE1s. En la fila del tallo 2 las puntuaciones son 20, 21, 22, 23, 25, 26, 28 y 29: las que llegan a 24 son 25, 26, 28 y 29, o sea 4. En la fila del tallo 3 hay 3 puntuaciones (31, 35 y 38) y todas pasan de 24.\nPaso 3. Total: 4 + 3 = 7 estudiantes.\nPor consiguiente, la opci\xF3n correcta es la B.\n\n**Otro camino.** Escribiendo la lista de las puntuaciones desde la mayor: 38, 35, 31, 29, 28, 26, 25 y la siguiente es 23, que ya no llega a 24. Son 7.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 3: cont\xF3 solo los estudiantes de la fila 3 (31, 35 y 38) y no revis\xF3 la fila 2, donde tambi\xE9n hay puntuaciones desde 24.\n- (C) 8: cont\xF3 los 8 estudiantes de la fila del tallo 2 completa, sin separar los que no llegan a 24, y no tom\xF3 en cuenta la fila 3.\n- (D) 11: sum\xF3 las dos filas completas (8 + 3) sin aplicar el corte de 24 puntos; cont\xF3 estudiantes que no llegan al 60%."
    },
    "matematicas-key2-21": {
      id: "matematicas-key2-21",
      parte: "matematicas",
      numero: 21,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l de las siguientes opciones es una soluci\xF3n de la ecuaci\xF3n $4x^2 + 12 = 156$ ?",
      opciones: [
        {
          id: "A",
          texto: "6"
        },
        {
          id: "B",
          texto: "12"
        },
        {
          id: "C",
          texto: "18"
        },
        {
          id: "D",
          texto: "36"
        }
      ],
      clave: "A",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Ecuaciones cuadr\xE1ticas, racionales y con radicales \xB7 **Capacidad que se mide:** resolver ecuaciones cuadr\xE1ticas, con radicales, y con valor absoluto \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Se despeja la parte con $x$. Primero se resta 12 en los dos lados: $4x^2 = 156 - 12 = 144$. Luego se divide entre 4: $x^2 = 144 \\div 4 = 36$. Ahora se busca un n\xFAmero cuyo cuadrado sea 36: $\\sqrt{36} = 6$. Por consiguiente, la opci\xF3n correcta es la A.\n\n**Otro camino.** Probar las opciones: con $x = 6$ se tiene $4 \\cdot 36 + 12 = 144 + 12 = 156$, que es lo que pide la ecuaci\xF3n. Con $x = 12$ ya se obtiene $4 \\cdot 144 + 12$, que es much\xEDsimo mayor que 156.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (B) 12: Obtuvo 144 y sac\xF3 la ra\xEDz cuadrada enseguida ($\\sqrt{144} = 12$), pero olvid\xF3 dividir entre 4 antes de sacar la ra\xEDz.\n- (C) 18: Lleg\xF3 a 36 y, en lugar de sacar la ra\xEDz cuadrada, lo dividi\xF3 entre 2 para \xABdeshacer\xBB el cuadrado ($36 \\div 2 = 18$).\n- (D) 36: Se detuvo en $x^2 = 36$ y tom\xF3 ese valor como si fuera $x$, sin sacar la ra\xEDz."
    },
    "matematicas-key2-22": {
      id: "matematicas-key2-22",
      parte: "matematicas",
      numero: 22,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Luis comienza un recorrido en la parada $P$, cuya localizaci\xF3n se muestra en la figura anterior. Luego se mueve a la parada $Q$, que est\xE1 5 kil\xF3metros al sur. Para terminar, se mueve 4 kil\xF3metros al este. Si cada unidad del plano representa 1 kil\xF3metro, \xBFcu\xE1les son las coordenadas de Luis al finalizar el recorrido?",
      opciones: [
        {
          id: "A",
          texto: "(\u20132, \u20132)"
        },
        {
          id: "B",
          texto: "(\u20132, 2)"
        },
        {
          id: "C",
          texto: "(2, 2)"
        },
        {
          id: "D",
          texto: "(2, \u20132)"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-22.webp",
      descripcionFigura: "Plano cartesiano con cuadr\xEDcula, ejes x e y de \u22125 a 5. El punto P est\xE1 en (\u22122, 3).",
      clave: "D",
      retroalimentacion: "**\xC1rea:** \xC1lgebra (con conexi\xF3n a Geometr\xEDa) \xB7 **Tema:** Coordenadas cartesianas \xB7 **Capacidad que se mide:** identificar transformaciones geom\xE9tricas (traslaci\xF3n, ampliaci\xF3n, reducci\xF3n, reflexi\xF3n y rotaci\xF3n) \xB7 **Habilidad:** Sentido espacial\n\n**Soluci\xF3n.** Cada unidad del plano vale 1 kil\xF3metro. En la figura, la parada $P$ est\xE1 en $(\u20132, 3)$. Al ir 5 kil\xF3metros al sur, la coordenada $y$ baja y la $x$ no cambia: $y = 3 - 5 = \u20132$, as\xED que $Q = (\u20132, \u20132)$. Al ir 4 kil\xF3metros al este, la coordenada $x$ sube y la $y$ no cambia: $x = \u20132 + 4 = 2$. Luis termina en $(2, \u20132)$. Por consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Dibujar el recorrido sobre la cuadr\xEDcula: desde $P$ bajar 5 cuadritos hasta $y = \u20132$ y avanzar 4 cuadritos a la derecha hasta $x = 2$. El punto de llegada se lee directamente.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) (\u20132, \u20132): Baj\xF3 los 5 kil\xF3metros al sur y se detuvo en $Q$ $(\u20132, \u20132)$; olvid\xF3 el desplazamiento de 4 kil\xF3metros al este.\n- (B) (\u20132, 2): Invirti\xF3 el signo de las dos coordenadas del punto de llegada: se confundi\xF3 con el sentido de los dos movimientos.\n- (C) (2, 2): Calcul\xF3 bien la $x$ pero escribi\xF3 la $y$ con el signo contrario: bajar hasta debajo del eje $x$ da una coordenada negativa, no positiva."
    },
    "matematicas-key2-23": {
      id: "matematicas-key2-23",
      parte: "matematicas",
      numero: 23,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "La frase \u201Ccuatro menos que el triple de un n\xFAmero $n$\u201D se traduce algebraicamente como",
      opciones: [
        {
          id: "A",
          texto: "$4 - n^3$"
        },
        {
          id: "B",
          texto: "$3n - 4$"
        },
        {
          id: "C",
          texto: "$n^3 - 4$"
        },
        {
          id: "D",
          texto: "$4 - 3n$"
        }
      ],
      clave: "B",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Expresiones algebraicas: simplificaci\xF3n, evaluaci\xF3n, factorizaci\xF3n \xB7 **Capacidad que se mide:** evaluar y simplificar expresiones algebraicas \xB7 **Habilidad:** Uso de diferentes representaciones\n\n**Soluci\xF3n.** La frase se arma por partes. \xABEl triple de un n\xFAmero $n$\xBB es $3n$. \xABCuatro menos que\xBB eso significa que a ese resultado se le quitan 4: $3n - 4$. En \xABa menos que b\xBB el orden se invierte: se escribe $b - a$. Por consiguiente, la opci\xF3n correcta es la B.\n\n**Otro camino.** Poner un valor: si $n = 5$, el triple es 15 y cuatro menos que 15 es 11. La opci\xF3n que da 11 con $n = 5$ es $3n - 4 = 15 - 4 = 11$; las otras dan $-121$, $121$ y $-11$ (con $4 - n^3$, $n^3 - 4$ y $4 - 3n$).\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) $4 - n^3$: Entendi\xF3 \xABtriple\xBB como $n^3$ y adem\xE1s escribi\xF3 la resta al rev\xE9s, 4 menos el n\xFAmero.\n- (C) $n^3 - 4$: Entendi\xF3 \xABtriple\xBB como $n$ elevado a 3, aunque orden\xF3 bien la resta.\n- (D) $4 - 3n$: Escribi\xF3 bien el triple, $3n$, pero ley\xF3 \xABcuatro menos que\xBB como $4 - 3n$, es decir, rest\xF3 en el orden en que aparecen las palabras."
    },
    "matematicas-key2-24": {
      id: "matematicas-key2-24",
      parte: "matematicas",
      numero: 24,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "El dominio de la funci\xF3n $f\\,(x) = 1 + \\sqrt{x - 4}$ es",
      opciones: [
        {
          id: "A",
          texto: "[\u20134, \u221E)"
        },
        {
          id: "B",
          texto: "[0, \u221E)"
        },
        {
          id: "C",
          texto: "[1, \u221E)"
        },
        {
          id: "D",
          texto: "[4, \u221E)"
        }
      ],
      clave: "D",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Funciones: dominio, campo de valores, evaluaci\xF3n, gr\xE1ficas \xB7 **Capacidad que se mide:** identificar gr\xE1ficamente las propiedades de las funciones \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Una ra\xEDz cuadrada solo est\xE1 definida cuando lo que hay dentro no es negativo. Dentro est\xE1 $x - 4$, as\xED que debe cumplirse $x - 4 \\ge 0$, lo que da $x \\ge 4$. El 1 que se suma afuera no pone ninguna restricci\xF3n. El dominio es $[4, \\infty)$. Por consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Probar valores: con $x = 4$ queda $1 + \\sqrt{0} = 1$, que s\xED existe; con $x = 3$ queda $\\sqrt{-1}$, que no existe. Por eso 4 es el primer valor permitido y el dominio empieza ah\xED.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) [\u20134, \u221E): Resolvi\xF3 $x + 4 \\ge 0$ en lugar de $x - 4 \\ge 0$: pas\xF3 el 4 al otro lado con el signo equivocado.\n- (B) [0, \u221E): Pens\xF3 que toda ra\xEDz pide $x \\ge 0$ y no tom\xF3 en cuenta que dentro de la ra\xEDz est\xE1 $x - 4$.\n- (C) [1, \u221E): Dio los valores que toma la funci\xF3n ($f(x) \\ge 1$), que es el campo de valores, en lugar de las $x$ permitidas."
    },
    "matematicas-key2-25": {
      id: "matematicas-key2-25",
      parte: "matematicas",
      numero: 25,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Si $f\\,(x) = 2x^2 + 3x - 5$, \xBFcu\xE1nto es $f\\,(4)$ ?",
      opciones: [
        {
          id: "A",
          texto: "23"
        },
        {
          id: "B",
          texto: "30"
        },
        {
          id: "C",
          texto: "39"
        },
        {
          id: "D",
          texto: "49"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Funciones: dominio, campo de valores, evaluaci\xF3n, gr\xE1ficas \xB7 **Capacidad que se mide:** evaluar y simplificar expresiones algebraicas \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Se sustituye $x = 4$ en la funci\xF3n: $f(4) = 2 \\cdot 4^2 + 3 \\cdot 4 - 5$. Primero la potencia: $4^2 = 16$. Luego los productos: $2 \\cdot 16 = 32$ y $3 \\cdot 4 = 12$. Por \xFAltimo: $32 + 12 - 5 = 39$. Por consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Factorizar antes de sustituir: $2x^2 + 3x - 5 = (2x + 5)(x - 1)$. Entonces $f(4) = (2 \\cdot 4 + 5)(4 - 1) = 13 \\cdot 3 = 39$.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 23: Calcul\xF3 $4^2$ como $4 \\cdot 2 = 8$ y obtuvo $2 \\cdot 8 + 12 - 5 = 23$.\n- (B) 30: En el t\xE9rmino $3x$ us\xF3 solo el 3, sin multiplicarlo por 4: $32 + 3 - 5 = 30$.\n- (D) 49: Sum\xF3 el 5 en lugar de restarlo: $32 + 12 + 5 = 49$."
    },
    "matematicas-key2-26": {
      id: "matematicas-key2-26",
      parte: "matematicas",
      numero: 26,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "La figura anterior muestra la soluci\xF3n gr\xE1fica de",
      opciones: [
        {
          id: "A",
          texto: "$x - 1 < 0$"
        },
        {
          id: "B",
          texto: "$x - 1 > 0$"
        },
        {
          id: "C",
          texto: "$x + 1 > 0$"
        },
        {
          id: "D",
          texto: "$x + 1 < 0$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-26.webp",
      descripcionFigura: "Recta num\xE9rica con marcas en los enteros de \u22124 a 4. Hay un c\xEDrculo abierto (sin rellenar) en \u22121 y, desde \xE9l, una flecha gruesa que va hacia la izquierda.",
      clave: "D",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Inecuaciones lineales en una variable \xB7 **Capacidad que se mide:** resolver ecuaciones y desigualdades de primer grado en una variable \xB7 **Habilidad:** Uso de diferentes representaciones\n\n**Soluci\xF3n.** En la figura el c\xEDrculo est\xE1 vac\xEDo en $-1$ y la flecha va hacia la izquierda. Vac\xEDo significa que el $-1$ no se incluye, y hacia la izquierda significa \xABmenor que\xBB: $x < -1$. Para llevarlo a la forma de las opciones se suma 1 en los dos lados: $x + 1 < 0$. Por consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Probar puntos: un n\xFAmero del rayo, como $x = -3$, debe cumplir la desigualdad, y uno fuera, como $x = 0$, no. Con $x + 1 < 0$: $-2 < 0$ es cierto y $1 < 0$ es falso. Las otras opciones fallan con alguno de los dos puntos.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) $x - 1 < 0$: Ley\xF3 el $-1$ como 1 y escribi\xF3 $x - 1 < 0$, que corresponde a $x < 1$.\n- (B) $x - 1 > 0$: Cambi\xF3 a la vez el signo del n\xFAmero y el sentido de la desigualdad: $x - 1 > 0$ corresponde a $x > 1$.\n- (C) $x + 1 > 0$: Escribi\xF3 bien el n\xFAmero, pero con el sentido al rev\xE9s: $x + 1 > 0$ corresponde a $x > -1$, una flecha hacia la derecha."
    },
    "matematicas-key2-27": {
      id: "matematicas-key2-27",
      parte: "matematicas",
      numero: 27,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Andr\xE9s arma un rompecabezas de 100 piezas: el primer d\xEDa coloca 9 piezas y en cada uno de los d\xEDas siguientes coloca 4 piezas solamente. \xBFCu\xE1ntos d\xEDas necesita para completarlo?",
      opciones: [
        {
          id: "A",
          texto: "24"
        },
        {
          id: "B",
          texto: "23"
        },
        {
          id: "C",
          texto: "22"
        },
        {
          id: "D",
          texto: "21"
        }
      ],
      clave: "A",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Patrones algebraicos \xB7 **Capacidad que se mide:** hallar el t\xE9rmino que falta en una sucesi\xF3n \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Despu\xE9s del primer d\xEDa faltan $100 - 9 = 91$ piezas. Cada d\xEDa siguiente se colocan 4: $91 \\div 4 = 22$ y sobran 3. En 22 d\xEDas se colocan 88 piezas y todav\xEDa faltan 3, as\xED que hace falta un d\xEDa m\xE1s: 23 d\xEDas. Con el primer d\xEDa: $1 + 23 = 24$. Por consiguiente, la opci\xF3n correcta es la A.\n\n**Otro camino.** Con una desigualdad: $9 + 4(d - 1) \\ge 100$, de donde $4(d - 1) \\ge 91$ y $d - 1 \\ge 22.75$. Como $d$ debe ser entero, $d = 24$.\n\n**Otro camino.** Probar d\xEDas: al terminar el d\xEDa 23 lleva $9 + 4 \\cdot 22 = 97$ piezas, todav\xEDa no; al terminar el d\xEDa 24 lleva 101, ya complet\xF3.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (B) 23: Cont\xF3 el primer d\xEDa y los 22 d\xEDas del cociente, pero ignor\xF3 el d\xEDa extra que se necesita para las 3 piezas que sobran.\n- (C) 22: Se qued\xF3 con el cociente 22 de la divisi\xF3n, sin contar el primer d\xEDa ni el d\xEDa del resto.\n- (D) 21: Al cociente 22 le rest\xF3 1 pensando que el primer d\xEDa ya estaba incluido, cuando el cociente solo cuenta los d\xEDas de 4 piezas."
    },
    "matematicas-key2-28": {
      id: "matematicas-key2-28",
      parte: "matematicas",
      numero: 28,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Si $3x = \\dfrac{2}{5}y$, entonces $2y =$",
      opciones: [
        {
          id: "A",
          texto: "$\\dfrac{3}{5}x$"
        },
        {
          id: "B",
          texto: "$6x$"
        },
        {
          id: "C",
          texto: "$15x$"
        },
        {
          id: "D",
          texto: "$30x$"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Ecuaciones lineales en una variable \xB7 **Capacidad que se mide:** evaluar y simplificar expresiones algebraicas \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Se busca $2y$. En $3x = \\dfrac{2}{5}y$ se multiplican los dos lados por 5 para quitar el denominador: $5 \\cdot 3x = 2y$, es decir, $15x = 2y$. Por consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Dar un valor a $x$: con $x = 2$, $3x = 6 = \\dfrac{2}{5}y$, as\xED que $y = 15$ y $2y = 30$. Entre las opciones, solo $15x$ da 30 cuando $x = 2$.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) $\\dfrac{3}{5}x$: Dividi\xF3 entre 5 en lugar de multiplicar, y obtuvo $\\dfrac{3}{5}x$.\n- (B) $6x$: Multiplic\xF3 el 3 por el 2 del numerador, $3 \\cdot 2 = 6$, en vez de multiplicar por el denominador 5.\n- (D) $30x$: Multiplic\xF3 por 5 y despu\xE9s otra vez por 2, como si hubiera que multiplicar de nuevo para obtener $2y$: $3 \\cdot 5 \\cdot 2 = 30$."
    },
    "matematicas-key2-29": {
      id: "matematicas-key2-29",
      parte: "matematicas",
      numero: 29,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Suponga que $m$ y $n$ var\xEDan inversamente, esto es, el producto entre $m$ y $n$ es constante. Adem\xE1s, cuando $n = 9$, entonces $m = 6$. \xBFCu\xE1l es el valor de $n$ cuando $m = 18$ ?",
      opciones: [
        {
          id: "A",
          texto: "3"
        },
        {
          id: "B",
          texto: "12"
        },
        {
          id: "C",
          texto: "27"
        },
        {
          id: "D",
          texto: "54"
        }
      ],
      clave: "A",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Variaci\xF3n \xB7 **Capacidad que se mide:** resolver ecuaciones y desigualdades de primer grado en una variable \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Si $m$ y $n$ var\xEDan inversamente, su producto es constante. Con $n = 9$ y $m = 6$: $mn = 9 \\cdot 6 = 54$. Cuando $m = 18$: $18n = 54$, de donde $n = 54 \\div 18 = 3$. Por consiguiente, la opci\xF3n correcta es la A.\n\n**Otro camino.** Razonar con el cambio: $m$ pas\xF3 de 6 a 18, es decir, se triplic\xF3. En una variaci\xF3n inversa, $n$ queda dividido entre 3: $9 \\div 3 = 3$.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (B) 12: Arm\xF3 una proporci\xF3n con los papeles de $m$ y $n$ cambiados ($6 \\cdot 18 \\div 9 = 12$) y no us\xF3 el producto constante.\n- (C) 27: Trat\xF3 la relaci\xF3n como directa: si $m$ se triplica, tambi\xE9n $n$ ($9 \\cdot 3 = 27$).\n- (D) 54: Se detuvo en el producto $9 \\cdot 6 = 54$, que es la constante, y no lo dividi\xF3 entre 18."
    },
    "matematicas-key2-30": {
      id: "matematicas-key2-30",
      parte: "matematicas",
      numero: 30,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Una cooperativa recolect\xF3 24,000 libras de caf\xE9 en dos fincas. La finca II produjo 1,500 libras m\xE1s que la finca I. \xBFCu\xE1ntas libras recolect\xF3 la finca I?",
      opciones: [
        {
          id: "A",
          texto: "25,500"
        },
        {
          id: "B",
          texto: "22,500"
        },
        {
          id: "C",
          texto: "12,750"
        },
        {
          id: "D",
          texto: "11,250"
        }
      ],
      clave: "D",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Sistemas de ecuaciones \xB7 **Capacidad que se mide:** resolver sistemas de dos ecuaciones lineales en dos variables y reconocer la representaci\xF3n gr\xE1fica de su conjunto soluci\xF3n \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Sea $x$ lo que recolect\xF3 la finca I; la finca II recolect\xF3 $x + 1{,}500$. Entre las dos: $x + (x + 1{,}500) = 24{,}000$, es decir, $2x = 24{,}000 - 1{,}500 = 22{,}500$. Entonces $x = 22{,}500 \\div 2 = 11{,}250$. Por consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Probar las opciones: si la finca I produjo 11,250, la II produjo $11{,}250 + 1{,}500 = 12{,}750$ y entre las dos $24{,}000$, que es el total.\n\n**Otro camino.** Quitar la diferencia: si se descuentan las 1,500 libras extra, quedan 22,500 que se reparten por igual, 11,250 para cada finca; la finca I tiene esa cantidad.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 25,500: Sum\xF3 las 1,500 libras al total en lugar de restarlas: $24{,}000 + 1{,}500 = 25{,}500$.\n- (B) 22,500: Rest\xF3 las 1,500 libras al total, pero no dividi\xF3 entre 2 para repartir lo que queda entre las dos fincas.\n- (C) 12,750: Hall\xF3 la producci\xF3n de la finca II (le sum\xF3 1,500 a la de la I) y contest\xF3 con ella, aunque se preguntaba por la finca I."
    },
    "matematicas-key2-31": {
      id: "matematicas-key2-31",
      parte: "matematicas",
      numero: 31,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Si $f\\,(x) = \\dfrac{1}{2}x + 3$ y $x$ aumenta 8 unidades, \xBFcu\xE1ntas unidades aumenta $f\\,(x)$ ?",
      opciones: [
        {
          id: "A",
          texto: "4"
        },
        {
          id: "B",
          texto: "7"
        },
        {
          id: "C",
          texto: "8"
        },
        {
          id: "D",
          texto: "11"
        }
      ],
      clave: "A",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Relaciones de cambio \xB7 **Capacidad que se mide:** identificar gr\xE1ficamente las propiedades de las funciones \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** La pendiente de $f(x) = \\dfrac{1}{2}x + 3$ es $\\dfrac{1}{2}$: por cada unidad que aumenta $x$, $f(x)$ aumenta $\\dfrac{1}{2}$. Si $x$ aumenta 8 unidades, $f(x)$ aumenta $\\dfrac{1}{2} \\cdot 8 = 4$. Por consiguiente, la opci\xF3n correcta es la A.\n\n**Otro camino.** Comparar dos valores: $f(0) = 3$ y $f(8) = \\dfrac{1}{2} \\cdot 8 + 3 = 7$. El aumento es $7 - 3 = 4$.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (B) 7: Calcul\xF3 el valor de la funci\xF3n, $f(8) = 7$, en vez de cu\xE1nto aument\xF3.\n- (C) 8: Contest\xF3 con el aumento de $x$, que ya estaba en el enunciado, no el de $f(x)$.\n- (D) 11: Sum\xF3 el 3 al aumento de $x$ ($8 + 3 = 11$), como si el t\xE9rmino independiente tambi\xE9n cambiara."
    },
    "matematicas-key2-32": {
      id: "matematicas-key2-32",
      parte: "matematicas",
      numero: 32,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "\xBFCu\xE1l es el valor de $k$ de manera que la ecuaci\xF3n $2 + 3\\left(\\dfrac{x+5}{x-1}\\right) = k$ tenga la misma soluci\xF3n que $\\dfrac{x+5}{x-1} = 4$ ?",
      opciones: [
        {
          id: "A",
          texto: "4"
        },
        {
          id: "B",
          texto: "11"
        },
        {
          id: "C",
          texto: "14"
        },
        {
          id: "D",
          texto: "20"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Ecuaciones cuadr\xE1ticas, racionales y con radicales \xB7 **Capacidad que se mide:** evaluar y simplificar expresiones algebraicas \xB7 **Habilidad:** Razonamiento inductivo y deductivo en problemas no rutinarios\n\n**Soluci\xF3n.** No hace falta hallar $x$. La ecuaci\xF3n $\\dfrac{x+5}{x-1} = 4$ dice que la fracci\xF3n completa vale 4. Esa misma fracci\xF3n aparece en la otra ecuaci\xF3n, as\xED que se sustituye por 4: $k = 2 + 3 \\cdot 4$. Primero se multiplica, $3 \\cdot 4 = 12$, y luego se suma, $2 + 12 = 14$. Por consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Resolver con $x$: de $\\dfrac{x+5}{x-1} = 4$ sale $x + 5 = 4x - 4$, es decir $9 = 3x$ y $x = 3$. Al sustituir $x = 3$ en la otra ecuaci\xF3n, la fracci\xF3n vale $\\dfrac{8}{2} = 4$ y $k = 2 + 3 \\cdot 4 = 14$. Es m\xE1s largo, pero da lo mismo.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 4: Copi\xF3 el 4 que aparece en la segunda ecuaci\xF3n y lo tom\xF3 como el valor de $k$, sin sustituirlo en la expresi\xF3n $2 + 3(\\ldots)$.\n- (B) 11: Despej\xF3 $x = 3$ y lo puso en lugar de la fracci\xF3n ($2 + 3 \\cdot 3 = 11$), cuando lo que vale 3 es $x$ y la fracci\xF3n vale 4.\n- (D) 20: Sum\xF3 primero ($2 + 3 = 5$) y despu\xE9s multiplic\xF3 por 4, sin respetar que la multiplicaci\xF3n se hace antes que la suma."
    },
    "matematicas-key2-33": {
      id: "matematicas-key2-33",
      parte: "matematicas",
      numero: 33,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Si para cierto valor de $a$ la soluci\xF3n de la ecuaci\xF3n $\\sqrt{x} + a\\sqrt{x + 7} = 7$ es $x = 9$, entonces para ese mismo valor de $a$, \xBFcu\xE1l es la soluci\xF3n de $a\\sqrt{x - 6} = 1$ ?",
      opciones: [
        {
          id: "A",
          texto: "\u20135"
        },
        {
          id: "B",
          texto: "3"
        },
        {
          id: "C",
          texto: "5"
        },
        {
          id: "D",
          texto: "7"
        }
      ],
      clave: "D",
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Ecuaciones cuadr\xE1ticas, racionales y con radicales \xB7 **Capacidad que se mide:** resolver ecuaciones cuadr\xE1ticas, con radicales, y con valor absoluto \xB7 **Habilidad:** Razonamiento inductivo y deductivo en problemas no rutinarios\n\n**Soluci\xF3n.** Primero hay que hallar $a$. Como $x = 9$ es soluci\xF3n de la primera ecuaci\xF3n: $\\sqrt{9} + a\\sqrt{9 + 7} = 7$, o sea $3 + 4a = 7$. Entonces $4a = 4$ y $a = 1$. Ahora la segunda ecuaci\xF3n es $\\sqrt{x - 6} = 1$. Se eleva al cuadrado: $x - 6 = 1$, as\xED que $x = 7$. Por consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Descartar con el dominio: para que exista $\\sqrt{x - 6}$ se necesita $x \\ge 6$. De las opciones, $-5$, $3$ y $5$ no lo cumplen, y solo queda 7. Se comprueba con $a = 1$: $\\sqrt{7 - 6} = 1$.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) \u20135: Pas\xF3 el 6 con signo equivocado: de $x - 6 = 1$ escribi\xF3 $x = 1 - 6 = -5$.\n- (B) 3: Rest\xF3 el 6 al 9 de la primera ecuaci\xF3n ($9 - 6 = 3$), como si la soluci\xF3n de la segunda ecuaci\xF3n fuera la misma $x$; as\xED no us\xF3 $a$.\n- (C) 5: Pas\xF3 el 6 al otro lado al rev\xE9s: escribi\xF3 $x = 6 - 1 = 5$."
    },
    "matematicas-key2-34": {
      id: "matematicas-key2-34",
      parte: "matematicas",
      numero: 34,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Halle la medida del lado $x$ del tri\xE1ngulo que se muestra en la figura anterior.",
      opciones: [
        {
          id: "A",
          texto: "$16\\sqrt{2}$"
        },
        {
          id: "B",
          texto: "$16\\sqrt{3}$"
        },
        {
          id: "C",
          texto: "$8\\sqrt{2}$"
        },
        {
          id: "D",
          texto: "$4\\sqrt{2}$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-34.webp",
      descripcionFigura: "Tri\xE1ngulo rect\xE1ngulo con el \xE1ngulo recto abajo. Un cateto mide 16, el lado de arriba (la hipotenusa) est\xE1 rotulado x y el \xE1ngulo de la derecha mide 45\xB0.",
      clave: "A",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** Teorema de Pit\xE1goras \xB7 **Capacidad que se mide:** aplicar el Teorema de Pit\xE1goras \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** El tri\xE1ngulo tiene un \xE1ngulo recto y un \xE1ngulo de 45\xB0, as\xED que el tercer \xE1ngulo tambi\xE9n mide 45\xB0 y es is\xF3sceles: los dos catetos miden 16.\nPaso 1. Se aplica el teorema de Pit\xE1goras: x\xB2 = 16\xB2 + 16\xB2.\nPaso 2. 16\xB2 = 256, as\xED que x\xB2 = 256 + 256 = 512.\nPaso 3. 512 = 256 \xB7 2, entonces x = \u221A512 = 16\u221A2.\nPor consiguiente, la opci\xF3n correcta es la A.\n\n**Otro camino.** En un tri\xE1ngulo 45\xB0-45\xB0-90\xB0 la hipotenusa es \u221A2 veces el cateto (hoja de f\xF3rmulas: s, s, \u221A2 s). Con s = 16, x = 16\u221A2.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (B) $16\\sqrt{3}$: Us\xF3 la raz\xF3n del tri\xE1ngulo 30\xB0-60\xB0-90\xB0 (\u221A3) en lugar de la del 45\xB0-45\xB0-90\xB0.\n- (C) $8\\sqrt{2}$: Dividi\xF3 el cateto entre \u221A2 en vez de multiplicar: tom\xF3 la hipotenusa como si fuera menor que el cateto, cuando es el lado m\xE1s largo.\n- (D) $4\\sqrt{2}$: Sac\xF3 la ra\xEDz de 16 por separado (4) y la multiplic\xF3 por \u221A2, como si la ra\xEDz del producto se aplicara solo a uno de los factores."
    },
    "matematicas-key2-35": {
      id: "matematicas-key2-35",
      parte: "matematicas",
      numero: 35,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "En la figura anterior, $\\overline{MN} \\cong \\overline{PQ}$. \xBFCu\xE1l es la medida, en grados, del arco $MN$ ?",
      opciones: [
        {
          id: "A",
          texto: "160"
        },
        {
          id: "B",
          texto: "140"
        },
        {
          id: "C",
          texto: "80"
        },
        {
          id: "D",
          texto: "20"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-35.webp",
      descripcionFigura: "C\xEDrculo con las cuerdas MN, a la izquierda, y PQ, a la derecha, cada una con una marca de congruencia. El arco MN est\xE1 rotulado 7x \u2212 60 y el arco PQ, 4x.",
      clave: "C",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa (con conexi\xF3n a \xC1lgebra) \xB7 **Tema:** C\xEDrculos y pol\xEDgonos \xB7 **Capacidad que se mide:** determinar longitud, medida de \xE1ngulos, capacidad, per\xEDmetro, \xE1rea y volumen \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Cuerdas congruentes subtienden arcos congruentes, as\xED que los arcos MN y PQ miden lo mismo.\nPaso 1. Se igualan las medidas de los arcos: 7x \u2212 60 = 4x.\nPaso 2. 7x \u2212 4x = 60, entonces 3x = 60 y x = 20.\nPaso 3. El arco MN mide 7 \xB7 20 \u2212 60 = 140 \u2212 60 = 80 (el arco PQ mide 4 \xB7 20 = 80).\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Probar las opciones: si el arco MN mide 80, entonces 4x = 80 y x = 20; con ese valor 7x \u2212 60 = 80, as\xED que los dos arcos coinciden. Con 140 o con 20 no coinciden.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 160: Sum\xF3 las medidas de los dos arcos (80 + 80) en vez de dar solo el arco MN.\n- (B) 140: Se detuvo en 7x = 140 y olvid\xF3 restar los 60.\n- (D) 20: Se detuvo en x = 20 y contest\xF3 el valor de x, no la medida del arco."
    },
    "matematicas-key2-36": {
      id: "matematicas-key2-36",
      parte: "matematicas",
      numero: 36,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Si dos \xE1ngulos son complementarios y sus medidas, en grados, son $x$ y $x$ \u2013 26, \xBFcu\xE1l es el valor de $x$ ?",
      opciones: [
        {
          id: "A",
          texto: "116"
        },
        {
          id: "B",
          texto: "114"
        },
        {
          id: "C",
          texto: "103"
        },
        {
          id: "D",
          texto: "58"
        }
      ],
      clave: "D",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa (con conexi\xF3n a \xC1lgebra) \xB7 **Tema:** Rectas y \xE1ngulos \xB7 **Capacidad que se mide:** determinar longitud, medida de \xE1ngulos, capacidad, per\xEDmetro, \xE1rea y volumen \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Dos \xE1ngulos complementarios suman 90\xB0.\nPaso 1. Se plantea x + (x \u2212 26) = 90.\nPaso 2. Se reducen t\xE9rminos: 2x \u2212 26 = 90, entonces 2x = 90 + 26 = 116.\nPaso 3. x = 116 \xF7 2 = 58.\nComprobaci\xF3n: el otro \xE1ngulo mide 58 \u2212 26 = 32 y 58 + 32 = 90.\nPor consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Probar las opciones: con x = 58 el otro \xE1ngulo es 32 y suman 90. Con 103 el otro \xE1ngulo ser\xEDa 77 y la suma es 180, no 90.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 116: Se detuvo en 2x = 116 y no dividi\xF3 entre 2.\n- (B) 114: Rest\xF3 2 en vez de dividir entre 2 al despejar (116 \u2212 2).\n- (C) 103: Confundi\xF3 complementarios con suplementarios: us\xF3 180 en lugar de 90 y calcul\xF3 (180 + 26) \xF7 2."
    },
    "matematicas-key2-37": {
      id: "matematicas-key2-37",
      parte: "matematicas",
      numero: 37,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "En la figura anterior, las tres rectas verticales son paralelas. \xBFCu\xE1l es el valor de $x$ ?",
      opciones: [
        {
          id: "A",
          texto: "3"
        },
        {
          id: "B",
          texto: "5"
        },
        {
          id: "C",
          texto: "8"
        },
        {
          id: "D",
          texto: "15"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-37.webp",
      descripcionFigura: "Tres rectas verticales paralelas cortadas por dos transversales que suben hacia la derecha. En la transversal de arriba: el \xE1ngulo 6x + 12y, en la recta de la izquierda, y el \xE1ngulo 78\xB0, en la recta de la derecha, en la misma posici\xF3n. En la transversal de abajo: el \xE1ngulo 110\xB0, en la recta del centro, y el \xE1ngulo 20x + 10y, en la recta de la derecha, en la misma posici\xF3n.",
      clave: "A",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa (con conexi\xF3n a \xC1lgebra) \xB7 **Tema:** Rectas y \xE1ngulos \xB7 **Capacidad que se mide:** determinar longitud, medida de \xE1ngulos, capacidad, per\xEDmetro, \xE1rea y volumen \xB7 **Habilidad:** Razonamiento inductivo y deductivo en problemas no rutinarios\n\n**Soluci\xF3n.** La figura no da una ecuaci\xF3n por s\xED sola: hay que ver qu\xE9 \xE1ngulos son iguales. Por ser paralelas las rectas verticales, los \xE1ngulos correspondientes miden lo mismo.\nPaso 1. En la transversal de arriba: 6x + 12y = 78, o sea x + 2y = 13, entonces x = 13 \u2212 2y.\nPaso 2. En la de abajo: 20x + 10y = 110. Se sustituye: 20(13 \u2212 2y) + 10y = 110.\nPaso 3. 260 \u2212 40y + 10y = 110, entonces 30y = 150 y y = 5.\nPaso 4. x = 13 \u2212 2 \xB7 5 = 3.\nPor consiguiente, la opci\xF3n correcta es la A.\n\n**Otro camino.** Probar las opciones: con x = 3, la primera igualdad da 18 + 12y = 78 y y = 5; la segunda se confirma: 20 \xB7 3 + 10 \xB7 5 = 110. Con x = 5 saldr\xEDa y = 4 y 20 \xB7 5 + 10 \xB7 4 = 140, que no es 110.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (B) 5: Hall\xF3 bien el sistema pero contest\xF3 y (5) en lugar de x.\n- (C) 8: Sum\xF3 las dos inc\xF3gnitas (3 + 5) en vez de dar solo x.\n- (D) 15: Multiplic\xF3 las dos inc\xF3gnitas (3 \xB7 5) en lugar de contestar x."
    },
    "matematicas-key2-38": {
      id: "matematicas-key2-38",
      parte: "matematicas",
      numero: 38,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Una bodega con forma de prisma rectangular mide 6 metros de largo por 5 metros de ancho por 4 metros de alto. \xBFCu\xE1l es el volumen de esta bodega, en metros c\xFAbicos?",
      opciones: [
        {
          id: "A",
          texto: "216"
        },
        {
          id: "B",
          texto: "148"
        },
        {
          id: "C",
          texto: "120"
        },
        {
          id: "D",
          texto: "30"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** Volumen y \xE1rea de superficie de s\xF3lidos \xB7 **Capacidad que se mide:** determinar volumen y \xE1rea de superficie de figuras tridimensionales \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** El volumen de un prisma rectangular es largo por ancho por alto.\nPaso 1. 6 \xB7 5 = 30.\nPaso 2. 30 \xB7 4 = 120.\nEl volumen es 120 metros c\xFAbicos.\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Se puede multiplicar primero 5 \xB7 4 = 20 (\xE1rea de la cara lateral) y luego 20 \xB7 6 = 120.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 216: Tom\xF3 el prisma como un cubo de arista igual a la mayor dimensi\xF3n: 6 \xB7 6 \xB7 6.\n- (B) 148: Calcul\xF3 el \xE1rea de la superficie total del prisma, 2(30 + 24 + 20), en vez del volumen.\n- (D) 30: Multiplic\xF3 solo dos dimensiones (6 \xB7 5), es decir, el \xE1rea de la base, y no multiplic\xF3 por la altura."
    },
    "matematicas-key2-39": {
      id: "matematicas-key2-39",
      parte: "matematicas",
      numero: 39,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Si se triplica el radio del c\xEDrculo anterior, el n\xFAmero de veces que aumenta el \xE1rea del c\xEDrculo es",
      opciones: [
        {
          id: "A",
          texto: "3"
        },
        {
          id: "B",
          texto: "9"
        },
        {
          id: "C",
          texto: "27"
        },
        {
          id: "D",
          texto: "36"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-39.webp",
      descripcionFigura: "C\xEDrculo con su centro marcado y un radio trazado desde el centro, rotulado 2.",
      clave: "B",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** C\xEDrculos y pol\xEDgonos \xB7 **Capacidad que se mide:** comparar figuras geom\xE9tricas (simetr\xEDa, congruencia y semejanza) \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Paso 1. El \xE1rea es \u03C0r\xB2. Con r = 2, el \xE1rea es \u03C0 \xB7 2\xB2 = 4\u03C0.\nPaso 2. Al triplicar el radio, r = 6 y el \xE1rea es \u03C0 \xB7 6\xB2 = 36\u03C0.\nPaso 3. El \xE1rea aumenta 36\u03C0 \xF7 4\u03C0 = 9 veces.\nPor consiguiente, la opci\xF3n correcta es la B.\n\n**Otro camino.** Con un radio m\xE1s simple, r = 1: el \xE1rea pasa de \u03C0 a 9\u03C0, es decir, 9 veces. El resultado no depende del radio inicial.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 3: Pens\xF3 que el \xE1rea crece igual que el radio (6 \xF7 2 = 3), sin elevar al cuadrado.\n- (C) 27: Elev\xF3 el factor 3 al cubo, como si se tratara de un volumen.\n- (D) 36: Se detuvo en 6\xB2 = 36, el \xE1rea nueva sin el \u03C0, y no la dividi\xF3 entre el \xE1rea original."
    },
    "matematicas-key2-40": {
      id: "matematicas-key2-40",
      parte: "matematicas",
      numero: 40,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "La figura anterior muestra dos conos circulares. Si el volumen de un cono circular est\xE1 dado por $V = \\dfrac{\\pi}{3}\\, r^2 h$, donde $r$ es el radio y $h$ es la altura del cono, \xBFcu\xE1l es la raz\xF3n del volumen del cono mayor al volumen del cono peque\xF1o?",
      opciones: [
        {
          id: "A",
          texto: "2"
        },
        {
          id: "B",
          texto: "9/2"
        },
        {
          id: "C",
          texto: "9"
        },
        {
          id: "D",
          texto: "18"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-40.webp",
      descripcionFigura: "Dos conos circulares con la base arriba. El mayor tiene 6 cm de di\xE1metro y 6 cm de altura; el peque\xF1o, 2 cm de di\xE1metro y 3 cm de altura.",
      clave: "D",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** Volumen y \xE1rea de superficie de s\xF3lidos \xB7 **Capacidad que se mide:** comparar figuras geom\xE9tricas (simetr\xEDa, congruencia y semejanza) \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** La figura da los di\xE1metros, as\xED que los radios miden 3 cm (cono mayor) y 1 cm (cono peque\xF1o).\nPaso 1. Cono mayor: V = (\u03C0/3) \xB7 3\xB2 \xB7 6 = (\u03C0/3) \xB7 54 = 18\u03C0.\nPaso 2. Cono peque\xF1o: V = (\u03C0/3) \xB7 1\xB2 \xB7 3 = \u03C0.\nPaso 3. La raz\xF3n del mayor al peque\xF1o es 18\u03C0 \xF7 \u03C0 = 18.\nPor consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Por semejanza: el cono mayor tiene el triple de radio (factor 3, al cuadrado: 9) y el doble de altura (factor 2). Entonces el volumen es 9 \xB7 2 = 18 veces mayor.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 2: Compar\xF3 solo las alturas (6 \xF7 3), como si el volumen creciera de forma lineal.\n- (B) 9/2: Pas\xF3 a radio el di\xE1metro del cono mayor pero us\xF3 el di\xE1metro del peque\xF1o como si fuera su radio: (3\xB2 \xB7 6) \xF7 (2\xB2 \xB7 3) = 54 \xF7 12 = 9/2.\n- (C) 9: Olvid\xF3 la altura y compar\xF3 solo las bases: (3 \xB7 3) \xF7 (1 \xB7 1)."
    },
    "matematicas-key2-41": {
      id: "matematicas-key2-41",
      parte: "matematicas",
      numero: 41,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "En la figura anterior hay un c\xEDrculo inscrito en un cuadrado. \xBFCu\xE1ntas unidades cuadradas mide la parte sombreada?",
      opciones: [
        {
          id: "A",
          texto: "4"
        },
        {
          id: "B",
          texto: "$4\\pi$"
        },
        {
          id: "C",
          texto: "16"
        },
        {
          id: "D",
          texto: "$16\\pi$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-41.webp",
      descripcionFigura: "C\xEDrculo inscrito en un cuadrado, dividido en cuatro cuartos por un di\xE1metro horizontal y uno vertical que se cruzan en el centro. El radio de la izquierda est\xE1 rotulado 4. Est\xE1n sombreados el cuarto de c\xEDrculo de arriba a la derecha y la esquina del cuadrado de abajo a la izquierda que queda fuera del c\xEDrculo.",
      clave: "C",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** C\xEDrculos y pol\xEDgonos \xB7 **Capacidad que se mide:** determinar longitud, medida de \xE1ngulos, capacidad, per\xEDmetro, \xE1rea y volumen \xB7 **Habilidad:** Razonamiento inductivo y deductivo en problemas no rutinarios\n\n**Soluci\xF3n.** El c\xEDrculo est\xE1 inscrito: su radio, 4, es la mitad del lado del cuadrado, as\xED que el lado mide 8. Los dos di\xE1metros dividen el cuadrado en cuatro cuadrados de 4 por 4.\nPaso 1. Cada cuadrado peque\xF1o est\xE1 formado por un cuarto de c\xEDrculo y un rinc\xF3n. En la figura est\xE1 sombreado el cuarto de c\xEDrculo de un cuadrado peque\xF1o y el rinc\xF3n de otro.\nPaso 2. Como los cuatro cuadrados peque\xF1os son iguales, el cuarto de c\xEDrculo y el rinc\xF3n sombreados juntos forman exactamente un cuadrado de 4 por 4.\nPaso 3. \xC1rea = 4 \xB7 4 = 16.\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Camino largo: el sector mide (\u03C0 \xB7 4\xB2) \xF7 4 = 4\u03C0 y el rinc\xF3n mide 4 \xB7 4 \u2212 4\u03C0 = 16 \u2212 4\u03C0. Al sumar, 4\u03C0 + 16 \u2212 4\u03C0 = 16.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 4: Copi\xF3 el radio (4) como si fuera el \xE1rea.\n- (B) $4\\pi$: Us\xF3 solo el \xE1rea de un cuarto de c\xEDrculo, 4\u03C0, y no sum\xF3 el rinc\xF3n.\n- (D) $16\\pi$: Tom\xF3 el \xE1rea del c\xEDrculo completo, \u03C0 \xB7 4\xB2 = 16\u03C0."
    },
    "matematicas-key2-42": {
      id: "matematicas-key2-42",
      parte: "matematicas",
      numero: 42,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "El di\xE1metro de un c\xEDrculo es cinco veces el de otro c\xEDrculo m\xE1s peque\xF1o. \xBFCu\xE1l es la raz\xF3n del \xE1rea del c\xEDrculo m\xE1s grande al \xE1rea del c\xEDrculo m\xE1s peque\xF1o?",
      opciones: [
        {
          id: "A",
          texto: "5/2"
        },
        {
          id: "B",
          texto: "25/4"
        },
        {
          id: "C",
          texto: "10"
        },
        {
          id: "D",
          texto: "25"
        }
      ],
      clave: "D",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** C\xEDrculos y pol\xEDgonos \xB7 **Capacidad que se mide:** comparar figuras geom\xE9tricas (simetr\xEDa, congruencia y semejanza) \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Las \xE1reas de c\xEDrculos var\xEDan con el cuadrado de la raz\xF3n de sus di\xE1metros.\nPaso 1. La raz\xF3n de los di\xE1metros es 5.\nPaso 2. La raz\xF3n de las \xE1reas es 5\xB2 = 25.\nPor consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Con n\xFAmeros: di\xE1metro peque\xF1o 2 (radio 1, \xE1rea \u03C0) y grande 10 (radio 5, \xE1rea 25\u03C0). La raz\xF3n es 25\u03C0 \xF7 \u03C0 = 25.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 5/2: dividi\xF3 la raz\xF3n entre 2 pensando en pasar de di\xE1metro a radio (5 \xF7 2); la raz\xF3n de radios es la misma que la de di\xE1metros.\n- (B) 25/4: pas\xF3 a radio dividiendo entre 2 y luego elev\xF3 al cuadrado: (5 \xF7 2)\xB2.\n- (C) 10: multiplic\xF3 por 2 en vez de elevar al cuadrado (2 \xB7 5)."
    },
    "matematicas-key2-43": {
      id: "matematicas-key2-43",
      parte: "matematicas",
      numero: 43,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "Se instala una cerca a 4 metros a la redonda del borde de una fuente circular de 12 metros de di\xE1metro. \xBFCu\xE1l de las siguientes opciones expresa la longitud, en metros, de la cerca?",
      opciones: [
        {
          id: "A",
          texto: "$8\\pi$"
        },
        {
          id: "B",
          texto: "$10\\pi$"
        },
        {
          id: "C",
          texto: "$20\\pi$"
        },
        {
          id: "D",
          texto: "$32\\pi$"
        }
      ],
      clave: "C",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** C\xEDrculos y pol\xEDgonos \xB7 **Capacidad que se mide:** determinar longitud, medida de \xE1ngulos, capacidad, per\xEDmetro, \xE1rea y volumen \xB7 **Habilidad:** Sentido espacial\n\n**Soluci\xF3n.** Paso 1. El radio de la fuente es 12 \xF7 2 = 6.\nPaso 2. La cerca est\xE1 4 metros m\xE1s lejos del centro: su radio es 6 + 4 = 10.\nPaso 3. La longitud es la circunferencia 2\u03C0r = 2\u03C0 \xB7 10 = 20\u03C0.\nPor consiguiente, la opci\xF3n correcta es la C.\n\n**Otro camino.** Sin pasar por la longitud de la fuente: la circunferencia es 2\u03C0 por el radio, y cada metro m\xE1s de radio a\xF1ade 2\u03C0. La fuente mide 12\u03C0 y se agregan 4 \xB7 2\u03C0 = 8\u03C0: 12\u03C0 + 8\u03C0 = 20\u03C0.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) $8\\pi$: Calcul\xF3 solo la parte de los 4 metros, 2\u03C0 \xB7 4, y no sum\xF3 el radio de la fuente.\n- (B) $10\\pi$: Us\xF3 \u03C0r en lugar de 2\u03C0r: olvid\xF3 el 2 de la circunferencia.\n- (D) $32\\pi$: Tom\xF3 el di\xE1metro 12 como radio de la fuente y le sum\xF3 4 antes de usar 2\u03C0r."
    },
    "matematicas-key2-44": {
      id: "matematicas-key2-44",
      parte: "matematicas",
      numero: 44,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "La altura de un tanque cil\xEDndrico es 8 metros y su base tiene un di\xE1metro de 6 metros. \xBFCu\xE1ntos metros c\xFAbicos mide el volumen de este tanque?",
      opciones: [
        {
          id: "A",
          texto: "$72\\pi$"
        },
        {
          id: "B",
          texto: "$96\\pi$"
        },
        {
          id: "C",
          texto: "$144\\pi$"
        },
        {
          id: "D",
          texto: "$192\\pi$"
        }
      ],
      clave: "A",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** Volumen y \xE1rea de superficie de s\xF3lidos \xB7 **Capacidad que se mide:** determinar volumen y \xE1rea de superficie de figuras tridimensionales \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Paso 1. El radio es la mitad del di\xE1metro: 6 \xF7 2 = 3.\nPaso 2. El \xE1rea de la base es \u03C0 \xB7 3\xB2 = 9\u03C0.\nPaso 3. V = 9\u03C0 \xB7 8 = 72\u03C0 metros c\xFAbicos.\nPor consiguiente, la opci\xF3n correcta es la A.\n\n**Otro camino.** Se puede calcular como \u03C0 \xB7 r \xB7 r \xB7 h = \u03C0 \xB7 3 \xB7 3 \xB7 8, multiplicando 3 \xB7 3 \xB7 8 = 72.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (B) $96\\pi$: Confundi\xF3 los datos: tom\xF3 la mitad de la altura como radio (4) y el di\xE1metro como altura, 4 \xB7 4 \xB7 6.\n- (C) $144\\pi$: Mezcl\xF3 f\xF3rmulas y agreg\xF3 un factor 2: 2 \xB7 \u03C0 \xB7 3\xB2 \xB7 8.\n- (D) $192\\pi$: Coloc\xF3 mal el cuadrado: elev\xF3 la altura en lugar del radio, 3 \xB7 8 \xB7 8."
    },
    "matematicas-key2-45": {
      id: "matematicas-key2-45",
      parte: "matematicas",
      numero: 45,
      grupo: "matematicas-key2-g3",
      tipo: "opcion",
      enunciado: "En la figura anterior, m\u2220$x$ =",
      opciones: [
        {
          id: "A",
          texto: "180 \u2013 $p$"
        },
        {
          id: "B",
          texto: "180 \u2013 $q$"
        },
        {
          id: "C",
          texto: "180 \u2013 $p$ \u2013 $q$"
        },
        {
          id: "D",
          texto: "$p$ + $q$"
        }
      ],
      figura: "/simulacro/figuras/matematicas-key2-45.webp",
      descripcionFigura: "Tri\xE1ngulo con un lado horizontal prolongado hacia la izquierda. En el v\xE9rtice de abajo a la izquierda se forma el \xE1ngulo exterior x. Los \xE1ngulos interiores de los otros dos v\xE9rtices est\xE1n rotulados q (arriba) y p (abajo a la derecha).",
      clave: "D",
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** Rectas y \xE1ngulos \xB7 **Capacidad que se mide:** determinar longitud, medida de \xE1ngulos, capacidad, per\xEDmetro, \xE1rea y volumen \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** El \xE1ngulo x es exterior al tri\xE1ngulo; p y q son los dos \xE1ngulos interiores que no est\xE1n junto a \xE9l.\nPaso 1. El \xE1ngulo interior del v\xE9rtice izquierdo mide 180 \u2212 x, y los tres interiores suman 180: p + q + (180 \u2212 x) = 180.\nPaso 2. De ah\xED x = p + q.\nPor consiguiente, la opci\xF3n correcta es la D.\n\n**Otro camino.** Con n\xFAmeros: si p = 50 y q = 60, el tercer \xE1ngulo interior mide 70 y el exterior es 180 \u2212 70 = 110, que es 50 + 60.\n\n**Por qu\xE9 fallan las otras opciones.**\n\n- (A) 180 \u2013 $p$: Tom\xF3 x como el suplemento de p, 180 \u2212 p, aunque p no est\xE1 junto a x.\n- (B) 180 \u2013 $q$: Tom\xF3 x como el suplemento de q, 180 \u2212 q, aunque q no est\xE1 junto a x.\n- (C) 180 \u2013 $p$ \u2013 $q$: Dio la medida del \xE1ngulo interior vecino (180 \u2212 p \u2212 q) en lugar del exterior."
    },
    "matematicas-key2-46": {
      id: "matematicas-key2-46",
      parte: "matematicas",
      numero: 46,
      grupo: "matematicas-key2-g4",
      tipo: "abierta",
      enunciado: "En una tienda se le aplic\xF3 un descuento de 25% al precio $M$ de una mochila. En otra tienda se le aplic\xF3 un descuento de 50% al precio $N$ de la misma mochila. En ambas tiendas el precio final tras el descuento fue de \\$36. \xBFCu\xE1l es la diferencia, en d\xF3lares, entre los precios $M$ y $N$ ?",
      opciones: [],
      clave: "24",
      aceptadas: [
        "24"
      ],
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Raz\xF3n, proporci\xF3n y porcentaje \xB7 **Capacidad que se mide:** aplicar los conceptos de raz\xF3n, proporci\xF3n y por cientos \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** En la primera tienda se paga el 75% del precio M, porque se descont\xF3 25%: 0.75 M = 36.\nM = 36 \xF7 0.75 = 36 \xD7 4 \xF7 3 = 48.\nEn la otra tienda se paga el 50% de N: 0.50 N = 36.\nN = 36 \xF7 0.50 = 36 \xD7 2 = 72.\nLa diferencia entre los precios es 72 \u2013 48 = 24.\nPor consiguiente, la respuesta correcta es 24.\n\n**Otro camino.** Usar fracciones: 75% = 3/4, as\xED que 36 son 3 de 4 partes; cada parte vale 12 y M = 48. Con 50% = 1/2, 36 es la mitad de N y N = 72.\n\n**Otro camino.** Probar: si M = 48, el 25% es 12 y 48 \u2013 12 = 36; si N = 72, el 50% es 36 y 72 \u2013 36 = 36.\n\n**Errores frecuentes.** Quien aplica el descuento sobre 36 en vez de plantear que 36 es lo que queda tras descontar obtiene 36 \xD7 0.25 \u2013 36 \xD7 0.50, que no es una respuesta v\xE1lida. Quien suma el descuento al precio final (36 + 25% y 36 + 50%) llega a 45 y 54 y la diferencia (9) es incorrecta. Quien calcula solo M o solo N se detiene antes de restar."
    },
    "matematicas-key2-47": {
      id: "matematicas-key2-47",
      parte: "matematicas",
      numero: 47,
      grupo: "matematicas-key2-g4",
      tipo: "abierta",
      enunciado: "El n\xFAmero de cinco d\xEDgitos 26$K$38 es divisible por 3. \xBFCu\xE1l es un posible valor de $K$ ?",
      opciones: [],
      clave: "2",
      aceptadas: [
        "2",
        "5",
        "8"
      ],
      retroalimentacion: "**\xC1rea:** Aritm\xE9tica \xB7 **Tema:** Conceptos simples de teor\xEDa de n\xFAmeros: divisibilidad, factorizaci\xF3n prima, m\xFAltiplos, m\xE1ximo com\xFAn divisor y m\xEDnimo com\xFAn m\xFAltiplo \xB7 **Capacidad que se mide:** hallar factores, m\xFAltiplos y factorizaci\xF3n prima \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Un n\xFAmero es divisible por 3 si la suma de sus d\xEDgitos lo es.\nLos d\xEDgitos conocidos suman 2 + 6 + 3 + 8 = 19.\nLa suma total es 19 + K, y K es un d\xEDgito de 0 a 9.\nEl m\xFAltiplo de 3 que sigue a 19 es 21 (K = 2), luego 24 (K = 5) y 27 (K = 8). El siguiente, 30, necesitar\xEDa K = 11, que no es un d\xEDgito.\nLos valores posibles son 2, 5 y 8; cualquiera de ellos es correcto.\nPor consiguiente, la respuesta correcta es 2 (tambi\xE9n 5 y 8).\n\n**Otro camino.** Tantear: probar K = 0, 1, 2\u2026 y sumar los d\xEDgitos. Con K = 2 da 21, que es m\xFAltiplo de 3. Se verifica con 26238 \xF7 3 = 8,746.\n\n**Otro camino.** Usar restos: 19 deja resto 1 al dividirlo entre 3, as\xED que K debe dejar resto 2: 2, 5 u 8.\n\n**Errores frecuentes.** Respuestas como 0, 1 o 3 salen de sumar mal los d\xEDgitos o de probar solo K = 3 (por ser m\xFAltiplo de 3); no dan un total m\xFAltiplo de 3. Quien confunde con divisibilidad entre 9 busca 19 + K = 27 y solo encuentra 8."
    },
    "matematicas-key2-48": {
      id: "matematicas-key2-48",
      parte: "matematicas",
      numero: 48,
      grupo: "matematicas-key2-g4",
      tipo: "abierta",
      enunciado: "En un juego se lanzan 2 dados y se suman los puntos de las caras de arriba. \xBFCu\xE1l es la probabilidad de que la suma sea 4?",
      opciones: [],
      clave: "1/12",
      aceptadas: [
        "1/12",
        ".083"
      ],
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** Probabilidad de un evento \xB7 **Capacidad que se mide:** determinar la probabilidad de un evento simple \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Paso 1. Con dos dados hay 6 \xD7 6 = 36 resultados posibles, todos igualmente probables.\nPaso 2. Los que suman 4 son (1, 3), (2, 2) y (3, 1): son 3 resultados favorables.\nPaso 3. La probabilidad es 3/36, que se simplifica dividiendo entre 3: 1/12.\nPor consiguiente, la respuesta correcta es 1/12.\n\n**Otro camino.** Con una tabla de 6 filas por 6 columnas con las sumas de las caras: la suma 4 aparece 3 veces en 36 casillas.\n\n**Errores frecuentes.** Contar (1, 3) y (3, 1) pero olvidar el caso (2, 2), con lo que sale 2/36 = 1/18. Dividir entre los 6 n\xFAmeros de un dado y no entre los 36 resultados (3/6 = 1/2). Dejar la fracci\xF3n sin simplificar (3/36), que no cabe en el encasillado."
    },
    "matematicas-key2-49": {
      id: "matematicas-key2-49",
      parte: "matematicas",
      numero: 49,
      grupo: "matematicas-key2-g4",
      tipo: "abierta",
      enunciado: "Determine la moda del conjunto de datos {6, \u20131, 4, 9, 4, 0, 11}.",
      opciones: [],
      clave: "4",
      aceptadas: [
        "4"
      ],
      retroalimentacion: "**\xC1rea:** An\xE1lisis de datos y probabilidad \xB7 **Tema:** Medidas de tendencia central: media, mediana y moda \xB7 **Capacidad que se mide:** determinar medidas de tendencia central (media aritm\xE9tica o promedio, mediana y moda) \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Paso 1. La moda es el dato que m\xE1s veces aparece.\nPaso 2. Se cuentan las repeticiones en {6, \u20131, 4, 9, 4, 0, 11}: el 4 aparece dos veces y cada uno de los dem\xE1s datos aparece una sola vez.\nPor consiguiente, la respuesta correcta es 4.\n\n**Otro camino.** Ordenando los datos de menor a mayor: \u20131, 0, 4, 4, 6, 9, 11. Los valores repetidos quedan juntos y se ve que el 4 es el \xFAnico repetido.\n\n**Errores frecuentes.** Dar la media o la mediana en vez de la moda. Dar cu\xE1ntas veces se repite el dato (2) y no el dato que se repite (4)."
    },
    "matematicas-key2-50": {
      id: "matematicas-key2-50",
      parte: "matematicas",
      numero: 50,
      grupo: "matematicas-key2-g4",
      tipo: "abierta",
      enunciado: "Cuatro panes dulces y dos jugos cuestan \\$4.80. Dos jugos cuestan 30 centavos m\xE1s que un pan dulce. \xBFCu\xE1nto cuesta, en d\xF3lares, un pan dulce?",
      opciones: [],
      clave: "0.9",
      aceptadas: [
        "0.9"
      ],
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Sistemas de ecuaciones \xB7 **Capacidad que se mide:** resolver sistemas de dos ecuaciones lineales en dos variables y reconocer la representaci\xF3n gr\xE1fica de su conjunto soluci\xF3n \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Sea $p$ el precio de un pan y $j$ el de un jugo. Dos jugos cuestan $p + 0.30$, as\xED que en la primera compra se sustituyen los 2 jugos: $4p + (p + 0.30) = 4.80$. Entonces $5p = 4.80 - 0.30 = 4.50$ y $p = 4.50 \\div 5 = 0.90$. Por consiguiente, la respuesta correcta es 0.9.\n\n**Otro camino.** Probar con un precio: si un pan cuesta \\$0.90, dos jugos cuestan \\$1.20; los cuatro panes cuestan \\$3.60 y en total $3.60 + 1.20 = 4.80$, que coincide con el enunciado.\n\n**Errores frecuentes.** Dividir 4.80 entre 5 sin restar antes los 30 centavos da 0.96. Restar los 30 centavos pero no dividir entre 5 da 4.5. Tomar los 30 centavos como el precio de un jugo no cierra con el total de \\$4.80."
    },
    "matematicas-key2-51": {
      id: "matematicas-key2-51",
      parte: "matematicas",
      numero: 51,
      grupo: "matematicas-key2-g4",
      tipo: "abierta",
      enunciado: "La pendiente de la recta con ecuaci\xF3n $10x - 5y = 15$ es",
      opciones: [],
      clave: "2",
      aceptadas: [
        "2"
      ],
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Rectas y sus propiedades \xB7 **Capacidad que se mide:** identificar gr\xE1ficamente las propiedades de las funciones \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Se despeja $y$ para escribir la ecuaci\xF3n como $y = mx + b$. En $10x - 5y = 15$ se resta $10x$: $-5y = -10x + 15$. Se divide todo entre $-5$: $y = 2x - 3$. El coeficiente de $x$ es la pendiente: 2. Por consiguiente, la respuesta correcta es 2.\n\n**Otro camino.** Con dos puntos: si $x = 0$, $-5y = 15$ y $y = -3$; si $x = 3$, $30 - 5y = 15$ y $y = 3$. La pendiente es $\\dfrac{3 - (-3)}{3 - 0} = \\dfrac{6}{3} = 2$.\n\n**Errores frecuentes.** Tomar el 10 que acompa\xF1a a $x$ como pendiente, sin despejar $y$. Contestar 3, que es el t\xE9rmino independiente de $y = 2x - 3$ sin su signo, y no la pendiente."
    },
    "matematicas-key2-52": {
      id: "matematicas-key2-52",
      parte: "matematicas",
      numero: 52,
      grupo: "matematicas-key2-g4",
      tipo: "abierta",
      enunciado: "Si $9^n \\times 27^n = 3^{20}$, entonces $n =$",
      opciones: [],
      clave: "4",
      aceptadas: [
        "4"
      ],
      retroalimentacion: "**\xC1rea:** \xC1lgebra \xB7 **Tema:** Exponentes racionales y radicales \xB7 **Capacidad que se mide:** simplificar expresiones con exponentes enteros \xB7 **Habilidad:** Identificaci\xF3n de relaciones\n\n**Soluci\xF3n.** Se escriben las dos bases como potencias de 3: $9^n = (3^2)^n = 3^{2n}$ y $27^n = (3^3)^n = 3^{3n}$. Al multiplicar se suman los exponentes: $3^{2n + 3n} = 3^{5n}$. La ecuaci\xF3n es $3^{5n} = 3^{20}$, as\xED que $5n = 20$ y $n = 4$. Por consiguiente, la respuesta correcta es 4.\n\n**Otro camino.** Probar valores: $9 \\cdot 27 = 243 = 3^5$, as\xED que el producto vale $243^n = 3^{5n}$. Con $n = 1$ da $3^5$, con $n = 2$ da $3^{10}$, con $n = 3$ da $3^{15}$ y con $n = 4$ da $3^{20}$.\n\n**Errores frecuentes.** Multiplicar $9 \\cdot 27$ y comparar con 3 sin pasar todo a la base 3. Sumar los exponentes 2 y 3 pero olvidar la $n$ y contestar $20 \\div 2 = 10$. Dividir 20 entre 2 o entre 3 en lugar de entre $2 + 3 = 5$."
    },
    "matematicas-key2-53": {
      id: "matematicas-key2-53",
      parte: "matematicas",
      numero: 53,
      grupo: "matematicas-key2-g4",
      tipo: "abierta",
      enunciado: "En la figura anterior, $PR = QR$. \xBFCu\xE1l es la medida del \xE1ngulo $x$, en grados?",
      opciones: [],
      figura: "/simulacro/figuras/matematicas-key2-53.webp",
      descripcionFigura: "Tri\xE1ngulo PQR con P abajo. Los lados QR y PR llevan marcas de congruencia y el \xE1ngulo en P es x. Los lados PQ y QR se prolongan m\xE1s all\xE1 de Q, y el \xE1ngulo entre las prolongaciones, opuesto por el v\xE9rtice al \xE1ngulo interior en Q, mide 50\xB0.",
      clave: "50",
      aceptadas: [
        "50"
      ],
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** Rectas y \xE1ngulos \xB7 **Capacidad que se mide:** determinar longitud, medida de \xE1ngulos, capacidad, per\xEDmetro, \xE1rea y volumen \xB7 **Habilidad:** Sentido espacial\n\n**Soluci\xF3n.** Paso 1. El \xE1ngulo de 50\xB0 y el \xE1ngulo PQR son opuestos por el v\xE9rtice, as\xED que \u2220PQR = 50\xB0.\nPaso 2. Como PR = QR, el tri\xE1ngulo es is\xF3sceles con v\xE9rtice en R; los \xE1ngulos opuestos a los lados iguales son iguales: \u2220P = \u2220Q = 50\xB0.\nPaso 3. El \xE1ngulo x es el \xE1ngulo en P, entonces x = 50.\nPor consiguiente, la respuesta correcta es 50.\n\n**Otro camino.** Se puede comprobar: el \xE1ngulo en R mide 180 \u2212 50 \u2212 50 = 80, y los tres \xE1ngulos suman 180.\n\n**Errores frecuentes.** Hallar el \xE1ngulo del v\xE9rtice R (80) en lugar del \xE1ngulo en P; dar el suplemento del \xE1ngulo conocido (130); o duplicar el 50 (100)."
    },
    "matematicas-key2-54": {
      id: "matematicas-key2-54",
      parte: "matematicas",
      numero: 54,
      grupo: "matematicas-key2-g4",
      tipo: "abierta",
      enunciado: "En la figura anterior se muestran un cuadrado y un tri\xE1ngulo. Los v\xE9rtices del tri\xE1ngulo son: un v\xE9rtice del cuadrado, el centro del cuadrado y el punto medio de uno de los lados del cuadrado. Si el \xE1rea del tri\xE1ngulo es 6 cent\xEDmetros cuadrados, \xBFcu\xE1l es el \xE1rea del cuadrado, en cent\xEDmetros cuadrados?",
      opciones: [],
      figura: "/simulacro/figuras/matematicas-key2-54.webp",
      descripcionFigura: "Cuadrado con el tri\xE1ngulo sombreado ABC: A es el v\xE9rtice de abajo a la izquierda, B es el centro del cuadrado y C es el punto medio del lado de arriba. Una diagonal punteada sigue de B hasta el v\xE9rtice de arriba a la derecha, con marcas que muestran que AB es igual a esa mitad; otras marcas muestran que C parte el lado de arriba en dos partes iguales.",
      clave: "48",
      aceptadas: [
        "48"
      ],
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** Tri\xE1ngulos y cuadril\xE1teros: per\xEDmetro y \xE1rea \xB7 **Capacidad que se mide:** determinar longitud, medida de \xE1ngulos, capacidad, per\xEDmetro, \xE1rea y volumen \xB7 **Habilidad:** Razonamiento inductivo y deductivo en problemas no rutinarios\n\n**Soluci\xF3n.** Sea s el lado del cuadrado. El tri\xE1ngulo tiene v\xE9rtices en una esquina, el centro y el punto medio de un lado.\nPaso 1. La base, del centro al punto medio del lado, mide s/2.\nPaso 2. La altura, desde la esquina hasta esa recta, tambi\xE9n mide s/2.\nPaso 3. \xC1rea del tri\xE1ngulo = (1/2)(s/2)(s/2) = s\xB2/8, es decir, un octavo del cuadrado.\nPaso 4. Si el tri\xE1ngulo mide 6, el cuadrado mide 8 \xB7 6 = 48.\nPor consiguiente, la respuesta correcta es 48.\n\n**Otro camino.** Con un caso simple: lado 4 en una cuadr\xEDcula. El tri\xE1ngulo tiene base 2 y altura 2, \xE1rea 2, que cabe 8 veces en 16. Entonces el cuadrado es 8 veces el tri\xE1ngulo.\n\n**Errores frecuentes.** Quien cree que el tri\xE1ngulo es un cuarto del cuadrado responde 4 \xB7 6 = 24; quien lo toma como la mitad, 2 \xB7 6 = 12; quien olvida el \xBD del \xE1rea del tri\xE1ngulo llega a que es un cuarto del cuadrado y tambi\xE9n responde 24. La clave es ver que base y altura miden la mitad del lado: el tri\xE1ngulo es un octavo."
    },
    "matematicas-key2-55": {
      id: "matematicas-key2-55",
      parte: "matematicas",
      numero: 55,
      grupo: "matematicas-key2-g4",
      tipo: "abierta",
      enunciado: "En la figura anterior, $BC = \\dfrac{1}{4}\\, CD$. \xBFCu\xE1ntos cent\xEDmetros c\xFAbicos mide el volumen de la figura?",
      opciones: [],
      figura: "/simulacro/figuras/matematicas-key2-55.webp",
      descripcionFigura: "Prisma rectangular con los v\xE9rtices A y D en la arista de abajo, al frente, que mide 5 cm; C est\xE1 atr\xE1s a la derecha, con CD = 8 cm, y B est\xE1 arriba de C, de modo que BC es la altura del prisma.",
      clave: "80",
      aceptadas: [
        "80"
      ],
      retroalimentacion: "**\xC1rea:** Geometr\xEDa \xB7 **Tema:** Volumen y \xE1rea de superficie de s\xF3lidos \xB7 **Capacidad que se mide:** determinar volumen y \xE1rea de superficie de figuras tridimensionales \xB7 **Habilidad:** Sentido espacial\n\n**Soluci\xF3n.** Paso 1. CD = 8, as\xED que BC = (1/4) \xB7 8 = 2.\nPaso 2. Las aristas del prisma miden 5, 8 y 2.\nPaso 3. V = 5 \xB7 8 \xB7 2 = 80.\nPor consiguiente, la respuesta correcta es 80.\n\n**Otro camino.** Se puede multiplicar en otro orden: 8 \xB7 2 = 16 y luego 16 \xB7 5 = 80.\n\n**Errores frecuentes.** Olvidar el alto y dar el \xE1rea de la base (5 \xB7 8 = 40); tomar BC como 4 en vez de 2 (160); o sumar las aristas (5 + 8 + 2 = 15)."
    }
  }
};

// src/data/sprintsCatalog.ts
var idsKey = (parte, numeros) => numeros.map((n) => `${parte}-key2-${n}`);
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
  ...[
    {
      title: "Aritm\xE9tica",
      description: "Operaciones con n\xFAmeros reales, raz\xF3n, proporci\xF3n y porcentaje, divisibilidad y factores primos, y radicales.",
      topics: ["N\xFAmeros reales", "Raz\xF3n y porcentaje", "Teor\xEDa de n\xFAmeros"],
      numeros: [...rango(1, 11), 46, 47]
    },
    {
      title: "An\xE1lisis de datos y probabilidad",
      description: "Probabilidad y conteo, media, mediana y moda, dispersi\xF3n, poblaci\xF3n y muestra, y gr\xE1ficas.",
      topics: ["Probabilidad", "Tendencia central", "Gr\xE1ficas"],
      numeros: [...rango(12, 20), 48, 49]
    },
    {
      title: "\xC1lgebra",
      description: "Expresiones, ecuaciones e inecuaciones, sistemas, funciones, patrones, variaci\xF3n, rectas y coordenadas.",
      topics: ["Ecuaciones", "Funciones", "Sistemas"],
      numeros: [...rango(21, 33), 50, 51, 52]
    },
    {
      title: "Geometr\xEDa",
      description: "Pit\xE1goras, rectas y \xE1ngulos, c\xEDrculos y pol\xEDgonos, \xE1reas y vol\xFAmenes de s\xF3lidos.",
      topics: ["\xC1ngulos", "C\xEDrculos y pol\xEDgonos", "Vol\xFAmenes"],
      numeros: [...rango(34, 45), 53, 54, 55]
    }
  ].map(
    (b, i) => ({
      id: `sprint-m${i + 1}`,
      code: `M-0${i + 1}`,
      title: b.title,
      parte: "matematicas",
      mode: "sprint_math",
      durationMinutes: 15,
      description: b.description,
      topics: b.topics,
      questionIds: idsKey("matematicas", b.numeros)
    })
  ),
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
      title: "Segmento III \xB7 Historia de la cuchara y el tenedor",
      description: "C\xF3mo se funde el metal de los cubiertos en un taller de plater\xEDa, en La Edad de Oro de Jos\xE9 Mart\xED (1889).",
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
    const ids = vencidos.slice(i, i + CHUNK_SIZE).map((v) => v.id);
    const placeholders = ids.map(() => "?").join(",");
    await dbBatch([
      { sql: `DELETE FROM test_attempts WHERE user_id IN (${placeholders})`, args: ids },
      { sql: `DELETE FROM users WHERE id IN (${placeholders}) AND role = 'student'`, args: ids }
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
