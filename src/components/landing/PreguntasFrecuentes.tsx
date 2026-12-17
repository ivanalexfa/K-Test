import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, MapPin, Plus } from 'lucide-react';
import { rutas } from '../../rutas';
import { BotonPastilla } from './BotonPastilla';

/**
 * Preguntas frecuentes de la PAA. Con cursor (hover) la respuesta se asoma al pasar sobre
 * la pregunta; el clic (o tocar, o Enter/Espacio) la fija. Las cifras de puntaje cuentan hasta
 * su valor al abrirse (solo con movimiento permitido).
 */

const RETARDO_HOVER_MS = 150;
const DURACION_CONTEO_MS = 900;

const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const conHover = () => window.matchMedia('(hover: hover)').matches;

/** Cifra en JetBrains Mono que cuenta de 0 a `meta` al abrirse; los lectores de pantalla oyen el valor final. */
const Puntos: React.FC<{ meta: number; activo: boolean; etiqueta: string }> = ({
  meta,
  activo,
  etiqueta,
}) => {
  const [valor, setValor] = useState(0);

  useEffect(() => {
    if (!activo || sinMovimiento()) {
      const cuadro = requestAnimationFrame(() => setValor(0));
      return () => cancelAnimationFrame(cuadro);
    }
    let cuadro = 0;
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const t = Math.min((ahora - inicio) / DURACION_CONTEO_MS, 1);
      const suave = 1 - Math.pow(1 - t, 3);
      setValor(t >= 1 ? meta : Math.round(meta * suave));
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [activo, meta]);

  const mostrado = sinMovimiento() ? meta : activo ? valor : 0;

  return (
    <div className="min-w-0 p-5 sm:p-6">
      <p className="text-base leading-6 text-key-texto">{etiqueta}</p>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span
          aria-hidden="true"
          className="font-mono font-bold tabular-nums text-key-tinta text-[52px] leading-none tracking-tight md:text-[44px] lg:text-[56px]"
        >
          {mostrado}
        </span>
        <span aria-hidden="true" className="text-base text-key-texto">
          puntos
        </span>
        <span className="sr-only">{meta} puntos</span>
      </p>
    </div>
  );
};

const PARTES = [
  { parte: '1 · Lectura', preguntas: 45, tiempo: '50 min' },
  { parte: '2 · Redacción', preguntas: 25, tiempo: '30 min' },
  { parte: '3 · Matemáticas', preguntas: 55, tiempo: '60 min' },
  { parte: '4 · Sección sorpresa', preguntas: 25, tiempo: '30 min' },
  { parte: '5 · Inglés', preguntas: 50, tiempo: '40 min' },
] as const;

const celda = 'border-[0.8px] border-key-linea px-3.5 py-2.5 text-key-tinta';

const TablaPrueba: React.FC = () => (
  <>
    {/* Región con scroll horizontal: necesita foco de teclado (axe scrollable-region-focusable). */}
    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
    <div role="region" aria-label="Tabla de partes de la prueba" tabIndex={0} className="max-w-[720px] overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul">
      <table className="w-full min-w-[440px] border-collapse border-[0.8px] border-key-linea bg-key-blanco text-base leading-6">
        <caption className="sr-only">Preguntas y tiempo por parte de la prueba</caption>
        <thead>
          <tr>
            <th scope="col" className={`${celda} bg-key-tinta text-left font-semibold text-key-blanco!`}>
              Parte
            </th>
            <th scope="col" className={`${celda} bg-key-tinta text-right font-semibold text-key-blanco!`}>
              Preguntas
            </th>
            <th scope="col" className={`${celda} bg-key-tinta text-right font-semibold text-key-blanco!`}>
              Tiempo
            </th>
          </tr>
        </thead>
        <tbody>
          {PARTES.map(({ parte, preguntas, tiempo }) => (
            <tr key={parte}>
              <th scope="row" className={`${celda} text-left font-semibold`}>
                {parte}
              </th>
              <td className={`${celda} text-right font-mono tabular-nums`}>{preguntas}</td>
              <td className={`${celda} text-right font-mono tabular-nums`}>{tiempo}</td>
            </tr>
          ))}
          <tr className="bg-key-gris-claro font-bold">
            <th scope="row" className={`${celda} text-left`}>
              Total
            </th>
            <td className={`${celda} text-right font-mono tabular-nums`}>200</td>
            <td className={`${celda} text-right font-mono tabular-nums`}>3 h 30 min</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p className="mt-2 text-sm leading-5 text-key-texto-suave">
      Con los dos recesos de 10 minutos, son unas 3 h 50 min en total. La sección sorpresa y la de
      inglés no cuentan para el puntaje de la PAA.
    </p>
  </>
);

const MapaFepade: React.FC = () => (
  <figure className="mt-4 max-w-[560px]">
    <a
      href="https://www.google.com/maps/search/?api=1&query=13.68008%2C-89.25361"
      target="_blank"
      rel="noopener noreferrer"
      className="group relative isolate block border-[0.8px] border-key-linea transition-transform duration-200 ease-key before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:opacity-0 before:shadow-[0_10px_24px_-10px_rgb(0_0_0/0.35)] oscuro:before:shadow-[0_0_0_1px_var(--color-key-azul-texto)] before:transition-opacity before:duration-200 [@media(hover:hover)]:motion-safe:hover:-translate-y-0.5 [@media(hover:hover)]:hover:before:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-key-azul"
    >
      <img
        src="/brand/mapa-fepade.webp"
        alt="Mapa del Complejo FEPADE en Antiguo Cuscatlán"
        width={900}
        height={506}
        loading="lazy"
        className="block h-auto w-full oscuro:brightness-[0.8] oscuro:contrast-[0.95]"
      />
      <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-key-fijo-negro px-4 py-2 text-sm font-semibold text-key-fijo-blanco oscuro:ring-1 oscuro:ring-key-linea">
        <MapPin aria-hidden="true" className="h-4 w-4" />
        Ver en el mapa
        <ArrowUpRight
          aria-hidden="true"
          className="h-4 w-4 transition-transform duration-200 ease-key [@media(hover:hover)]:motion-safe:group-hover:translate-x-0.5 [@media(hover:hover)]:motion-safe:group-hover:-translate-y-0.5"
        />
      </span>
      <span className="sr-only">(abre Google Maps en otra pestaña)</span>
    </a>
    <figcaption className="mt-1 text-sm leading-5 text-key-texto-suave">
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
        className="hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
      >
        © Colaboradores de OpenStreetMap
      </a>
    </figcaption>
  </figure>
);

interface Pregunta {
  id: string;
  pregunta: string;
  respuesta: (visible: boolean) => React.ReactNode;
}

const parrafo = 'max-w-[62ch] text-[17px] leading-[27px] sm:text-lg sm:leading-7 text-key-texto';

const PREGUNTAS: Pregunta[] = [
  {
    id: 'paa',
    pregunta: '¿Qué es la PAA?',
    respuesta: () => (
      <p className={parrafo}>
        La Prueba de Aptitud Académica del College Board. Mide tus habilidades de lectura,
        redacción y matemáticas, no lo que memorizaste.
      </p>
    ),
  },
  {
    id: 'llevar',
    pregunta: '¿Qué tengo que llevar el día de la prueba?',
    respuesta: () => (
      <>
        <p className={parrafo}>
          Solo tienes que llevar tu <strong className="text-key-tinta">documento de identificación</strong>.
        </p>
        <p className={`${parrafo} mt-2`}>Si quieres, puedes traer agua y algo de comer.</p>
        <p className={`${parrafo} mt-4 border-l-2 border-key-tinta py-1 pl-4 text-base! leading-[25px]!`}>
          Ahí te dan lápiz, borrador y sacapuntas. No se usa lapicero.
        </p>
      </>
    ),
  },
  {
    id: 'hora',
    pregunta: '¿A qué hora tengo que estar?',
    respuesta: () => (
      <>
        <p className={parrafo}>
          A las <strong className="text-key-tinta">7:00 a. m.</strong> en el Campus FEPADE de Key,
          en el Complejo FEPADE, Antiguo Cuscatlán.
        </p>
        <MapaFepade />
      </>
    ),
  },
  {
    id: 'duracion',
    pregunta: '¿Cuántas preguntas son y cuánto dura?',
    respuesta: () => <TablaPrueba />,
  },
  {
    id: 'calculadora',
    pregunta: '¿Puedo usar calculadora?',
    respuesta: () => (
      <p className={parrafo}>
        No. En la PAA no se usa calculadora: todo se resuelve con lápiz y papel.
      </p>
    ),
  },
  {
    id: 'restan',
    pregunta: '¿Me restan por respuesta mala?',
    respuesta: () => (
      <p className={parrafo}>
        No. Solo cuentan las respuestas correctas, así que no dejes ninguna en blanco.
      </p>
    ),
  },
  {
    id: 'puntos',
    pregunta: '¿Cuántos puntos necesito?',
    respuesta: (visible) => (
      <>
      <div className="grid max-w-[880px] border-[0.8px] border-key-linea bg-key-blanco md:grid-cols-3 [&>*+*]:max-md:border-t-[0.8px] [&>*+*]:md:border-l-[0.8px] [&>*+*]:border-key-linea">
        <Puntos etiqueta="Para ser admitido" meta={1000} activo={visible} />
        <Puntos etiqueta="Para aplicar a beca" meta={1100} activo={visible} />
        <Puntos etiqueta="Puntaje máximo" meta={1600} activo={visible} />
      </div>
      <p className={`${parrafo} mt-3`}>
        Cuentan los puntos de la PAA oficial. Llegar a ellos practicando en K-Test no significa que estés admitido.
      </p>
      </>
    ),
  },
  {
    id: 'oficial',
    pregunta: '¿El puntaje de K-Test es oficial?',
    respuesta: () => (
      <p className={parrafo}>
        No. Es tu puntaje en K-Test, para que sepas cómo vas. El oficial solo lo da la PAA, que se presenta en persona. Sacar buen puntaje en K-Test no significa que estés admitido ni se usa para decidir tu admisión, y K-Test no está afiliado al College Board.
      </p>
    ),
  },
  {
    id: 'preparar',
    pregunta: '¿Cómo me preparo con K-Test?',
    respuesta: () => (
      <>
        <p className={parrafo}>
          Haz el simulacro completo para ver tu nivel y luego los sprints de 15 minutos para
          reforzar cada tema.
        </p>
        <div className="mt-4">
          <BotonPastilla to={rutas.entrar} origen flecha>
            Empezar a practicar
          </BotonPastilla>
        </div>
      </>
    ),
  },
];

export const PreguntasFrecuentes: React.FC = () => {
  const [fijadas, setFijadas] = useState<ReadonlySet<string>>(new Set());
  const [asomada, setAsomada] = useState<string | null>(null);
  const temporizador = useRef<number>(0);
  // Pregunta con el retardo de hover en marcha, y pregunta recién cerrada con clic (no se reabre sola).
  const pendiente = useRef<string | null>(null);
  const cerradaPorClic = useRef<string | null>(null);
  const ultimaPosicion = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  /*
   * Se abre solo con movimiento real del mouse. Cuando una respuesta se cierra y la siguiente sube
   * bajo el cursor, el navegador dispara eventos de puntero sin movimiento: no deben abrirla (cascada
   * que desplazaba la página sin que nadie tocara nada).
   */
  const alMover = (id: string, e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !conHover()) return;
    // Movimiento real: el puntero cambió de lugar. Los eventos que el navegador repite tras un
    // reflujo traen las mismas coordenadas y movimiento 0.
    const previa = ultimaPosicion.current;
    ultimaPosicion.current = { x: e.clientX, y: e.clientY };
    const seMovio = !previa || previa.x !== e.clientX || previa.y !== e.clientY || e.movementX !== 0 || e.movementY !== 0;
    if (!seMovio) return;
    if (asomada === id || pendiente.current === id || cerradaPorClic.current === id) return;
    window.clearTimeout(temporizador.current);
    pendiente.current = id;
    temporizador.current = window.setTimeout(() => {
      pendiente.current = null;
      setAsomada(id);
    }, RETARDO_HOVER_MS);
  };

  const alSalir = (id: string) => {
    window.clearTimeout(temporizador.current);
    if (pendiente.current === id) pendiente.current = null;
    if (cerradaPorClic.current === id) cerradaPorClic.current = null;
    setAsomada((actual) => (actual === id ? null : actual));
  };

  const alternar = (id: string) => {
    window.clearTimeout(temporizador.current);
    pendiente.current = null;
    const estaFijada = fijadas.has(id);
    setFijadas((previas) => {
      const nuevas = new Set(previas);
      if (estaFijada) nuevas.delete(id);
      else nuevas.add(id);
      return nuevas;
    });
    // Al soltar la fijación se cierra aunque el cursor siga encima, hasta que salga y vuelva a entrar.
    if (estaFijada) {
      setAsomada(null);
      cerradaPorClic.current = id;
    }
  };

  return (
    <section aria-labelledby="faq-titulo" className="bg-key-blanco">
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 pb-16 lg:pb-24">
        <h2
          id="faq-titulo"
          className="mb-10 text-key-tinta font-medium text-[30px] leading-[36px] sm:text-[42px] sm:leading-[50px] text-balance"
        >
          Preguntas frecuentes
        </h2>

        <ul className="border-[0.8px] border-key-linea">
          {PREGUNTAS.map(({ id, pregunta, respuesta }) => {
            const fijada = fijadas.has(id);
            const visible = fijada || asomada === id;
            return (
              <li
                key={id}
                onPointerMove={(e) => alMover(id, e)}
                onPointerLeave={() => alSalir(id)}
                className={`relative transition-colors duration-200 border-t-[0.8px] border-key-linea first:border-t-0 ${visible ? 'bg-key-gris-claro' : ''}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 z-10 w-1 origin-top bg-key-azul transition-transform duration-300 ease-key-salida motion-reduce:transition-none ${fijada ? 'scale-y-100' : 'scale-y-0'}`}
                />
                <h3 className="m-0">
                  <button
                    type="button"
                    id={`pregunta-${id}`}
                    aria-expanded={visible}
                    aria-controls={`respuesta-${id}`}
                    onClick={() => alternar(id)}
                    className="flex w-full cursor-pointer pulsa-celda items-center justify-between gap-5 px-6 py-[22px] text-left text-[19px] leading-[26px] font-semibold text-key-tinta hover:text-key-azul-hover oscuro:hover:text-key-azul-texto sm:px-9 sm:py-[26px] sm:text-[22px] sm:leading-[30px] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-azul"
                  >
                    <span>{pregunta}</span>
                    <Plus
                      aria-hidden="true"
                      className={`h-5 w-5 flex-none transition-transform duration-300 ease-key motion-reduce:transition-none ${fijada ? 'rotate-45' : ''}`}
                    />
                  </button>
                </h3>
                <div
                  id={`respuesta-${id}`}
                  role="region"
                  aria-labelledby={`pregunta-${id}`}
                  className={`grid transition-[grid-template-rows,visibility] duration-300 ease-key-salida motion-reduce:transition-[opacity,visibility] motion-reduce:duration-200 ${visible ? 'visible grid-rows-[1fr] motion-reduce:opacity-100' : 'invisible grid-rows-[0fr] motion-reduce:opacity-0'}`}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div className="px-6 pb-7 sm:px-9 sm:pb-8">{respuesta(visible)}</div>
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
