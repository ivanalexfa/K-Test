# CLAUDE.md

Guía para Claude Code en este repositorio.

**Lee primero [`AGENTS.md`](AGENTS.md):** tiene las reglas del equipo (ramas, PR, commits, comandos y verificación) que comparten Claude Code y Antigravity. Lo que sigue solo agrega lo propio de Claude Code.

## Proyecto

K-test es la plataforma de práctica de la PAA (College Board) para los admitidos de **Key Institute**. Soham lleva el frontend (lo visual y la experiencia de usuario) e Iván el backend; los dos revisan los PR del otro. El plan del rediseño y sus fases está en [`docs/PLAN.md`](docs/PLAN.md).

## Skills del proyecto (`.claude/skills/`)

| Skill | Para qué |
| :--- | :--- |
| `ui-ux-pro-max` | Decisiones de UI/UX, layout, accesibilidad e interacción. Scripts: `python .claude/skills/ui-ux-pro-max/scripts/search.py "<consulta>" --domain ux` (desde la raíz) |
| `design-system` | Tokens en 3 capas, escalas de tipografía y espaciado |
| `brand` | Voz de marca, identidad visual y consistencia |
| `frontend-design` | Dirección visual intencional, que no se vea genérica (Anthropic) |
| `web-design-guidelines` | Revisión de UI contra las Web Interface Guidelines (copia fija en `guidelines.md`) |
| `webapp-testing` | Probar la app en el navegador con Playwright (Anthropic) |
| `trabajo` | Plan antes de cada issue, siempre con la mejor skill (todo lo útil, preguntando a Soham) y, al abrir cada PR, sus horas en `docs/horas/<n.º>.md` (resumen en `docs/HORAS-DE-TRABAJO.md`) |
| `improve-animations`, `review-animations`, `emil-design-eng`, `fix-layout-shift`, `animation-performance` | Auditar y revisar el movimiento, el diseño fino y los saltos de layout (Emil Kowalski, copia fija) |
| `apple-design` | Movimiento fluido al estilo Apple: interrumpible, resortes, origen anclado, rebote en bordes (Emil Kowalski, copia fija) |
| `find-animation-opportunities`, `animate`, `choreograph`, `interrupt-ui` | Buscar dónde animar (y dónde no), construir la animación, coordinar varias a la vez y revisar que se puedan interrumpir (Emil Kowalski, copia fija, sin scripts) |
| `gestures` | Arrastrar, deslizar y hojas que siguen el dedo 1:1 y se pueden interrumpir (Emil Kowalski, copia fija) |
| `mobile-native` | Que la web se sienta nativa en el celular: toques, `100vh`, zoom de inputs, hover pegado (Emil Kowalski, copia fija) |
| `impeccable` | Auditoría y crítica de diseño: tipografía, espaciado, accesibilidad y lo que delata una web hecha con IA (copia fija, sin sus scripts; no correr `init`, `document` ni `new-work`) |
| `vercel-react-view-transitions` | Reglas de transiciones entre pantallas (relación espacial, elemento compartido, dirección al entrar y volver, movimiento reducido). Copia fija: en K-Test se traducen a Motion (React 18), no se usa su API `<ViewTransition>` |
| `design-taste-frontend` | Criterios de «buen gusto» para revisar páginas (Taste, copia fija, sin sus herramientas ni su hook) |
| `paa-lectura` | Crear simulacros de Lectura con el formato y la dificultad de la PAA: textos reales verificados, clave y retroalimentación (skill propia de Key) |
| `paa-redaccion` | Crear simulacros de Redacción (Parte 2) de la PAA con textos reales, clave y retroalimentación (skill propia de Key) |
| `paa-matematicas` | Crear simulacros de Matemáticas (Parte 3) de la PAA: 55 ítems sin calculadora, figuras por script, clave verificada y retroalimentación (skill propia de Key) |

Las skills de terceros tienen su `ORIGEN.md` con el repo, el commit y lo que se dejó fuera (ADR `general/0008`). Para probar en el navegador, `.mcp.json` trae **Playwright MCP**: Claude Code lo pide aprobar la primera vez que se abre el repo.

Precedencia cuando chocan: **marca de Key (`docs/marca/DESIGN.md`) > skills > preferencias generales.** Vale también para las skills de terceros: si Impeccable o Taste proponen otra dirección visual, gana la marca. La accesibilidad (WCAG AA) no se negocia.

## Convenciones del frontend

- React 18 + Vite + TypeScript + Tailwind 4. Íconos: `lucide-react`.
- Textos de la interfaz en español, con mayúscula inicial solamente («Empezar a practicar»).
- Las decisiones se documentan como ADR antes de cerrar el PR (ver `AGENTS.md`).
