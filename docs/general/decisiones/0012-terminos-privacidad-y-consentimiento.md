# 0012 · Términos y privacidad propios, con aceptación al primer ingreso

- **Estado:** Aceptada (el texto de los documentos queda pendiente de aprobación de Key)
- **Fecha:** 2026-12-12
- **Módulo:** general
- **Autores:** Soham (decisiones), Claude Code (redacción)

## Contexto

K-Test guarda nombre, correo y resultados, y hay aspirantes menores de edad (#37). La ley que aplica es la de Protección de Datos Personales de El Salvador (Decreto 144 de 2024; el Decreto 659 de 2026 quitó la obligación del delegado para empresas privadas). Key no tiene una política propia publicada que podamos reutilizar. Es una versión beta: se quiere cumplir sin complicarse.

## Decisión

- El texto vive en `docs/legal/*.md` y es la única fuente: `/privacidad` y `/terminos` lo pintan tal cual. Corto y en lenguaje claro, como pide el art. 5 (transparencia).
- La primera vez que alguien entra, antes de ver el portal, marca las casillas (sin marcar de entrada): aceptar los dos documentos, incluido el envío de datos fuera del país (art. 44), y, si es estudiante, «soy mayor de 18 o mi madre, padre o tutor está de acuerdo».
- Se guardan `terms_version` y `terms_accepted_at` en `users`. Con `VERSION_LEGAL` nueva se vuelve a pedir.
- El servidor también lo exige: sin aceptar, un estudiante no puede guardar intentos ni leer material.
- Sin banner de cookies: solo hay cookie de sesión y almacenamiento necesario para el examen y la apariencia.

## Alternativas consideradas

- **Casilla en la pantalla de entrar, antes de Google o Microsoft:** se vería en cada ingreso, porque antes de entrar no se sabe quién es.
- **Permiso del tutor por correo o formulario firmado:** más prueba, pero pide datos de otra persona y frena el ingreso. Soham pidió no complicarlo en la beta.
- **Copiar un texto de un generador:** largo, en inglés o de otra ley.

## Consecuencias

- La declaración del tutor **no verifica** que el permiso exista (arts. 26, 27 y 42). Es el riesgo que se acepta en la beta; Key debe confirmarlo antes de abrir K-Test al público.
- Los documentos nombran como responsable a «Key Institute» y dan `admisiones@keyinstitute.com`: Key debe confirmar la razón social y el correo.
- Al cambiar un texto hay que cambiar `src/legal/version.ts`.

## Cómo se investigó

Skills consultadas (Apache-2.0, leídas como guía, sin copiarlas al repo): `privacy-legal` e `ip-legal` de `anthropics/claude-for-legal` (commit 4a6c651) y `legal/compliance-check` de `anthropics/knowledge-work-plugins` (commit ac1fedc). Son de otras jurisdicciones (GDPR, CCPA): se usó su método (inventario de datos, derechos, encargados, licencias una por una) y el contenido legal salió del texto de la ley.
