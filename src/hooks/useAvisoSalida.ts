import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

/**
 * Avisa antes de dejar una página con cambios sin guardar, sin pasar a un router de datos.
 * Mientras `activo` es true cubre: cerrar o recargar la pestaña (beforeunload), cualquier enlace
 * interno de la app (clic capturado en el documento), los elementos con `data-aviso-salida`
 * (por ejemplo «Salir» de la sesión) y el botón Atrás del navegador (una entrada centinela en
 * el historial). La confirmación la pinta quien use el hook con `abierto`, `seguir` y `salir`.
 */
export function useAvisoSalida(activo: boolean) {
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const pendiente = useRef<(() => void) | null>(null);
  const omitir = useRef(false);

  const pedir = useCallback((accion: () => void) => {
    pendiente.current = accion;
    setAbierto(true);
  }, []);

  // Cerrar o recargar la pestaña.
  useEffect(() => {
    if (!activo) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [activo]);

  // Enlaces internos y botones marcados.
  useEffect(() => {
    if (!activo) return;
    const alHacerClic = (e: MouseEvent) => {
      if (omitir.current || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const origen = e.target instanceof Element ? e.target : null;
      if (!origen) return;

      const marcado = origen.closest<HTMLElement>('[data-aviso-salida]');
      if (marcado) {
        e.preventDefault();
        e.stopPropagation();
        pedir(() => {
          omitir.current = true;
          marcado.click();
          omitir.current = false;
        });
        return;
      }

      const enlace = origen.closest<HTMLAnchorElement>('a[href]');
      if (!enlace || enlace.hasAttribute('download')) return;
      if (enlace.target && enlace.target !== '_self') return;
      const url = new URL(enlace.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return; // ancla en la misma página
      e.preventDefault();
      e.stopPropagation();
      pedir(() => {
        // Si está la entrada centinela de «Atrás», se reemplaza para no dejarla en el historial.
        const centinela = (history.state as { avisoSalida?: boolean } | null)?.avisoSalida;
        navigate(url.pathname + url.search + url.hash, { replace: !!centinela });
      });
    };
    document.addEventListener('click', alHacerClic, true);
    return () => document.removeEventListener('click', alHacerClic, true);
  }, [activo, navigate, pedir]);

  // Botón Atrás: una entrada centinela con la misma URL; al retroceder nos quedamos en la página.
  useEffect(() => {
    if (!activo) return;
    const marca = (history.state as { avisoSalida?: boolean } | null)?.avisoSalida;
    const poner = () => history.pushState({ ...(history.state ?? {}), avisoSalida: true }, '', window.location.href);
    if (!marca) poner();
    // Señal estable: el centinela ya está en el historial y «Atrás» será interceptado.
    document.documentElement.setAttribute('data-aviso-salida-listo', '');
    const alRetroceder = () => {
      pedir(() => {
        window.removeEventListener('popstate', alRetroceder);
        history.go(-1);
      });
    };
    window.addEventListener('popstate', alRetroceder);
    return () => {
      window.removeEventListener('popstate', alRetroceder);
      document.documentElement.removeAttribute('data-aviso-salida-listo');
    };
  }, [activo, pedir]);

  const seguir = useCallback(() => {
    const eraAtras = pendiente.current && history.state && !(history.state as { avisoSalida?: boolean }).avisoSalida;
    pendiente.current = null;
    setAbierto(false);
    // Si el aviso vino de Atrás, se repone el centinela que ese gesto consumió.
    if (eraAtras) history.pushState({ ...(history.state ?? {}), avisoSalida: true }, '', window.location.href);
  }, []);

  const salir = useCallback(() => {
    const accion = pendiente.current;
    pendiente.current = null;
    setAbierto(false);
    accion?.();
  }, []);

  return { abierto, seguir, salir, pedir };
}
