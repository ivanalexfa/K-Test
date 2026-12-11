import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { cancelarFocoPendiente, dejarFocoPendiente, entradaTerminada } from '../movimiento/foco';

/** Por si la animación de entrada no avisa (movimiento reducido, pestaña en segundo plano). */
const ESPERA_MAXIMA_MS = 900;

/**
 * Al cambiar de pantalla dentro de un portal, pasa el foco al contenido (`#contenido`, con
 * tabIndex -1) para que un lector de pantalla se entere de que la página cambió y el teclado
 * siga desde ahí. Lo hace cuando la pantalla nueva termina de entrar (nunca a mitad de la
 * salida de la vieja). No actúa en la carga inicial ni si algo dentro del contenido ya tomó
 * el foco (por ejemplo, el campo que se enfoca solo en un formulario).
 */
export function useFocoAlNavegar(id = 'contenido'): void {
  const { pathname } = useLocation();
  const anterior = useRef(pathname);
  useEffect(() => {
    if (anterior.current === pathname) return;
    anterior.current = pathname;
    const enfocar = () => {
      const contenido = document.getElementById(id);
      if (!contenido) return;
      const activo = document.activeElement;
      if (activo && activo !== contenido && contenido.contains(activo)) return;
      contenido.focus({ preventScroll: true });
    };
    dejarFocoPendiente(enfocar);
    const espera = window.setTimeout(entradaTerminada, ESPERA_MAXIMA_MS);
    return () => {
      window.clearTimeout(espera);
      cancelarFocoPendiente(enfocar);
    };
  }, [pathname, id]);
}
