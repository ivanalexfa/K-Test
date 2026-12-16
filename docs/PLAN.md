# Plan · Rediseño del frontend de K-test

- **Responsable:** Soham (frontend, lo visual y la experiencia de usuario). Revisa: Iván.
- **Entrega:** jueves 12 de noviembre de 2026, revisión con Iván. Después, prueba con los directivos de Key.
- **Flujo:** cada fase sale de `rediseno/estudiante` y abre su PR contra ella; esa rama llega a `main` en pocas entregas que revisa Iván (ADR [general/0004](general/decisiones/0004-fases-por-rama-de-integracion.md)).

## Objetivo

K-test es la plataforma de práctica de la PAA para los admitidos de Key Institute, al estilo del simulador del Tec de Monterrey y de Aprendo Libre. El rediseño busca que:

1. **Se vea y se sienta como una extensión de keyinstitute.com.** No es una sub-marca: logo de Key en los encabezados y «K-test» solo como nombre del producto.
2. **Venda la idea de prepararse** con una landing de un solo llamado a la acción: «Empezar a practicar».
3. **Pida los menos clics posibles:** en escritorio, las 3 secciones del estudiante se ven sin scroll.

## Alcance para el jueves

| Entra | Queda para después |
| :--- | :--- |
| Marca de Key aplicada (tokens, logo, fuente, fotos) | Rediseño a fondo del portal del docente |
| React Router (una URL por pantalla) | Rediseño a fondo de las pantallas del examen y de resultados |
| Landing, login y dashboard del estudiante | Login único con el portal de admisiones de Key (requiere a TI de Key) |
| Docente, examen y resultados con el nuevo estilo, sin rediseño | Fotos oficiales y el visto bueno de Key para usar su logo, textos y fotos |
| Lint, pruebas y CI | |

## Fases

| Fase | Rama | Horas | Estado |
| :--- | :--- | :---: | :--- |
| 0 · Herramientas y reglas | `chore/herramientas` | ~3 | En `main` (PR #8 y #10) |
| 1 · Base de marca | `feat/marca-key` | ~4 | Fusionada en `rediseno/estudiante` (PR #11) |
| 2 · Router y estructura | `feat/router` | ~3 | Fusionada en `rediseno/estudiante` (PR #12) |
| 3 · Landing | `feat/landing` | ~6 | Fusionada en `rediseno/estudiante` (PR #13) |
| 4 · Login | `feat/login` | ~2 | Fusionada en `rediseno/estudiante` (PR #14) |
| 5 · Portal del estudiante (inicio, pruebas, material, resultados) | `feat/dashboard-estudiante` | ~8 | Fusionada en `rediseno/estudiante` (PR #15) |
| 6 · Docente, examen y solucionario con el estilo de líneas de Key | `feat/estilo-docente-examen` | ~3 | Fusionada en `rediseno/estudiante` (PR #16) |
| 7 · Revisión y entrega del jueves | `chore/revision-final`, luego `rediseno/estudiante` → `main` | ~4 | Hecha (PR #17); la entrega a `main` es el PR #18 |
| 8 · Rediseño del docente y del examen | `feat/rediseno-docente-examen` | ~5 | En `main` (PR #18) |
| 9 · Simulacro real y niveles por competencias | `feat/simulacro-real` | ~8 | En revisión |
| 10 · Issues de diciembre (una rama por issue) | ver abajo | ~60 | En curso |

Total: unas 31 horas. Si algo se atrasa, la Fase 6 es la primera que se recorta.

### 0 · Herramientas y reglas
- Skills en `.claude/skills/` (ADR [general/0003](general/decisiones/0003-skills-del-proyecto.md)).
- ESLint, Vitest, Playwright y CI en cada PR (ADR [general/0002](general/decisiones/0002-calidad-lint-y-pruebas.md)).
- Reglas del equipo en `AGENTS.md` (las leen Claude Code y Antigravity) y `CLAUDE.md`; plantilla de PR.
- Esta carpeta `docs/` con ADR por módulo.

### 1 · Base de marca
- `docs/marca/DESIGN.md` completo con lo medido (abajo).
- Tokens en Tailwind 4 (`@theme`): se acaban los hex sueltos.
- Logo de Key en los encabezados, «K-test» como nombre del producto; se retira `KTestLogo`.
- Fotos del sitio y del Instagram de Key en `public/brand/fotos/`, con una lista de dónde salió cada una.

### 2 · Router y estructura
- React Router: `/` landing, `/entrar` login, `/inicio` dashboard (con `/inicio/pruebas`, `/inicio/material`, `/inicio/resultados`), `/examen/:id`, `/resultados/:id`, `/docente`.
- Rutas protegidas por rol; sacar el estado de pantallas de `App.tsx`; borrar `LandingView` (sin usar).

### 3 · Landing
Orden, con la lógica de venta del Tec y el estilo de Key:
1. Encabezado: logo de Key, «K-test» y la pastilla azul «Empezar a practicar», siempre visible.
2. Hero con foto real y titular grande.
3. Tres tarjetas: Conoce la prueba · Prepárate a tu ritmo · Sin costo.
4. «¿Por qué estudiar en Key?»: las fichas del sitio de Key, con los colores de las carreras.
5. Bloque azul («Futuro ingeniero…») y barra negra «Admisiones 2027 →» con la franja degradada, a `https://admisiones.keyinstitute.com/login`.
6. Footer con enlace discreto «Pide información» al formulario de Key (`https://info.keyinstitute.com/admisiones`), opcional.

### 4 · Login
Tarjeta simple como la de Key: logo, «Bienvenido», Google y Microsoft. Sin cuentas demo; el rol se detecta solo. El origen correcto es `localhost`.

### 5 · Portal del estudiante
- Inicio con el **simulacro completo como acción protagonista** (versión A1, ADR estudiante/0001); sprints, resultados y material acompañan; sin scroll en 1440×900.
- Pruebas, Material y Mis resultados rehechos con el mismo estilo; se elimina el portal anterior (`StudentDashboard`).
- Se decidió que **toda la plataforma interna usa el estilo de líneas de Key** (ADR marca/0003, `DESIGN.md` §11).
- Se quitó el paso de elegir ciclo de admisión.

### 6 · Docente, examen y solucionario
Aplicar las reglas de «Plataforma interna» (`DESIGN.md` §11) al portal del docente, a la pantalla del examen y a la de resultados y solucionario. Sin rediseñar los flujos.
- Docente: encabezado blanco, datos y menú de celdas en un marco, tabla que se apila en celular, «Publicar material» como acción protagonista (ADR [docente/0001](docente/decisiones/0001-portal-docente-con-lineas-de-key.md)).
- Examen: encabezado y pie blancos, reloj en una celda, «Siguiente» como única pastilla azul, opciones en celdas, ventanas rectas (ADR [examen/0001](examen/decisiones/0001-examen-y-solucionario-con-lineas-de-key.md)).
- Resultados: el puntaje en el bloque azul, filtros en celdas y el solucionario en un solo marco.

### 7 · Revisión y PR
Revisión con las skills (contraste AA, teclado, de 320 a 1440 px, e2e) y un PR a `main` con capturas de antes y después y los pendientes.
- `e2e/accesibilidad.spec.ts`: axe (WCAG AA) en todas las pantallas y recorrido con Tab; se corrigió lo que encontró.
- `scripts/capturas.mjs` y [`entrega/README.md`](entrega/README.md): capturas de antes y después, cómo se revisó y los pendientes.

### 8 · Rediseño del docente y del examen
Con tiempo antes del jueves, se rehicieron las pantallas que solo tenían el estilo nuevo encima:
- Docente por páginas: Estudiantes, la ficha de cada estudiante como pantalla propia, Intentos, Material y el formulario de material con vista previa (ADR [docente/0002](docente/decisiones/0002-portal-docente-por-paginas.md)).
- Examen sin adornos: sin íconos propios ni etiquetas repetidas, opciones en celdas, fórmulas y mapa de preguntas en cuadrículas de líneas (ADR [examen/0002](examen/decisiones/0002-examen-sin-adornos.md)).

### 9 · Simulacro real y niveles por competencias
- El simulacro es la Prueba de práctica de la PAA: Lectura (45, 50 min), Redacción (25, 30 min) y Matemáticas (55, 60 min), importada de la transcripción con sus figuras y claves (ADR [examen/0003](examen/decisiones/0003-simulacro-con-la-prueba-de-practica.md)).
- Instrucciones al empezar cada parte, «Terminar examen» con confirmación, Matemáticas sin scroll de la página y con «Marcar» siempre a la vista, y respuesta abierta.
- Ocho sprints de 15 minutos por tema con los mismos ejercicios.
- Puntaje estimado de 400 a 1600 y niveles Emergente, En desarrollo, Satisfactorio y Competente en lugar de porcentajes; el progreso es el último simulacro (ADR [examen/0004](examen/decisiones/0004-niveles-por-competencias.md)).
- CI: el paso que instala el navegador reintenta si falla la red del runner.
- Menos clics: avance automático al responder, teclado y foco en la pregunta; el simulacro baja de 257 a 142 clics (ADR [examen/0005](examen/decisiones/0005-menos-clics-al-responder.md)).

### 10 · Issues de diciembre

Plan para cerrar los issues abiertos de Soham, aprobado el 10 de diciembre. Cada issue tiene además su propio plan, que Soham aprueba antes de empezar (skill `trabajo`). Cada uno va en su rama desde `main`, con su PR y sus horas en [`HORAS-DE-TRABAJO.md`](HORAS-DE-TRABAJO.md). `feat/simulacro-real` se queda como está.

**Una sola revisión para Iván:** los PR de esta fase apuntan a la rama de integración `entrega/diciembre` (como en ADR [general/0004](general/decisiones/0004-fases-por-rama-de-integracion.md)). Se fusionan ahí cuando pasa el CI, sin borrar ramas, y un solo PR `entrega/diciembre` → `main` es el que revisa Iván.

| # | Issue | Rama | Depende de | Horas | Estado |
| :-- | :--- | :--- | :--- | :---: | :--- |
| 0 | Skill `trabajo` y horas | `chore/skill-trabajo` | — | 0,5 | En PR [#49](https://github.com/ivanalexfa/K-Test/pull/49) |
| 1 | [#24](https://github.com/ivanalexfa/K-Test/issues/24) Colores y fuentes Key: manuales visuales de Key y de K-Test | `docs/manuales-marca` | — | 0,5 | En PR [#50](https://github.com/ivanalexfa/K-Test/pull/50) |
| 2 | [#42](https://github.com/ivanalexfa/K-Test/issues/42) Página 404 (diseño B, bloque azul) | `feat/pagina-404` | — | 2 | En PR [#51](https://github.com/ivanalexfa/K-Test/pull/51) |
| 3 | [#28](https://github.com/ivanalexfa/K-Test/issues/28) FAQ en la landing y landing interactiva | `feat/landing-faq` | preguntas y respuestas de Soham | 2 | En PR [#53](https://github.com/ivanalexfa/K-Test/pull/53) |
| 4 | [#41](https://github.com/ivanalexfa/K-Test/issues/41) SEO (imagen B, títulos y robots) | `feat/seo` | — | 3 | En PR [#54](https://github.com/ivanalexfa/K-Test/pull/54) |
| 5 | [#44](https://github.com/ivanalexfa/K-Test/issues/44) Skills de diseño y revisión | `chore/skills-diseno`, `feat/pulido-diseno` | — | 6 | Skills y auditoría en PR [#55](https://github.com/ivanalexfa/K-Test/pull/55); los 16 arreglos en PR [#56](https://github.com/ivanalexfa/K-Test/pull/56); movimiento y lo bueno de cada skill en PR [#57](https://github.com/ivanalexfa/K-Test/pull/57); movimiento del ecosistema Apple en PR [#58](https://github.com/ivanalexfa/K-Test/pull/58); modo oscuro en PR [#59](https://github.com/ivanalexfa/K-Test/pull/59); última pasada de Impeccable y Taste en `feat/pendientes-diseno` |
| 5b | Perfil del estudiante, apariencia solo en el perfil y tarjetas centradas (revisión de Soham al PR #62) | `feat/perfil-estudiante` | — | 4 | En revisión (ADR estudiante/0002) |
| L1 | Legal: términos, privacidad y aceptación al primer ingreso (#37) | `feat/legal-terminos` → `feat/legal` | — | 5 | En PR [#65](https://github.com/ivanalexfa/K-Test/pull/65) (ADR general/0012) |
| L2 | Legal: borrar la cuenta desde el perfil, descargar los datos y borrado a los 4 meses (#38) | `feat/legal-datos` → `feat/legal` | — | 5 | En PR (ADR general/0013) |
| L3 | Legal: aviso de puntaje estimado y revisión de licencias (#39) | `feat/legal-avisos` → `feat/legal` | — | 3 | En PR (ADR general/0014) |
| 6 | [#25](https://github.com/ivanalexfa/K-Test/issues/25) Formato de pregunta con feedback | `feat/formato-feedback` | — | 3 | Hecho en `feat/simulacro-key-lectura-redaccion`: «Explicación» en el solucionario (ADR examen/0006) |
| 7 | [#46](https://github.com/ivanalexfa/K-Test/issues/46) 9 sprints con feedback | `feat/sprints-propios` | #25 | 12 | Se cierra con 13 sprints en `feat/simulacro-key-v4`: uno por lectura (5), por segmento (4) y por área de Matemáticas (4), todos con retroalimentación (ADR examen/0007) |
| 8 | [#48](https://github.com/ivanalexfa/K-Test/issues/48) Simulacro propio con feedback | `feat/simulacro-propio` | #25 y #46 | 20+ | Las tres partes de Key en su v4, con Matemáticas de la skill `paa-matematicas`, en `feat/simulacro-key-v4` (ADR examen/0007). Falta decidir qué se hace con los documentos y las figuras de la Prueba de práctica, que siguen en el repo |
| 9 | [#39](https://github.com/ivanalexfa/K-Test/issues/39) Aviso de puntaje y licencias | `docs/aviso-y-licencias` | después de #48 | 3 | Pendiente |
| 10 | [#37](https://github.com/ivanalexfa/K-Test/issues/37) Términos y privacidad (con Iván) | `feat/legal-terminos` | reunión con Key del lunes 14 de diciembre | 6 | Pendiente |

Ya decidido:
- **#42:** el botón de la 404 lleva al inicio del rol si hay sesión; si no, a la landing.
- **#28:** las preguntas y respuestas las da Soham. Van en una lista desplegable como la del sitio de Key, arriba del bloque de admisiones.
- **#41:** lo hace Claude (antes lo iba a hacer Soham).
- **#24:** en vez de esperar el manual de Key, dos manuales visuales en `docs/marca/manuales/` (ADR marca/0004). El producto se escribe **K-Test**.
- **Horas:** un archivo por PR en `docs/horas/`, para que los PR no choquen.

Por decidir al empezar cada issue (con opciones y capturas): el diseño de la 404, la imagen para compartir y los títulos, qué skills de diseño se instalan, el formato del feedback y qué pasa con los 8 sprints actuales.

## Análisis de marca (resumen)

Medido el 10 de noviembre de 2026 en keyinstitute.com (a 1440 px), `admisiones.keyinstitute.com`, `info.keyinstitute.com/admisiones` e Instagram `@keyinstitute.sv`. El detalle completo y las decisiones están en [`marca/DESIGN.md`](marca/DESIGN.md).

**Colores**

| Rol | Valores |
| :--- | :--- |
| Principales | Negro `#000000`, blanco `#FFFFFF`, azul Key `#006DFF` |
| Grises | `#111111`, `#333333` (texto), `#E3E7E8` (footer), `#F5F7FA` (fondos suaves) |
| Carreras (solo acentos, sobre todo en la landing) | Morado `#9746FF` / `#8521D9`, verde `#31E083`, amarillo `#F5F500`, naranja `#FFA04C` |
| Degradado | `linear-gradient(90deg, #006DFF, #FBD2FF 63%, #F5F500)`, como franja bajo las barras negras |

Amarillo y verde no llevan texto blanco (no llegan a AA); Key usa texto negro sobre ellos.

**Tipografía:** Albert Sans (300–700) en todo.

| Uso | Tamaño / interlineado | Peso |
| :--- | :--- | :--- |
| Titular gigante | 85/89 px, `letter-spacing: -0.48px` | 700 |
| Titular en mayúsculas | 60/80 px | 400 |
| Subtítulo grande | 45/51 px | 300 |
| Título de sección | 42–45/55 px | 500 |
| Texto | 20/30 px | 400 |
| Etiqueta con viñeta («• Qué es Key») | 16/20 px | 700 |

**Layout:** casi de borde a borde (1345 px de contenido y unos 40 px de margen); textos largos de máximo 940 px; secciones de 460 a 1100 px de alto; bordes finos de 0.8 px en negro en lugar de sombras; menú hecho de celdas con borde.

**Componentes:** botones en pastilla (radio `100px`) de 49 o 72 px de alto, azul o negro con texto blanco; campos cuadrados de 40 px con borde de 0.8 px. Hover de 0.2 s con un leve rebote: `cubic-bezier(0.175, 0.885, 0.32, 1.275)`.

**Fotos:** en el sitio, blanco y negro alternado con bloques de color plano y un video en el hero. En Instagram, a color: estudiantes en laboratorio, proyectos (Fórmula SAE, Electro Radar, Key Week) y eventos (KREA, Entropy Hack). Campaña actual: «The Do Generation».

**Referencias de flujo:** simulador del Tec (hero con foto, tres beneficios, «¿Por qué estudiar…?», proceso de admisión, CTA final) y Aprendo Libre (el dashboard con todo a la vista).

## Pendientes para la reunión con Iván

- Login único con el portal de admisiones de Key: requiere a TI de Key.
- Fotos oficiales y el visto bueno de Key para usar su logo, textos y fotos (el logo en vector ya se tomó del sitio).
- `SPEC.md` describe otro stack (React 19, Supabase, Zustand, Recharts): hay que actualizarlo.
- ~~`data/paa_platform.sqlite` está en git~~: sale del repo en #69 (ADR general/0015).
- Lint del backend (`server/`, `scripts/`) y los `any` que quedan en `src/`.
- Ya no se pide el ciclo de admisión al estudiante: los filtros por ciclo del portal del docente verán vacíos a los estudiantes nuevos. ¿Se quita el filtro o el ciclo sale de otro lado (portal de admisiones)?
