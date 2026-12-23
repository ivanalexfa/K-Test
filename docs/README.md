# Documentación de K-test

Aquí vive el porqué de lo que construimos. El código dice *qué* hace el sistema; estos documentos dicen *por qué* se decidió así, para que Iván, Soham o cualquier agente puedan seguir el hilo sin preguntar.

## Cómo está organizada

```
docs/
├── README.md              ← este índice
├── PLAN.md                ← plan del rediseño del frontend, por fases
├── HORAS-DE-TRABAJO.md    ← resumen de horas; cada PR trae docs/horas/<n.º>.md (skill trabajo)
├── seguridad.md           ← auditoría de seguridad previa al lanzamiento (#40)
├── general/auditoria-diseno-2026-12.md ← auditoría de diseño del #44 (hallazgos para elegir)
├── entrega/               ← resumen de la entrega: capturas de antes y después y pendientes
├── plantilla-adr.md       ← copia esta plantilla para cada decisión nueva
├── general/decisiones/    ← flujo de trabajo, herramientas, arquitectura
├── marca/                 ← DESIGN.md (sistema de diseño), manuales visuales y sus decisiones
├── landing/decisiones/
├── acceso/decisiones/     ← login y roles
├── estudiante/decisiones/ ← dashboard y portal del estudiante
├── docente/decisiones/
└── examen/decisiones/     ← preguntas, examen y resultados
```

Cada módulo tiene sus propias decisiones. Una carpeta se crea cuando llega su primera decisión.

## Decisiones (ADR)

Un ADR (*Architecture Decision Record*) es un archivo corto por decisión: contexto, decisión, alternativas y consecuencias. Se numeran por módulo (`0001-…`, `0002-…`) y no se borran: si una decisión cambia, se escribe una nueva que la reemplaza y la anterior pasa a «Reemplazada por …».

### General

| # | Decisión | Estado |
| :--- | :--- | :--- |
| [0001](general/decisiones/0001-flujo-de-trabajo-ramas-y-pr.md) | Flujo de trabajo: ramas por tarea, rama de integración y PR siempre | Aceptada; precisada por 0004 |
| [0002](general/decisiones/0002-calidad-lint-y-pruebas.md) | Calidad: ESLint, Vitest, Playwright y CI en cada PR | Aceptada |
| [0003](general/decisiones/0003-skills-del-proyecto.md) | Skills de agente dentro del repositorio | Aceptada |
| [0004](general/decisiones/0004-fases-por-rama-de-integracion.md) | Las fases entran a `rediseno/estudiante` y llegan a `main` en pocas entregas | Aceptada |
| [0005](general/decisiones/0005-react-router-y-estado.md) | React Router, una URL por pantalla y el estado en dos contextos | Aceptada; la ruta `*` la precisa 0006 |
| [0006](general/decisiones/0006-pagina-404-propia.md) | Página 404 propia con el bloque azul de Key | Aceptada |
| [0007](general/decisiones/0007-seo-y-vista-previa.md) | SEO: vista previa al compartir, títulos por pantalla y robots.txt | Aceptada |
| [0008](general/decisiones/0008-skills-de-diseno-y-pruebas-en-navegador.md) | Skills de diseño de terceros y pruebas en el navegador | Aceptada |
| [0009](general/decisiones/0009-transiciones-entre-pantallas.md) | Transiciones entre pantallas con Motion | Aceptada |
| [0010](general/decisiones/0010-modo-oscuro.md) | Modo oscuro con apariencia Claro, Oscuro y Automático | Aceptada |
| [0011](general/decisiones/0011-endurecimiento-api-seguridad.md) | Endurecimiento de la API: contraseñas, CORS, límite de peticiones y pruebas | Aceptada |
| [0012](general/decisiones/0012-terminos-privacidad-y-consentimiento.md) | Términos, privacidad y aceptación al primer ingreso | Aceptada |
| [0013](general/decisiones/0013-datos-propios-y-conservacion.md) | Borrar y descargar los datos, y borrado a los 4 meses | Aceptada |
| [0014](general/decisiones/0014-avisos-puntaje-y-licencias.md) | Aviso en todo puntaje y no afiliación con el College Board | Aceptada |
| [0015](general/decisiones/0015-base-local-fuera-del-repo.md) | La base de datos local no va al repositorio | Aceptada |
| [0016](general/decisiones/0016-encabezados-ci-y-auditoria-seguridad.md) | Encabezados HTTP de seguridad, fuentes locales, CI y auditoría | Aceptada |

### Marca

[`marca/DESIGN.md`](marca/DESIGN.md) es el sistema de diseño vivo de K-test como producto de Key Institute. El origen de las fotos está en [`marca/fotos-originales/FUENTES.md`](marca/fotos-originales/FUENTES.md). Los [manuales visuales](marca/manuales/README.md) de Key y de K-Test lo muestran en vivo.

| # | Decisión | Estado |
| :--- | :--- | :--- |
| [0001](marca/decisiones/0001-k-test-usa-la-identidad-de-key.md) | K-test usa la identidad de Key Institute, no una propia | Aceptada |
| [0002](marca/decisiones/0002-tokens-y-colores-de-carrera.md) | Tokens en Tailwind 4 y colores de carrera solo en la landing | Aceptada |
| [0003](marca/decisiones/0003-plataforma-interna-con-lineas-de-key.md) | La plataforma interna usa el estilo de líneas de Key | Aceptada |
| [0004](marca/decisiones/0004-manuales-de-marca.md) | Dos manuales de marca visuales: el de Key y el de K-Test | Aceptada |

### Landing

| # | Decisión | Estado |
| :--- | :--- | :--- |
| [0001](landing/decisiones/0001-estructura-de-la-landing.md) | Estructura de la landing: un solo llamado y la lógica del Tec con el estilo de Key | Aceptada |
| [0002](landing/decisiones/0002-preguntas-frecuentes-y-landing-interactiva.md) | Preguntas frecuentes y una landing que reacciona al cursor | Aceptada |

### Acceso

| # | Decisión | Estado |
| :--- | :--- | :--- |
| [0001](acceso/decisiones/0001-pantalla-de-acceso.md) | Pantalla de acceso como la de Key, con Google y Microsoft al mismo nivel | Aceptada |

### Estudiante

| # | Decisión | Estado |
| :--- | :--- | :--- |
| [0001](estudiante/decisiones/0001-inicio-con-todo-a-la-vista.md) | Inicio del estudiante: el simulacro como acción protagonista y todo a un clic | Aceptada (A1) |
| [0002](estudiante/decisiones/0002-perfil-del-estudiante.md) | Perfil del estudiante, apariencia solo ahí y tarjetas centradas | Aceptada |

### Docente

| # | Decisión | Estado |
| :--- | :--- | :--- |
| [0001](docente/decisiones/0001-portal-docente-con-lineas-de-key.md) | Portal del docente con el estilo de líneas de Key | Reemplazada en su estructura por 0002 |
| [0002](docente/decisiones/0002-portal-docente-por-paginas.md) | Portal del docente por páginas, con la ficha del estudiante como pantalla propia | Aceptada |
| [0003](docente/decisiones/0003-exportacion-excel-admisiones.md) | Exportación nativa a Excel (.xlsx) para Admisiones | Aceptada |
| [0004](docente/decisiones/0004-videos-youtube-en-materiales.md) | Videos y enlaces de YouTube en Material de estudio | Aceptada |

### Examen

| # | Decisión | Estado |
| :--- | :--- | :--- |
| [0001](examen/decisiones/0001-examen-y-solucionario-con-lineas-de-key.md) | Examen y solucionario con el estilo de líneas de Key | Aceptada, ampliada por 0002 |
| [0002](examen/decisiones/0002-examen-sin-adornos.md) | Examen sin adornos: preguntas en celdas y sin íconos decorativos | Aceptada |
| [0003](examen/decisiones/0003-simulacro-con-la-prueba-de-practica.md) | Simulacro con la Prueba de práctica de la PAA y sprints de 15 minutos | Aceptada; Lectura y Redacción cambiadas por 0006, Matemáticas por 0007 |
| [0004](examen/decisiones/0004-niveles-por-competencias.md) | Puntaje de la PAA y niveles por competencias en lugar de porcentajes | Aceptada |
| [0005](examen/decisiones/0005-menos-clics-al-responder.md) | Menos clics al responder: avance automático y teclado | Aceptada |
| [0006](examen/decisiones/0006-lectura-y-redaccion-de-key.md) | Lectura y Redacción con las pruebas de Key, retroalimentación por pregunta y sprints por lectura | Aceptada; versiones, ids y Segmento III cambiados por 0007 |
| [0007](examen/decisiones/0007-simulacro-key-v4-con-matematicas.md) | Simulacro con las pruebas v4 de Key en las tres partes y sprints por área de Matemáticas | Aceptada |
| [0008](examen/decisiones/0008-respuesta-abierta-guiada.md) | Entrada digital simplificada y guía visual animada para respuesta abierta | Aceptada |
| [0009](examen/decisiones/0009-documentos-confidenciales-fuera-del-repo.md) | Los documentos confidenciales del examen no van en el repo | Propuesta |

Guía: [cómo cargar o corregir el simulacro](examen/cargar-simulacro.md).
