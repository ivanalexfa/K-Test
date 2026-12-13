# 0012 · Términos y privacidad propios, con aceptación al primer ingreso

- **Estado:** Aceptada (el texto de los documentos queda pendiente de aprobación de Key)
- **Fecha:** 2026-12-12
- **Módulo:** general
- **Autores:** Soham (decisiones), Claude Code (redacción)

## Contexto

K-Test guarda nombre, correo y resultados, y hay aspirantes menores de edad (#37). La ley que aplica es la de Protección de Datos Personales de El Salvador (Decreto 144 de 2024; el Decreto 659 de 2026 quitó la obligación del delegado para empresas privadas). Key no tiene una política propia publicada que podamos reutilizar. Es una versión beta: se quiere cumplir sin complicarse.

## Decisión

- El texto vive en `docs/legal/*.md` y es la única fuente: `/privacidad` y `/terminos` lo pintan tal cual. Corto y en lenguaje claro, como pide el art. 5 (transparencia).
- La primera vez que alguien entra, antes de ver el portal, marca las casillas (sin marcar de entrada): aceptar los dos documentos, incluido el envío de datos fuera del país (art. 44), y, si es estudiante, elige su edad: «Tengo 18 años o más» o «Tengo menos de 18 y mi madre, padre o tutor leyó esto y está de acuerdo».
- Se guardan `terms_version`, `terms_accepted_at` y la edad declarada (`terms_age`) en `users`. Con `VERSION_LEGAL` nueva se vuelve a pedir.
- Entrar con Google o Microsoft crea la cuenta antes de aceptar. Por eso, la primera vez, «No acepto» la borra en el acto; si solo se cierra la página, se borra a los 7 días (ADR general/0013). Quien ya aceptó una versión anterior ve «Salir» y conserva su historial.
- Las letras (Albert Sans y JetBrains Mono) se sirven desde K-Test y no desde Google Fonts: nadie recibe la IP de quien visita antes de aceptar.
- El servidor también lo exige: sin aceptar, un estudiante no puede guardar intentos ni leer material.
- Sin banner de cookies: solo hay cookie de sesión y almacenamiento necesario para el examen y la apariencia.

## Alternativas consideradas

- **Casilla en la pantalla de entrar, antes de Google o Microsoft:** se vería en cada ingreso, porque antes de entrar no se sabe quién es.
- **Permiso del tutor por correo o formulario firmado:** más prueba, pero pide datos de otra persona y frena el ingreso. Soham pidió no complicarlo en la beta.
- **Copiar un texto de un generador:** largo, en inglés o de otra ley.

## Consecuencias

- La declaración del tutor **no verifica** que el permiso exista (arts. 26, 27 y 42). Es el riesgo que se acepta en la beta; Key debe confirmarlo antes de abrir K-Test al público.
- Responsable: Instituto Kriete de Ingeniería y Ciencias (Key Institute); contacto `admisiones@keyinstitute.edu.sv`. Los dio Soham el 12 de diciembre de 2026.
- Los resultados de K-Test no se usan para decidir la admisión (Soham, 12 de diciembre de 2026). Los textos lo dicen.
- Cuando Key apruebe el texto, se quita «Borrador» y se cambia `VERSION_LEGAL`, para que todos acepten el texto final.
- Al cambiar un texto hay que cambiar `src/legal/version.ts`.

## Cómo se investigó

Skills consultadas (Apache-2.0, leídas como guía, sin copiarlas al repo): `privacy-legal` e `ip-legal` de `anthropics/claude-for-legal` (commit 4a6c651) y `legal/compliance-check` de `anthropics/knowledge-work-plugins` (commit ac1fedc). Son de otras jurisdicciones (GDPR, CCPA): se usó su método (inventario de datos, derechos, encargados, licencias una por una) y el contenido legal salió del texto de la ley.
