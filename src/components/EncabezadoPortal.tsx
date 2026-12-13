import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, m, useReducedMotion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { LogoKey } from './brand/LogoKey';
import { BotonApariencia } from '../tema/SelectorApariencia';
import { useTituloGrande } from '../movimiento/tituloGrande';
import { fondoPestanaDeslizado } from '../movimiento/deslizar';
import { EASE_KEY_SALIDA, RESORTE_LAYOUT } from '../movimiento/transiciones';

/**
 * Encabezado de los portales (estudiante y docente): blanco y fijo, con el logo de Key y un
 * menú de celdas con borde fino, como keyinstitute.com. Cada celda lleva un ícono; la de la
 * sección activa se ensancha, muestra el nombre y se pinta de azul Key. Ver ADR estudiante/0001 y docente/0002.
 */
export interface ItemMenu {
  icono: LucideIcon;
  texto: string;
  ruta: string;
  exacta: boolean;
  /** Otro prefijo de URL que también marca la celda como activa (por ejemplo, la ficha de un estudiante). */
  tambien?: string;
}

interface Props {
  /** Nombre accesible del menú, por ejemplo «Portal del estudiante». */
  etiqueta: string;
  menu: readonly ItemMenu[];
  inicio: string;
  nombre: string;
  detalle?: string;
  /** Botón compacto de apariencia. Solo el docente (aún sin perfil); el estudiante la cambia en su perfil. */
  conApariencia?: boolean;
  onSalir: () => void;
}

/** Pausa antes de mostrar la etiqueta la primera vez (regla de tooltips de Emil). */
const RETRASO_ETIQUETA = 300;
/** Mientras pasa menos de esto entre una pestaña y otra, la etiqueta sale al instante. */
const VENTANA_CALIENTE = 400;

/**
 * Fila de pestañas con ícono. Las inactivas muestran solo el ícono (con su nombre en
 * `aria-label` y una etiqueta flotante al acercar el cursor o con el foco del teclado);
 * la activa se ensancha con ícono y nombre, y su fondo azul se desliza de una a otra.
 * DESIGN §9 (movimiento) y ADR general/0009.
 */
const PestanasPortal: React.FC<{
  menu: readonly ItemMenu[];
  etiqueta: string;
  grupo: string;
  className: string;
  movil?: boolean;
  /** Barra fija abajo (celular): celdas más altas, el nombre de la activa a la vista. */
  barra?: boolean;
}> = ({ menu, etiqueta, grupo, className, movil = false, barra = false }) => {
  const { pathname } = useLocation();
  const reducir = useReducedMotion() ?? false;
  const [conEtiqueta, setConEtiqueta] = useState<string | null>(null);
  const espera = useRef<number>(0);
  const caliente = useRef(false);
  const enfriar = useRef<number>(0);

  useEffect(
    () => () => {
      window.clearTimeout(espera.current);
      window.clearTimeout(enfriar.current);
    },
    [],
  );

  const mostrar = (ruta: string) => {
    window.clearTimeout(espera.current);
    window.clearTimeout(enfriar.current);
    if (caliente.current) setConEtiqueta(ruta);
    else espera.current = window.setTimeout(() => setConEtiqueta(ruta), RETRASO_ETIQUETA);
  };
  const ocultar = () => {
    window.clearTimeout(espera.current);
    setConEtiqueta((actual) => {
      if (actual !== null) {
        caliente.current = true;
        window.clearTimeout(enfriar.current);
        enfriar.current = window.setTimeout(() => {
          caliente.current = false;
        }, VENTANA_CALIENTE);
      }
      return null;
    });
  };

  const activa = (item: ItemMenu) =>
    (item.exacta ? pathname === item.ruta : pathname.startsWith(item.ruta)) ||
    Boolean(item.tambien && pathname.startsWith(item.tambien));

  return (
    <nav aria-label={etiqueta} className={className}>
      <LayoutGroup id={grupo}>
        {menu.map((item) => {
          const esActiva = activa(item);
          const Icono = item.icono;
          const etiquetaVisible = !esActiva && conEtiqueta === item.ruta;
          return (
            <m.div
              key={item.ruta}
              layout
              transition={RESORTE_LAYOUT}
              className={`relative flex ${barra ? 'h-14' : 'h-11'} -ml-[0.8px] first:ml-0
                ${movil ? (esActiva ? 'flex-[2.6_1_auto]' : 'flex-1 min-w-11') : esActiva ? '' : 'w-[52px]'}`}
            >
              {esActiva && (
                <m.span
                  layoutId="pestana-activa"
                  transition={reducir ? { duration: 0.15, ease: 'linear' } : RESORTE_LAYOUT}
                  className="absolute inset-0"
                  aria-hidden
                >
                  {/* Al deslizar el contenido en el celular, el azul acompaña al dedo hacia la pestaña vecina. */}
                  <m.span style={{ x: fondoPestanaDeslizado }} className="absolute inset-0 bg-key-azul" />
                </m.span>
              )}
              <Link
                to={item.ruta}
                aria-label={item.texto}
                aria-current={esActiva ? 'page' : undefined}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse' && window.matchMedia('(hover: hover)').matches) mostrar(item.ruta);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === 'mouse') ocultar();
                }}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) mostrar(item.ruta);
                }}
                onBlur={ocultar}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') ocultar();
                }}
                className={`relative z-10 flex flex-1 items-center border-[0.8px] border-key-linea justify-center gap-2 whitespace-nowrap pulsa-celda
                  ${movil ? 'px-1 text-nota min-[380px]:text-sm' : (esActiva ? 'px-4' : 'px-0') + ' text-base'}
                  focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-azul
                  ${esActiva ? 'text-key-fijo-blanco font-semibold delay-75' : 'text-key-tinta hover:bg-key-gris-claro'}`}
              >
                <m.span layout="position" transition={RESORTE_LAYOUT} className="flex shrink-0">
                  <Icono className="size-5 sm:size-[22px]" strokeWidth={1.75} aria-hidden />
                </m.span>
                <AnimatePresence initial={false} mode="popLayout">
                  {esActiva && (
                    <m.span
                      key="nombre"
                      initial={{ opacity: 0, x: reducir ? 0 : -6 }}
                      animate={{
                        opacity: 1,
                        x: 0,
                        transition: { duration: 0.2, ease: EASE_KEY_SALIDA, delay: 0.06 },
                      }}
                      exit={{ opacity: 0, transition: { duration: 0.08 } }}
                    >
                      {item.texto}
                    </m.span>
                  )}
                </AnimatePresence>
              </Link>
              <AnimatePresence>
                {etiquetaVisible && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-full z-20 mt-2 flex justify-center"
                  >
                    <m.span
                      initial={{ opacity: 0, scale: reducir ? 1 : 0.96 }}
                      animate={{ opacity: 1, scale: 1, transition: { duration: 0.14, ease: EASE_KEY_SALIDA } }}
                      exit={{ opacity: 0, transition: { duration: 0.08 } }}
                      style={{ transformOrigin: 'top center' }}
                      className="whitespace-nowrap bg-key-negro px-2.5 py-1.5 text-nota font-semibold text-key-blanco oscuro:border oscuro:border-key-linea oscuro:bg-key-gris oscuro:text-key-tinta"
                    >
                      {item.texto}
                    </m.span>
                  </span>
                )}
              </AnimatePresence>
            </m.div>
          );
        })}
      </LayoutGroup>
    </nav>
  );
};

export const EncabezadoPortal: React.FC<Props> = ({ etiqueta, menu, inicio, nombre, detalle, conApariencia = false, onSalir }) => {
  const { texto, opacidad, y } = useTituloGrande();
  return (
    <header data-encabezado-fijo className="sticky top-0 z-40 bg-key-blanco border-b-[0.8px] border-key-linea">
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
        <div className="h-16 lg:h-20 flex items-center justify-between gap-2 sm:gap-4">
          <Link
            to={inicio}
            aria-label="K-Test, inicio"
            className="inline-flex min-h-11 shrink-0 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-key-azul max-[379px]:[&_img]:h-7"
          >
            <span className="hidden xl:inline-flex">
              <LogoKey theme="light" variant="full" />
            </span>
            <span className="xl:hidden inline-flex">
              <LogoKey theme="light" variant="mark-only" />
            </span>
          </Link>

          {/* Celular: el título grande de la página se encoge hasta quedar aquí (copia sin rol de título). */}
          <m.span
            aria-hidden
            data-titulo-barra
            style={{ opacity: opacidad, y }}
            className="md:hidden min-w-0 flex-1 truncate text-center font-semibold text-key-tinta"
          >
            {texto}
          </m.span>

          {/* Menú en escritorio: al centro del encabezado. */}
          <PestanasPortal menu={menu} etiqueta={etiqueta} grupo="escritorio" className="hidden lg:flex" />

          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <div className="hidden md:block text-right min-w-0">
              <p className="text-sm font-semibold text-key-tinta truncate max-w-[220px]">{nombre}</p>
              {detalle && <p className="text-sm text-key-texto-suave truncate max-w-[220px]">{detalle}</p>}
            </div>
            {conApariencia && <BotonApariencia />}
            <button
              type="button"
              onClick={onSalir}
              data-aviso-salida
              className="inline-flex items-center gap-2 h-11 px-3 min-[380px]:px-4 rounded-full pulsa border-[0.8px] border-key-linea text-sm font-semibold text-key-tinta hover:bg-key-gris-claro cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
            >
              Salir
            </button>
          </div>
        </div>

        {/* Menú en tableta: fila completa debajo del logo. */}
        <PestanasPortal menu={menu} etiqueta={etiqueta} grupo="movil" className="hidden md:flex lg:hidden pb-3" movil />
      </div>

      {/* Menú en celular (menos de 768 px): barra fija abajo, al alcance del pulgar y con el área segura. */}
      <PestanasPortal
        menu={menu}
        etiqueta={etiqueta}
        grupo="barra"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 flex bg-key-blanco px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] border-t-[0.8px] border-key-linea"
        movil
        barra
      />
    </header>
  );
};
