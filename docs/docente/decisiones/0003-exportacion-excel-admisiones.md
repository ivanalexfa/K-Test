# 0003 · Exportación nativa a Excel (.xlsx) para Admisiones

- **Estado:** Aceptada
- **Fecha:** 2026-12-12
- **Módulo:** docente
- **Autores:** Iván Figueroa, con Antigravity

## Contexto

Admisiones necesita descargar en Excel la información filtrada que consulta en el portal docente (**Estudiantes** e **Intentos**, issue **#45**) sin depender de exportaciones manuales ni problemas de codificación de tildes o separadores CSV.

Restricciones técnicas y de seguridad:
1. El entorno serverless (`api/index.js`) debe mantenerse ligero y sin nuevas dependencias externas vulnerables.
2. Solo usuarios con rol `teacher` pueden exportar datos de terceros (`student`), respetando el aislamiento entre estudiantes y los límites de peticiones existentes.
3. Las filas exportadas deben coincidir exactamente con los filtros activos en la URL del portal (`?q=`, `?ciclo=`, `?nivel=`, `?prueba=`) y neutralizar cualquier intento de inyección de fórmulas al abrirse en Excel.

## Decisión

1. **Generador nativo `.xlsx` sin dependencias (`server/xlsx.ts`):** se genera un paquete ECMA-376 OOXML válido (`[Content_Types].xml`, `_rels/.rels`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/styles.xml`, `xl/worksheets/sheet1.xml`) comprimido con `node:zlib` (`deflateRawSync`). Incluye fila de encabezados fija con relleno gris claro (`#F5F7FA`), anchos automáticos, filtro automático y diferenciación entre celdas numéricas (`t="n"`) y cadenas (`t="inlineStr"`). Toda cadena que empiece por `=`, `+`, `-`, `@`, `\t` o `\r` se neutraliza con un apóstrofe inicial (`sanitizeExcelFormula`).
2. **Paridad de filtros y cálculos (`server/exportExcel.ts`):** reutiliza `src/estado/puntaje.ts` (`nivelDe`, `escalaArea`, `puntajeDeIntento`, `nombreNivelDeIntento`, `contestadas`) para que el puntaje y el nivel exportados coincidan con lo mostrado en pantalla. La columna `Carrera` en Estudiantes queda reservada con `'Sin definir'` mientras se implementa **#29**.
3. **Endpoints exclusivos para docentes (`server/apiPlugin.ts`):**
   - `GET /api/export/students` (`q`, `ciclo`, `nivel`) → `ktest-estudiantes-YYYY-MM-DD.xlsx`
   - `GET /api/export/attempts` (`q`, `prueba`, `nivel`) → `ktest-intentos-YYYY-MM-DD.xlsx`
   Ambos responden `401 UNAUTHENTICATED` sin sesión y `403 FORBIDDEN_ROLE` a estudiantes en todos los entornos, aplican límite `read:export` (20 peticiones/minuto/usuario) y emiten `Cache-Control: no-store`.
4. **Interfaz en el portal docente (`PaginaEstudiantesDocente`, `PaginaIntentosDocente`):** ambos encabezados incorporan la acción «Descargar en Excel» mediante `Pastilla variante="borde"`, enviando los filtros activos y mostrando alerta accesible en caso de error.

## Alternativas consideradas

- **Exportación CSV con BOM UTF-8:** requiere menos código, pero Excel en español puede fallar al detectar `;` vs `,` según la configuración regional de Windows y no conserva anchos ni tipos numéricos ni filtros automáticos.
- **Dependencias como `exceljs` o `xlsx`:** añaden megabytes de código de terceros al bundle serverless y amplían la superficie de auditoría (`npm audit`), cuando solo se requiere generar hojas planas de solo escritura.

## Consecuencias

- Admisiones descarga archivos `.xlsx` listos para abrir y filtrar en Excel con tildes y cifras numéricas intactas.
- Cualquier campo nuevo del estudiante (como `carrera` en **#29**) o nuevo filtro en el portal debe reflejarse en `server/exportExcel.ts` para conservar paridad.
- La cobertura automatizada vive en `src/components/docente/exportacion.test.ts`, `scripts/test-api.mjs` (Sección 7) y `e2e/exportacion.spec.ts`.
