import React, { useState } from 'react';
import { Plus } from 'lucide-react';

/**
 * Por qué practicar en K-Test: una frase grande de presentación, al estilo del sitio de Key,
 * y tres beneficios en celdas que se tocan con borde fino (no tarjetas flotantes).
 * Al pasar el cursor, la celda se levanta y se llena de azul de abajo hacia arriba, y su texto
 * se despliega y se queda abierto (ADR landing/0002).
 */
const BENEFICIOS = [
  {
    titulo: 'Conoce la prueba',
    texto:
      'Familiarízate con el formato y el tipo de ejercicios de Lectura y Redacción y de Matemáticas.',
  },
  {
    titulo: 'Prepárate a tu ritmo',
    texto:
      'Practica cuando quieras y desde donde estés: un simulacro completo o un sprint corto por materia.',
  },
  {
    titulo: 'Sin costo',
    texto: 'Accede a los simulacros, los sprints y el material de estudio sin pagar nada.',
  },
] as const;

const conHover = () =>
  typeof window === 'undefined' ||
  typeof window.matchMedia !== 'function' ||
  window.matchMedia('(hover: hover)').matches;

export const Beneficios: React.FC = () => {
  // En pantallas táctiles arranca abierto; en escritorio se queda abierto tras pasar el cursor o enfocar.
  const [siempreAbierto] = useState(() => !conHover());
  const [abiertos, setAbiertos] = useState<ReadonlySet<string>>(new Set());
  const abrir = (titulo: string) =>
    setAbiertos((previos) => (previos.has(titulo) ? previos : new Set(previos).add(titulo)));

  return (
  <section aria-labelledby="beneficios-titulo" className="bg-key-blanco">
    <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 py-16 lg:py-24">
      <h2 id="beneficios-titulo" className="sr-only">
        Por qué practicar en K-Test
      </h2>
      <p className="max-w-[940px] text-key-tinta font-light text-[28px] leading-[36px] sm:text-[36px] sm:leading-[44px] lg:text-[45px] lg:leading-[54px] text-pretty">
        K-Test es la práctica de Key Institute para la PAA: preguntas como las del examen, con
        cronómetro y tu puntaje estimado en la escala de 400 a 1600.
      </p>

      <ul className="mt-14 lg:mt-20 grid md:grid-cols-3 border-[0.8px] border-key-linea">
        {BENEFICIOS.map(({ titulo, texto }, i) => {
          const abierto = siempreAbierto || abiertos.has(titulo);
          return (
            <li
              key={titulo}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') abrir(titulo);
              }}
              className={`group relative isolate p-7 sm:p-9 lg:p-10 bg-key-blanco transition-[translate,color] duration-200 ease-key before:pointer-events-none before:absolute before:inset-0 before:-z-20 before:opacity-0 before:shadow-[0_18px_36px_-12px_rgb(0_0_0/0.35)] before:transition-opacity before:duration-200 [@media(hover:hover)]:hover:z-10 has-[:focus-visible]:z-10 [@media(hover:hover)]:hover:before:opacity-100 has-[:focus-visible]:before:opacity-100 [@media(hover:hover)]:motion-safe:hover:-translate-y-1.5 has-[:focus-visible]:text-key-fijo-blanco [@media(hover:hover)]:hover:text-key-fijo-blanco ${i > 0 ? 'max-md:border-t-[0.8px] md:border-l-[0.8px] border-key-linea' : ''}`}
            >
              {/* Relleno azul que sube desde abajo al pasar el cursor o enfocar. */}
              <span aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
                <span className="absolute inset-0 translate-y-[101%] bg-key-azul transition-transform duration-300 ease-key-salida motion-reduce:translate-y-0 motion-reduce:opacity-0 motion-reduce:transition-opacity motion-reduce:duration-200 [@media(hover:hover)]:group-hover:translate-y-0 group-has-[:focus-visible]:translate-y-0 [@media(hover:hover)]:group-hover:motion-reduce:opacity-100 group-has-[:focus-visible]:motion-reduce:opacity-100" />
              </span>
              <h3 className="text-key-tinta [@media(hover:hover)]:group-hover:text-key-fijo-blanco group-has-[:focus-visible]:text-key-fijo-blanco transition-colors duration-200 font-medium text-xl leading-7 sm:text-2xl sm:leading-8">
                <button
                  type="button"
                  aria-expanded={abierto}
                  aria-controls={`beneficio-${i}`}
                  onFocus={() => abrir(titulo)}
                  onClick={() => abrir(titulo)}
                  className="-my-2.5 flex w-full items-center justify-between gap-4 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-key-fijo-blanco"
                >
                  {titulo}
                  <Plus
                    aria-hidden="true"
                    className={`h-5 w-5 flex-none text-key-azul-texto [@media(hover:hover)]:group-hover:text-key-fijo-blanco group-has-[:focus-visible]:text-key-fijo-blanco transition-[opacity,color] duration-300 ${abierto ? 'opacity-0' : 'opacity-100'} [@media(hover:none)]:opacity-0`}
                  />
                </button>
              </h3>
              {/* En pantallas táctiles (sin hover) el texto se muestra abierto desde el inicio. */}
              {/* El alto del texto está siempre reservado: al abrir solo cambia la opacidad y un
                  desplazamiento de 4 px, así la sección no crece ni empuja lo de abajo. */}
              <div
                id={`beneficio-${i}`}
                className={`grid grid-rows-[1fr] transition-[opacity,translate,visibility] duration-300 ease-key-salida ${abierto ? 'opacity-100 translate-y-0' : '[@media(hover:hover)]:invisible [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:translate-y-1 motion-reduce:translate-y-0'}`}
              >
                <div className="min-h-0 overflow-hidden">
                  <p className="pt-3 max-w-[38ch] text-key-texto [@media(hover:hover)]:group-hover:text-key-fijo-blanco group-has-[:focus-visible]:text-key-fijo-blanco transition-colors duration-200 text-base leading-[26px] sm:text-lg sm:leading-7">
                    {texto}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  </section>
  );
};
