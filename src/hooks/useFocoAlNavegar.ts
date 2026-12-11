import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/**
 * Al cambiar de pantalla dentro de un portal, pasa el foco al contenido (`#contenido`, con
 * tabIndex -1) para que un lector de pantalla se entere de que la página cambió y el teclado
 * siga desde ahí. No actúa en la carga inicial ni si algo dentro del contenido ya tomó el foco
 * (por ejemplo, el campo que se enfoca solo en un formulario).
 */
export function useFocoAlNavegar(id = 'contenido'): void {
  const { pathname } = useLocation();
  const anterior = useRef(pathname);
  useEffect(() => {
    if (anterior.current === pathname) return;
    anterior.current = pathname;
    const contenido = document.getElementById(id);
    if (!contenido) return;
    const activo = document.activeElement;
    if (activo && activo !== contenido && contenido.contains(activo)) return;
    contenido.focus({ preventScroll: true });
  }, [pathname, id]);
}
