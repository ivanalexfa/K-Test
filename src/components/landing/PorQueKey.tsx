import React, { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Carrera } from '../brand/IconoCarrera';

/**
 * «¿Por qué estudiar en Key?»: las fichas de «Por qué elegirnos» de keyinstitute.com,
 * cada una en el color de una carrera, sin ícono (el único lugar de K-test con colores de
 * carrera; ADR marca/0002). Llevan a la página de Key de cada tema.
 */
const FICHAS: { carrera: Carrera; fondo: string; marco: string; texto: string; enlace: string; destino: string }[] = [
  {
    carrera: 'computacion',
    fondo: 'bg-carrera-computacion',
    marco: 'border-carrera-computacion',
    texto: 'Nuestras carreras utilizan la tecnología como herramienta para la humanidad.',
    enlace: 'Descubre nuestras carreras',
    destino: 'https://www.keyinstitute.com/carreras',
  },
  {
    carrera: 'industrial',
    fondo: 'bg-carrera-industrial',
    marco: 'border-carrera-industrial',
    texto: 'Vinculación con la empresa para acelerar el conocimiento.',
    enlace: 'Descubre por qué la industria es nuestra aliada',
    destino: 'https://www.keyinstitute.com/industria',
  },
  {
    carrera: 'mecatronica',
    fondo: 'bg-carrera-mecatronica',
    marco: 'border-carrera-mecatronica',
    texto: 'Buscamos crear líderes incentivados por los problemas del mundo.',
    enlace: 'Descubre nuestro modelo educativo',
    destino: 'https://www.keyinstitute.com/metodo-educativo',
  },
  {
    carrera: 'quimica',
    fondo: 'bg-carrera-quimica',
    marco: 'border-carrera-quimica',
    texto: 'Creemos que aprender no debería tener límites.',
    enlace: 'Descubre nuestras becas',
    destino: 'https://www.keyinstitute.com/asistencia-financiera',
  },
];

/** Inclinación máxima (grados) de la ficha siguiendo al cursor. */
const INCLINACION = 6;

/** Solo con puntero fino (hover) y sin «reducir movimiento». */
const puedeInclinar = () =>
  window.matchMedia('(hover: hover)').matches &&
  window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

const Ficha: React.FC<(typeof FICHAS)[number]> = ({ fondo, marco, texto, enlace, destino }) => {
  const ref = useRef<HTMLLIElement>(null);

  const cuadro = useRef(0);
  const ultimo = useRef<{ x: number; y: number } | null>(null);

  const aplicar = () => {
    cuadro.current = 0;
    const el = ref.current;
    const p = ultimo.current;
    if (!el || !p) return;
    const r = el.getBoundingClientRect();
    const x = (p.x - r.left) / r.width - 0.5;
    const y = (p.y - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-y * 2 * INCLINACION).toFixed(2)}deg) rotateY(${(x * 2 * INCLINACION).toFixed(2)}deg)`;
  };
  // Un solo cálculo por cuadro; mientras sigue al cursor la transición baja a 80 ms para no arrastrarse.
  const inclinar = (e: React.PointerEvent<HTMLLIElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse' || !puedeInclinar()) return;
    ultimo.current = { x: e.clientX, y: e.clientY };
    el.style.transitionDuration = '80ms';
    if (!cuadro.current) cuadro.current = requestAnimationFrame(aplicar);
  };
  const soltar = () => {
    cancelAnimationFrame(cuadro.current);
    cuadro.current = 0;
    ultimo.current = null;
    if (ref.current) {
      ref.current.style.transitionDuration = '';
      ref.current.style.transform = '';
    }
  };
  useEffect(() => () => cancelAnimationFrame(cuadro.current), []);

  return (
    <li
      ref={ref}
      onPointerMove={inclinar}
      onPointerLeave={soltar}
      className={`${fondo} text-key-negro relative isolate transition-transform duration-200 ease-key-salida before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:opacity-0 before:shadow-[0_18px_36px_-12px_rgb(0_0_0/0.35)] before:transition-opacity before:duration-200 [@media(hover:hover)]:motion-safe:hover:-translate-y-1.5 hover:z-10 [@media(hover:hover)]:hover:before:opacity-100`}
    >
      <a
        href={destino}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative isolate flex h-full min-h-[240px] lg:min-h-[300px] flex-col justify-between overflow-hidden p-7 sm:p-8 transition-colors duration-300 hover:text-key-blanco focus-visible:text-key-blanco focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-azul"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-key-negro translate-y-full transition-transform duration-300 ease-key-salida group-hover:translate-y-0 group-focus-visible:translate-y-0 motion-reduce:translate-y-0 motion-reduce:opacity-0 motion-reduce:transition-opacity motion-reduce:duration-200 group-hover:motion-reduce:opacity-100 group-focus-visible:motion-reduce:opacity-100"
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[6px] -z-10 border-[1.5px] ${marco} opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100`}
        />
        <span className="block text-xl leading-7 sm:text-2xl sm:leading-8 font-medium text-pretty">
          {texto}
        </span>
        <span className="block min-h-[2.75rem]">
          <span className="inline-flex items-start gap-1.5 text-sm font-semibold text-pretty underline decoration-[0.8px] underline-offset-4">
            {enlace}
            <ArrowUpRight
              aria-hidden="true"
              className="mt-[3px] h-4 w-4 shrink-0 transition-transform duration-200 ease-key motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
            />
            <span className="sr-only">(abre keyinstitute.com en otra pestaña)</span>
          </span>
        </span>
      </a>
    </li>
  );
};

export const PorQueKey: React.FC = () => (
  <section aria-labelledby="por-que-key-titulo" className="bg-key-blanco">
    <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 pb-16 lg:pb-24">
      <div className="grid lg:grid-cols-[1fr_1.2fr] gap-8 lg:gap-16 items-end">
        <h2
          id="por-que-key-titulo"
          className="text-key-tinta font-medium text-[30px] leading-[36px] sm:text-[42px] sm:leading-[50px] text-balance"
        >
          ¿Por qué estudiar en Key?
        </h2>
        <p className="text-key-texto text-lg leading-7 sm:text-xl sm:leading-[30px] max-w-[60ch]">
          Key Institute forma ingenieros con un modelo diseñado junto al Tec de Monterrey:
          aprendes haciendo, con proyectos reales y la industria como aliada.
        </p>
      </div>

      <ul className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4">
        {FICHAS.map((f) => (
          <Ficha key={f.carrera} {...f} />
        ))}
      </ul>
    </div>
  </section>
);
