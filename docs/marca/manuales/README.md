# Manuales de marca

Dos páginas visuales (ADR [marca/0004](../decisiones/0004-manuales-de-marca.md)):

| Manual | Qué tiene | Abrir en local |
| :--- | :--- | :--- |
| [Key](key/index.html) | Lo que usa Key Institute, medido de su sitio, su portal de admisiones y su Instagram | `http://localhost:5173/docs/marca/manuales/key/` |
| [K-Test](k-test/index.html) | Solo las decisiones propias de K-Test | `http://localhost:5173/docs/marca/manuales/k-test/` |

Con `npm run dev` corriendo, abre la dirección. Si abres el archivo con doble clic, las fotos y los logos también cargan (rutas relativas a `public/brand/`), pero algunas fuentes pueden tardar.

## Archivos

- `comun.css`: tokens (copiados de `src/index.css`) y componentes de los dos manuales.
- `comun.js`: movimiento y utilidades: entradas en orden de lectura, muestras que se llenan, contrastes que cuentan, copiar e índice activo. Respeta «reducir movimiento».
- `plantilla.html`: esqueleto para una página nueva, con un ejemplo de cada componente.
- `k-test/manual.css`: estilos de las maquetas de la plataforma y del examen.

## De dónde sale cada dato

- Valores: [`DESIGN.md`](../DESIGN.md) y `src/index.css`. Son la fuente técnica: si cambia un valor, se cambia allá primero y aquí en el mismo PR.
- Plataforma interna y examen: ADR marca/0003 y examen/0001, 0002, 0004 y 0005.
- Fotos: [`fotos-originales/FUENTES.md`](../fotos-originales/FUENTES.md).
