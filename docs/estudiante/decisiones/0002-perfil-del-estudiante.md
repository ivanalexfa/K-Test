# 0002 · Perfil del estudiante, apariencia solo ahí y tarjetas centradas

- **Estado:** Aceptada
- **Fecha:** 2026-12-12
- **Módulo:** estudiante
- **Autores:** Soham, con Claude Code

## Contexto

Al revisar la entrega de diciembre (PR #62), Soham pidió tres cambios:
- La landing y la entrada no deben cambiar de color. El selector de apariencia solo debe estar en el perfil.
- «Mis resultados» pasa a ser un perfil al estilo Duolingo: quién eres, cómo vas y cuánto te falta. Mostrar los cuatro niveles con sus rangos en el inicio resultaba sobresaturado.
- Las filas de sprints y de material se veían vacías y corridas, porque guardaban una línea en blanco para la descripción.

Soham eligió entre opciones con capturas: ruta horizontal (A), tarjeta «Sube y aparece» (1), la pestaña se llama «Perfil», ruta más línea de puntajes. No se muestran carrera, ciclo, foto ni distinciones. Las animaciones que ya existen no se tocan.

## Decisión

**1. Apariencia solo en el perfil; pantallas públicas siempre claras** (actualiza ADR general/0010).
- Se quita `BotonApariencia` de la landing, el pie, la entrada, el encabezado del estudiante, el examen y el resultado.
- `rutaSiempreClara(pathname)` (`src/tema/tema.ts`) es la única regla: la landing, `/entrar` y cualquier URL que no sea del portal, del examen ni de resultados (la 404) van en claro, sin importar lo guardado. El script de `index.html` repite la regla para que no parpadee, y la barra del sistema (`theme-color`) la sigue.
- Un efecto del router (`TemaPorRuta` en `App.tsx`) vuelve a aplicar el tema al navegar. Ese cambio es instantáneo; el fundido con View Transitions queda solo para cuando la persona elige.
- El portal y el examen respetan la preferencia guardada (Claro, Oscuro o Automático). La preferencia no se borra al pasar por una pantalla pública.
- **El docente** no tiene perfil: su encabezado conserva el botón compacto (`EncabezadoPortal` con `conApariencia`). Queda pendiente darle uno.

**2. Perfil en `/inicio/perfil`** (antes `/inicio/resultados`, que ahora redirige). La pestaña pasa a «Perfil» con el ícono `UserRound`, también en la barra de abajo del celular. De arriba abajo:
1. Cabecera: círculo azul Key de 72 px con la inicial, el nombre y «Nivel · puntaje puntos» (o «Aún sin nivel»).
2. Cuatro datos: puntaje máximo, último puntaje, nivel máximo y pruebas hechas (2×2 en celular, cuatro columnas en escritorio). Los números ruedan con `NumeroRodante`; sin dato, «—».
3. Ruta de niveles (`RutaNiveles`): cuatro nodos, la línea recorrida en azul que se llena con un resorte al entrar y tu nivel con un halo. Debajo, «Te faltan N puntos para X», «Llegaste a la meta» o «Haz un simulacro para ver tu nivel». Es una lista ordenada con `aria-current="step"`; con «reducir movimiento» aparece ya llena.
4. Línea de puntajes (`LineaPuntajes`): SVG propio con un punto por simulacro, franjas suaves por nivel y una tabla `sr-only` para lectores de pantalla. Con menos de dos simulacros, un texto corto.
5. Historial (la tabla de siempre) y la sección «Apariencia» con `SelectorApariencia`.

Los cálculos (máximo, último, nivel máximo, cuántos faltan) están en `src/estado/perfil.ts`, con pruebas. Solo cuentan los simulacros con respuestas, como el resto del progreso (ADR examen/0004).

En **Inicio**, la tarjeta de resultados deja los cuatro rangos y muestra tu nivel, cuánto falta y el enlace «Ver perfil». `EscalaNiveles` se queda porque la sigue usando el resultado del examen.

**3. Tarjetas centradas que suben al acercar el cursor** (sprints y material, en Pruebas, Material e Inicio).
- En reposo: celdas de 176 px de alto en una cuadrícula de líneas finas (2 a 4 columnas), con el ícono, el título y los datos centrados y sin línea en blanco reservada. Radio 0.
- Con ratón (`raton:`), tras la intención de hover de `useDetalleFila` (150 ms la primera vez, instantáneo entre tarjetas) o con el foco del teclado: el bloque central sube 24 px con un resorte (`RESORTE_TARJETA`) y la descripción entra desde abajo con opacidad. La tarjeta no cambia de tamaño.
- Táctil: queda centrada y la descripción sigue en la vista previa al mantener presionado.
- El detalle completo sigue en `aria-describedby` (un `span` `sr-only`). Los enlaces y botones se mantienen, miden más de 44 px y conservan la pulsación con peso (`data-peso="fila"`).

## Alternativas consideradas

- **Ruta vertical o en zigzag como en Duolingo:** más juguetona, pero ocupa mucha pantalla y hay solo cuatro niveles.
- **Dejar el botón de apariencia en los encabezados y solo forzar claro:** deja un control que en esas pantallas no hace nada visible.
- **Hacer la subida con CSS (`linear()`):** más simple, pero un resorte de Motion conserva la velocidad si se interrumpe.
- **Mostrar la descripción dentro de una tarjeta que crece:** mueve lo que hay alrededor.

## Consecuencias

- La preferencia de apariencia ya no se puede cambiar desde la landing ni desde el examen: hay que ir al perfil.
- En Inicio, el material muestra dos tarjetas (antes tres) para que todo siga cabiendo sin scroll en 1440×900.
- Los enlaces viejos a `/inicio/resultados` siguen funcionando.
- Pendiente: un perfil para el docente, y con él quitar el botón compacto de su encabezado.
- Se sabrá que fue un error si los estudiantes no encuentran dónde cambiar la apariencia.
