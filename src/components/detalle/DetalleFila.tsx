import React, { useEffect, useId, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { useMantenerPresionado } from './useMantenerPresionado';
import { VistaPrevia, type Caja, type ControlesVista } from './VistaPrevia';

/**
 * Detalle progresivo de una fila (DESIGN §9): la fila muestra lo esencial (título y acción) y el
 * resto aparece cuando se pide.
 *
 * - Escritorio (ratón): el detalle se despliega dentro de la propia fila al pasar el cursor
 *   (tras 150 ms; al pasar de una fila a otra, al instante) o con el foco del teclado. El renglón
 *   está reservado, así que la lista no se mueve.
 * - Celular: un toque hace la acción de la fila; mantener presionado ~450 ms abre una vista
 *   previa flotante (`VistaPrevia`) con el detalle y sus botones.
 * - Lectores de pantalla: el detalle siempre está en `aria-describedby`, y el botón «Ver detalle»
 *   (alcanzable con Tab) abre la misma vista previa.
 */

/** Espera antes de mostrar el detalle del primer hover, y ventana en la que pasar a otra fila es instantáneo. */
const ESPERA_MS = 150;
const CONTINUIDAD_MS = 200;
let ultimoCierre = 0;

const conRaton = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Clase de la fila (li o tr): ancla para el botón y sin selección ni menú al mantener en táctil. */
export const claseFilaDetalle = 'relative pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]';

export interface OpcionesDetalle {
  /** Nombre de la fila; es el título de la vista previa. */
  titulo: string;
  /** Una línea con lo más útil (materia · minutos · preguntas). Es lo que se despliega en la fila. */
  resumen: string;
  /** Texto largo (solo en la vista previa y para lectores de pantalla). */
  descripcion?: string;
  /** Pares etiqueta/valor de la vista previa. */
  datos?: [string, React.ReactNode][];
  /** Botones de la vista previa. */
  acciones: (controles: ControlesVista) => React.ReactNode;
}

export function useDetalleFila({ titulo, resumen, descripcion, datos, acciones }: OpcionesDetalle) {
  const idDetalle = useId();
  const [pasando, setPasando] = useState(false);
  const [conFoco, setConFoco] = useState(false);
  const [vista, setVista] = useState<{ caja: Caja; devolver: HTMLElement | null; soltarPrimero: boolean } | null>(null);
  const espera = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(espera.current), []);

  const abrirVista = (fila: HTMLElement, devolver?: HTMLElement | null, soltarPrimero = false) => {
    window.clearTimeout(espera.current);
    setPasando(false);
    const r = fila.getBoundingClientRect();
    const activo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const principal = fila.querySelector<HTMLElement>('a[href],button:not([data-ver-detalle])');
    setVista({
      caja: { top: r.top, left: r.left, width: r.width, height: r.height },
      devolver: devolver ?? (activo && fila.contains(activo) ? activo : principal),
      soltarPrimero,
    });
  };

  const mantener = useMantenerPresionado((fila) => abrirVista(fila, null, true), vista !== null);

  const dentro = (e: React.SyntheticEvent<HTMLElement>) => e.currentTarget.contains(e.target as Node);

  const propsFila = {
    'data-fila-detalle': '',
    'data-abierto': pasando || conFoco,
    ...mantener,
    onPointerEnter(e: React.PointerEvent<HTMLElement>) {
      if (e.pointerType !== 'mouse' || vista || !conRaton()) return;
      window.clearTimeout(espera.current);
      if (performance.now() - ultimoCierre < CONTINUIDAD_MS) setPasando(true);
      else espera.current = window.setTimeout(() => setPasando(true), ESPERA_MS);
    },
    onPointerLeave(e: React.PointerEvent<HTMLElement>) {
      if (e.pointerType !== 'mouse') return;
      window.clearTimeout(espera.current);
      if (pasando) ultimoCierre = performance.now();
      setPasando(false);
    },
    onFocus(e: React.FocusEvent<HTMLElement>) {
      if (dentro(e) && (e.target as HTMLElement).matches(':focus-visible')) setConFoco(true);
    },
    onBlur(e: React.FocusEvent<HTMLElement>) {
      if (!dentro(e) || e.currentTarget.contains(e.relatedTarget as Node | null)) return;
      if (conFoco) ultimoCierre = performance.now();
      setConFoco(false);
    },
  };

  /**
   * El renglón de detalle. Va dentro del contenido de la fila. En ratón queda reservado y se
   * despliega con opacity (150 ms); en táctil es solo para lectores de pantalla.
   */
  const linea = (
    <span
      id={idDetalle}
      data-abierto={pasando || conFoco}
      className="sr-only raton:not-sr-only raton:block raton:h-5 raton:truncate raton:text-sm raton:text-key-texto-suave
        raton:opacity-0 raton:transition-[opacity,translate] raton:duration-150 raton:ease-out raton:motion-safe:translate-y-0.5
        raton:data-[abierto=true]:opacity-100 raton:data-[abierto=true]:motion-safe:translate-y-0"
    >
      {resumen}
      {descripcion && <span className="sr-only">. {descripcion}</span>}
    </span>
  );

  /**
   * Versión de `linea` para las tarjetas centradas: el detalle completo (resumen y descripción)
   * solo para lectores de pantalla; lo visible lo dibuja la propia tarjeta.
   */
  const lineaSr = (
    <span id={idDetalle} className="sr-only">
      {resumen}
      {descripcion && <>. {descripcion}</>}
    </span>
  );

  const elementos = (
    <>
      <button
        type="button"
        data-ver-detalle=""
        aria-label="Ver detalle"
        aria-describedby={idDetalle}
        onClick={(e) => {
          const fila = e.currentTarget.closest<HTMLElement>('[data-fila-detalle]');
          if (fila) abrirVista(fila, e.currentTarget);
        }}
        className="pointer-events-none absolute right-1 top-1 z-10 grid h-8 w-8 place-items-center border-[0.8px] border-key-linea bg-key-blanco text-key-tinta opacity-0
          focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
      >
        <Info aria-hidden="true" className="h-4 w-4" />
      </button>
      {vista && (
        <VistaPrevia
          caja={vista.caja}
          titulo={titulo}
          devolverFoco={vista.devolver}
          soltarPrimero={vista.soltarPrimero}
          onCerrar={() => setVista(null)}
          acciones={acciones}
        >
          <p className="mt-1 text-sm text-key-texto-suave">{resumen}</p>
          {datos && datos.length > 0 && (
            <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5 border-t-[0.8px] border-key-linea pt-4 text-sm">
              {datos.map(([etiqueta, valor]) => (
                <React.Fragment key={etiqueta}>
                  <dt className="text-key-texto-suave">{etiqueta}</dt>
                  <dd className="font-medium text-key-tinta">{valor}</dd>
                </React.Fragment>
              ))}
            </dl>
          )}
          {descripcion && <p className="mt-4 text-base leading-6 text-key-texto">{descripcion}</p>}
        </VistaPrevia>
      )}
    </>
  );

  /** `abierto`: el cursor lleva el tiempo de intención encima, o el foco del teclado está dentro. */
  return { idDetalle, propsFila, linea, lineaSr, elementos, abierto: pasando || conFoco };
}
