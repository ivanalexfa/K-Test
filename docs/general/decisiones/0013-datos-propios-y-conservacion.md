# 0013 · Cada estudiante borra y descarga sus datos; las cuentas duran 4 meses

- **Estado:** Aceptada
- **Fecha:** 2026-12-12
- **Módulo:** general
- **Autores:** Soham (decisiones), Claude Code (implementación)

## Contexto

La ley da derecho a ver, llevarse y borrar los datos (arts. 8, 10 y 14) y pide conservarlos solo lo necesario (art. 5). El #38 pedía un formulario o correo de solicitudes, una acción del docente y pruebas; el 9 de diciembre se fijaron 4 meses de conservación.

## Decisión

- **Sin formulario:** en el Perfil, el estudiante descarga sus datos (JSON) y borra su cuenta con confirmación. El correo de contacto queda en la política para todo lo demás.
- **Docente:** «Eliminar estudiante» en la ficha, con confirmación.
- **4 meses desde que se crea la cuenta** (no desde el último uso): se borran la cuenta y sus intentos. Las cuentas docentes no vencen. El Perfil muestra la fecha exacta del borrado.
- **7 días sin aceptar:** una cuenta de estudiante creada desde el 12 de diciembre de 2026 que nunca aceptó los términos se borra a los 7 días. Las anteriores solo siguen la regla de 4 meses, para no borrar de golpe a quienes entraron antes de que se pidiera aceptar.
- El borrado corre con una tarea diaria de Vercel (`vercel.json`, `CRON_SECRET`) y, por si falta el secreto, también a lo sumo una vez al día cuando alguien usa la API en producción. Cada instancia lo revisa como mucho una vez por hora, para no sumar una escritura a cada petición. En local no borra nada.
- Las cuentas docentes no se borran solas desde la app: se llevarían el material publicado.

## Alternativas consideradas

- **Formulario de solicitudes:** alguien tendría que atenderlo a mano en 20 días hábiles.
- **4 meses sin actividad:** guarda más tiempo del que se decidió y exige registrar la última visita.
- **Marcar como borrado sin eliminar:** no cumple la eliminación.

## Consecuencias

- El borrado es definitivo: no hay papelera. Las copias de seguridad de Turso siguen su propio ciclo.
- Un aspirante que siga practicando después de 4 meses pierde su historial y empieza de cero.
- Hay que definir `CRON_SECRET` en Vercel.
