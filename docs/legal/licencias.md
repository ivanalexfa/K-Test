# Licencias y derechos de lo que usa K-Test

Revisión del 12 de diciembre de 2026 (#39). Es una revisión técnica, no un dictamen legal: lo marcado como pendiente lo decide Key.

## Antes de publicar para aspirantes

| Qué | Situación | Qué hace falta |
| :--- | :--- | :--- |
| Preguntas, claves y figuras del simulacro (`src/data/simulacroPaa.json`, `api/`, `public/simulacro/figuras/`) | Pruebas propias de Key (ADR examen/0007). | Servir las preguntas sin clave y calificar en el servidor (ADR examen/0009) |
| Transcripciones del examen oficial del College Board | Quitadas del repo (ADR examen/0009) | Decidir la visibilidad del repo y el historial |
| Fotos de la landing e imagen para compartir (`public/brand/fotos/`, `public/og/`) | Tomadas del Instagram de Key, autorizadas solo para el prototipo (`docs/marca/fotos-originales/FUENTES.md`) | Fotos oficiales, visto bueno de Key y permiso de imagen de quienes salen (con tutor si son menores) |
| Logos e íconos de carreras de Key (`public/brand/key/`) | Tomados del sitio de Key | Visto bueno de Key |
| Marcas «College Board» y «PAA» | Se nombran solo para decir para qué examen se practica, con aviso de no afiliación | Que Key confirme si tiene algún acuerdo |

## Librerías que llegan al navegador o al servidor

Todas permiten uso comercial y ninguna obliga a publicar el código. Piden conservar su aviso de copyright, que va en cada paquete.

| Licencia | Paquetes (incluidos los indirectos) |
| :--- | :--- |
| MIT | react, react-dom, react-router, motion, framer-motion, motion-dom, motion-utils, katex, @azure/msal-browser, @azure/msal-common, commander, cookie, set-cookie-parser, loose-envify, js-tokens, scheduler |
| ISC | lucide-react |
| OFL-1.1 (letras) | @fontsource/albert-sans, @fontsource/jetbrains-mono |

Para repetir la revisión: `npm ls --omit=dev --all` y el campo `license` de cada paquete. Las herramientas de desarrollo (Vite, TypeScript, Playwright, etc.) no se distribuyen con la app.

## Tipografías, mapa y herramientas

| Qué | Licencia | Nota |
| :--- | :--- | :--- |
| Albert Sans y JetBrains Mono | SIL Open Font License 1.1 | Vienen en `@fontsource/*` y se sirven desde K-Test (ADR general/0016): ningún tercero recibe la IP de quien visita |
| Fuentes de KaTeX | SIL Open Font License 1.1 | Vienen con `katex` |
| Mapa del Complejo FEPADE (`public/brand/mapa-fepade.webp`) | Datos de OpenStreetMap, ODbL | Lleva el crédito «© Colaboradores de OpenStreetMap» con enlace a su licencia |
| Skills de terceros (`.claude/skills/`) | La de cada carpeta (`LICENSE` y `ORIGEN.md`) | No forman parte de la app |

## Textos que hay que poder sostener

- «Para ser admitido 1000» y «Para aplicar a beca 1100» (preguntas frecuentes): los dio Soham el 17/12/2026; confirmar con Admisiones.
- «Modelo diseñado junto al Tec de Monterrey» (¿Por qué estudiar en Key?): confirmar que Key autoriza decirlo así.
