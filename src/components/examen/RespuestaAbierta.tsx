import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Pause, Play } from 'lucide-react';
import type { PreguntaPaa } from '../../types/exam';
import { respuestaAbiertaValida } from '../../estado/banco';

interface AnalisisEntrada {
  estado: 'vacio' | 'incompleto' | 'invalido' | 'valido';
  mensaje: string;
  nota?: string;
}

/**
 * Interpreta en vivo lo que escribe el estudiante sin marcar error prematuro mientras
 * completa una fracción o un decimal (Modern Web Guidance: validar tras interactuar).
 */
function analizarEntradaAbierta(raw: string): AnalisisEntrada {
  if (!raw) return { estado: 'vacio', mensaje: '' };

  if (raw.startsWith('/')) {
    return {
      estado: 'invalido',
      mensaje: 'Escribe un número antes de «/», por ejemplo 2/3.',
    };
  }

  const barras = (raw.match(/\//g) || []).length;
  if (barras > 1) {
    return {
      estado: 'invalido',
      mensaje: 'Usa solo una barra «/» para escribir fracciones, como 7/12.',
    };
  }

  const partes = raw.split('/');
  if (partes.some((p) => (p.match(/\./g) || []).length > 1)) {
    return {
      estado: 'invalido',
      mensaje: 'Usa un solo punto decimal por número, como 2.5 o .667.',
    };
  }

  if (raw.endsWith('/')) {
    return {
      estado: 'incompleto',
      mensaje: 'Completa el denominador después de «/», por ejemplo 2/3.',
    };
  }

  if (raw === '.') {
    return {
      estado: 'incompleto',
      mensaje: 'Agrega los dígitos después del punto, por ejemplo .5 o .667.',
    };
  }

  if (barras === 1) {
    const [, denStr] = partes;
    if (denStr.endsWith('.') && denStr.length === 1) {
      return {
        estado: 'incompleto',
        mensaje: 'Completa el denominador después de «/».',
      };
    }
    const den = Number(denStr);
    if (denStr !== '' && Number.isFinite(den) && den === 0) {
      return {
        estado: 'invalido',
        mensaje: 'El denominador no puede ser 0.',
      };
    }
  }

  if (!respuestaAbiertaValida(raw)) {
    return {
      estado: 'invalido',
      mensaje: 'Usa hasta 4 caracteres: enteros, decimales o fracciones como 7/12.',
    };
  }

  if (barras === 1) {
    const [numStr, denStr] = partes;
    const valor = Number(numStr) / Number(denStr);
    const redondeado = Math.round(valor * 1000) / 1000;
    const textoDecimal =
      Math.abs(valor - redondeado) < 1e-9
        ? `= ${Number(valor.toFixed(3))}`
        : `≈ ${valor.toFixed(3).replace(/^0(?=\.)/, '')}`;
    return {
      estado: 'valido',
      mensaje: `Fracción válida · ${raw} (${textoDecimal})`,
    };
  }

  if (raw.includes('.')) {
    const decPart = raw.split('.')[1] ?? '';
    const sugiereTresCifras = decPart.length === 2 && Number(raw) < 1;
    return {
      estado: 'valido',
      mensaje: `Decimal válido · ${raw}`,
      nota: sugiereTresCifras
        ? 'Si viene de una fracción periódica (como 2/3), anota 3 decimales (.666 o .667).'
        : undefined,
    };
  }

  return {
    estado: 'valido',
    mensaje: `Entero válido · ${raw}`,
  };
}

interface PasoAnimado {
  id: 'entero' | 'decimal' | 'fraccion';
  etiqueta: string;
  cuadros: string[];
  insignia: string;
  descripcion: string;
  pistas: Array<{ texto: string; valido: boolean }>;
}

const PASOS_ANIMADOS: PasoAnimado[] = [
  {
    id: 'entero',
    etiqueta: '1. Entero',
    cuadros: ['1', '15'],
    insignia: 'Entero · 15',
    descripcion: 'Escribe el número directo, sin espacios ni signos.',
    pistas: [
      { texto: '✓ 5, 15, 100', valido: true },
      { texto: '✕ -3 o 2x', valido: false },
    ],
  },
  {
    id: 'decimal',
    etiqueta: '2. Decimal',
    cuadros: ['.', '.6', '.66', '.667'],
    insignia: 'Decimal · 3 cifras',
    descripcion: 'En decimales periódicos como 2/3, usa tres cifras después del punto.',
    pistas: [
      { texto: '✓ .666 o .667', valido: true },
      { texto: '✕ .66 o .67', valido: false },
    ],
  },
  {
    id: 'fraccion',
    etiqueta: '3. Fracción',
    cuadros: ['2', '2/', '2/3'],
    insignia: 'Fracción · 2/3',
    descripcion: 'Convierte números mixtos (como 2½) a fracción impropia o decimal.',
    pistas: [
      { texto: '✓ 5/2 o 2.5', valido: true },
      { texto: '✕ 2 1/2', valido: false },
    ],
  },
];

function usePrefersReducedMotion(): boolean {
  const [reducido, setReducido] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const actualizar = () => setReducido(mq.matches);
    mq.addEventListener?.('change', actualizar);
    return () => mq.removeEventListener?.('change', actualizar);
  }, []);

  return reducido;
}

/** Guía visual animada e interactiva con el formato digital de respuesta abierta. */
const GuiaRespuestaAbierta: React.FC = () => {
  const [abierta, setAbierta] = useState(false);
  const [paso, setPaso] = useState<number>(0);
  const [cuadro, setCuadro] = useState<number>(0);
  const [autoCiclo, setAutoCiclo] = useState(true);
  const reducido = usePrefersReducedMotion();

  useEffect(() => {
    if (!abierta || !autoCiclo || reducido || paso >= PASOS_ANIMADOS.length) return;
    const actual = PASOS_ANIMADOS[paso];
    // +1 cuadro final de pausa visual antes de pasar al siguiente ejemplo.
    const maxFrame = actual.cuadros.length;
    const timer = window.setInterval(() => {
      setCuadro((prev) => {
        if (prev < maxFrame) return prev + 1;
        setPaso((p) => (p + 1) % PASOS_ANIMADOS.length);
        return 0;
      });
    }, 850);
    return () => window.clearInterval(timer);
  }, [abierta, autoCiclo, reducido, paso]);

  const seleccionarPaso = (idx: number) => {
    setAutoCiclo(false);
    setPaso(idx);
    if (idx < PASOS_ANIMADOS.length) {
      setCuadro(PASOS_ANIMADOS[idx].cuadros.length - 1);
    }
  };

  const alternarReproduccion = () => {
    if (autoCiclo) {
      setAutoCiclo(false);
      return;
    }
    if (paso >= PASOS_ANIMADOS.length) setPaso(0);
    setCuadro(0);
    setAutoCiclo(true);
  };

  const ejemploActual = paso < PASOS_ANIMADOS.length ? PASOS_ANIMADOS[paso] : null;
  const textoMostrado = ejemploActual
    ? reducido || !autoCiclo
      ? ejemploActual.cuadros[ejemploActual.cuadros.length - 1]
      : ejemploActual.cuadros[Math.min(cuadro, ejemploActual.cuadros.length - 1)]
    : '';

  return (
    <details
      open={abierta}
      onToggle={(e) => {
        const nextOpen = (e.currentTarget as HTMLDetailsElement).open;
        setAbierta(nextOpen);
        if (nextOpen && !reducido) {
          setCuadro(0);
        }
      }}
      className="mt-4 text-sm text-key-texto"
    >
      <summary className="cursor-pointer inline-flex items-center min-h-11 py-1 font-semibold text-key-tinta rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul">
        Cómo escribir tu respuesta
      </summary>

      <div className="mt-3 border-[0.8px] border-key-linea bg-key-gris-claro p-3 sm:p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div
            role="group"
            aria-label="Ejemplos de formato"
            className="grid grid-cols-2 sm:grid-cols-4 sm:flex-1 border-[0.8px] border-key-linea bg-key-blanco"
          >
            {[
              ...PASOS_ANIMADOS.map((item) => item.etiqueta),
              '4. Reglas',
            ].map((etiqueta, idx) => {
              const activo = paso === idx;
              return (
                <button
                  key={etiqueta}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => seleccionarPaso(idx)}
                  className={`min-h-11 px-3 text-xs sm:text-sm font-semibold border-key-linea pulsa-celda cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul ${
                    idx > 0 ? 'sm:border-l-[0.8px]' : ''
                  } ${idx % 2 === 1 ? 'max-sm:border-l-[0.8px]' : ''} ${
                    idx >= 2 ? 'max-sm:border-t-[0.8px]' : ''
                  } ${activo ? 'bg-key-azul text-key-fijo-blanco' : 'bg-key-blanco text-key-tinta hover:bg-key-gris-claro'}`}
                >
                  {etiqueta}
                </button>
              );
            })}
          </div>

          {!reducido && (
            <button
              type="button"
              aria-pressed={!autoCiclo}
              onClick={alternarReproduccion}
              className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto shrink-0 min-h-11 px-3.5 border-[0.8px] border-key-linea bg-key-blanco text-xs font-semibold text-key-tinta hover:bg-key-gris-claro cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
            >
              {autoCiclo ? (
                <>
                  <Pause aria-hidden="true" className="h-3.5 w-3.5" />
                  Pausar
                </>
              ) : (
                <>
                  <Play aria-hidden="true" className="h-3.5 w-3.5" />
                  Reproducir
                </>
              )}
            </button>
          )}
        </div>

        {ejemploActual ? (
          <div className="border-[0.8px] border-key-linea bg-key-blanco p-3 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <div
                  aria-hidden="true"
                  className="inline-flex items-center justify-center min-w-[6.5rem] h-11 px-3 border-[0.8px] border-key-linea bg-key-gris-claro font-mono-num text-lg font-semibold text-key-tinta"
                >
                  <span>{textoMostrado}</span>
                  {autoCiclo && !reducido && (
                    <span className="ml-0.5 inline-block h-5 w-0.5 bg-key-azul motion-safe:animate-pulse" />
                  )}
                </div>
                <span className="text-key-texto-suave" aria-hidden="true">→</span>
                <span className="inline-flex items-center gap-1.5 border-[0.8px] border-estado-exito bg-estado-exito-fondo px-2.5 py-1 text-xs font-semibold text-estado-exito">
                  <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  {ejemploActual.insignia}
                </span>
              </div>
              <span className="font-mono-num text-xs text-key-texto-suave">
                {textoMostrado.length}/4 caracteres
              </span>
            </div>

            <p className="text-sm text-key-texto">{ejemploActual.descripcion}</p>

            <div className="flex flex-wrap gap-2">
              {ejemploActual.pistas.map((pista) => (
                <span
                  key={pista.texto}
                  className={`inline-flex items-center px-2.5 py-1 border-[0.8px] font-mono-num text-xs font-semibold ${
                    pista.valido
                      ? 'border-estado-exito bg-estado-exito-fondo text-estado-exito'
                      : 'border-estado-error bg-estado-error-fondo text-estado-error'
                  }`}
                >
                  {pista.texto}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 border-[0.8px] border-key-linea bg-key-blanco">
            <div className="p-3 sm:p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-estado-exito">
                Se acepta
              </p>
              <ul className="space-y-1.5 text-sm text-key-texto">
                <li>Hasta 4 caracteres (<code className="font-mono-num">5</code>, <code className="font-mono-num">2.5</code>, <code className="font-mono-num">7/12</code>, <code className="font-mono-num">.667</code>)</li>
                <li>Cero o valores positivos</li>
                <li>Fracción impropia o decimal (<code className="font-mono-num">5/2</code> o <code className="font-mono-num">2.5</code>)</li>
                <li>Una sola respuesta válida equivalente</li>
              </ul>
            </div>
            <div className="p-3 sm:p-4 space-y-2 border-t-[0.8px] sm:border-t-0 sm:border-l-[0.8px] border-key-linea">
              <p className="text-xs font-semibold uppercase tracking-wide text-estado-error">
                No se acepta
              </p>
              <ul className="space-y-1.5 text-sm text-key-texto">
                <li>Más de 4 caracteres (<code className="font-mono-num">123.5</code>, <code className="font-mono-num">12/19</code>)</li>
                <li>Signos negativos, letras o raíces (<code className="font-mono-num">-3</code>, <code className="font-mono-num">2x</code>)</li>
                <li>Números mixtos con espacio (<code className="font-mono-num">2 1/2</code>)</li>
                <li>División entre cero (<code className="font-mono-num">2/0</code>)</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </details>
  );
};

interface RespuestaAbiertaProps {
  pregunta: PreguntaPaa;
  respuesta?: string;
  onResponder: (r: string) => void;
}

/**
 * Entrada simplificada de respuesta abierta numérica (ejercicios 46 al 55)
 * con teclado rápido para punto/fracción y guía visual interactiva.
 */
export const RespuestaAbierta: React.FC<RespuestaAbiertaProps> = ({
  pregunta,
  respuesta = '',
  onResponder,
}) => {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [tocadoPara, setTocadoPara] = useState<string | null>(null);
  const tocado = tocadoPara === pregunta.id;

  const analisis = analizarEntradaAbierta(respuesta);
  const mostrarError =
    analisis.estado === 'invalido' || (analisis.estado === 'incompleto' && tocado);

  const puedePunto =
    respuesta.length < 4 && !(respuesta.split('/').pop()?.includes('.') ?? false);
  const puedeBarra =
    respuesta.length > 0 && respuesta.length < 4 && !respuesta.includes('/');

  const actualizar = (valor: string) => {
    const limpio = valor.replace(/,/g, '.').replace(/[^0-9./]/g, '').slice(0, 4);
    if (!limpio) setTocadoPara(null);
    onResponder(limpio);
  };

  const insertarCaracter = (simbolo: '.' | '/') => {
    actualizar(`${respuesta}${simbolo}`);
    inputRef.current?.focus();
  };

  const borrar = () => {
    setTocadoPara(null);
    onResponder('');
    inputRef.current?.focus();
  };

  const feedbackId = `${id}-feedback`;
  const ayudaId = `${id}-ayuda`;
  const describedBy =
    analisis.estado !== 'vacio' ? `${ayudaId} ${feedbackId}` : ayudaId;

  return (
    <section
      aria-label={`Área de respuesta a la pregunta ${pregunta.numero}`}
      className="border-[0.8px] border-key-linea p-4 sm:p-5"
    >
      <label htmlFor={id} className="block font-semibold text-key-tinta">
        Tu respuesta a la pregunta {pregunta.numero}
      </label>
      <p id={ayudaId} className="mt-1 text-sm text-key-texto-suave">
        Escribe un entero, decimal o fracción positiva (hasta 4 caracteres).
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-64 max-w-full">
          <input
            ref={inputRef}
            id={id}
            name={`respuesta-${pregunta.numero}`}
            type="text"
            value={respuesta}
            onChange={(e) => actualizar(e.target.value)}
            onBlur={() => {
              if (respuesta !== '') setTocadoPara(pregunta.id);
            }}
            inputMode="decimal"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            maxLength={4}
            aria-invalid={mostrarError}
            placeholder="Ej. 5, 2.5 o 2/3"
            aria-describedby={describedBy}
            className={`w-full h-14 pl-3.5 pr-12 border-[0.8px] bg-key-blanco font-mono-num text-xl text-key-tinta text-center placeholder:font-sans placeholder:text-sm placeholder:text-key-texto-suave focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul ${
              mostrarError
                ? 'border-estado-error'
                : analisis.estado === 'valido'
                  ? 'border-estado-exito'
                  : 'border-key-linea'
            }`}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono-num text-xs text-key-texto-suave"
          >
            {respuesta.length}/4
          </span>
        </div>

        <div
          role="group"
          aria-label="Atajos de formato"
          className="inline-flex h-14 border-[0.8px] border-key-linea bg-key-blanco shrink-0"
        >
          <button
            type="button"
            disabled={!puedePunto}
            onClick={() => insertarCaracter('.')}
            aria-label="Insertar punto decimal"
            className="min-w-12 px-3.5 font-mono-num text-lg font-semibold text-key-tinta hover:bg-key-gris-claro pulsa-celda cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul"
          >
            .
          </button>
          <button
            type="button"
            disabled={!puedeBarra}
            onClick={() => insertarCaracter('/')}
            aria-label="Insertar barra de fracción"
            className="min-w-12 px-3.5 border-l-[0.8px] border-key-linea font-mono-num text-lg font-semibold text-key-tinta hover:bg-key-gris-claro pulsa-celda cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul"
          >
            /
          </button>
          <button
            type="button"
            disabled={!respuesta}
            onClick={borrar}
            aria-label="Borrar respuesta"
            className="px-3.5 border-l-[0.8px] border-key-linea text-sm font-semibold text-key-tinta hover:bg-key-gris-claro pulsa-celda cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul"
          >
            Borrar
          </button>
        </div>
      </div>

      {/* Espacio reservado para que al escribir o corregir no brinque el bloque inferior. */}
      <div
        id={feedbackId}
        aria-live="polite"
        className="mt-2.5 min-h-[2.75rem] text-sm leading-[22px]"
      >
        {analisis.estado !== 'vacio' && (
          <p
            className={
              mostrarError
                ? 'text-estado-error font-medium'
                : analisis.estado === 'valido'
                  ? 'inline-flex items-center gap-1.5 text-estado-exito font-medium'
                  : 'text-key-texto-suave'
            }
          >
            {analisis.estado === 'valido' && <Check aria-hidden="true" className="h-4 w-4 shrink-0" />}
            <span>{analisis.mensaje}</span>
          </p>
        )}
        {analisis.nota && (
          <p className="mt-0.5 text-xs text-key-texto-suave">{analisis.nota}</p>
        )}
      </div>

      <GuiaRespuestaAbierta />
    </section>
  );
};
