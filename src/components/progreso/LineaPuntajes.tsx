import React, { useEffect, useRef, useState } from 'react';
import type { TestAttemptRecord } from '../../types/exam';
import { NIVELES, PUNTAJE_MAXIMO, PUNTAJE_MINIMO, nivelDe } from '../../estado/puntaje';
import { formatoDiaMes, formatoFecha } from '../estudiante/formato';

/**
 * Los puntajes de tus simulacros, uno tras otro, sobre la escala de 400 a 1600 con franjas suaves
 * por nivel (ADR estudiante/0002). SVG propio, sin librerías. El SVG es solo la imagen
 * (`aria-hidden`): lo que oye el lector de pantalla es la tabla `sr-only`. Con menos de dos
 * simulacros no hay línea que dibujar y se muestra un texto corto.
 */
const ALTO = 220;
const M = { arriba: 22, abajo: 30, izq: 44, der: 22 };
const MARCAS = [PUNTAJE_MINIMO, ...NIVELES.slice(1).map((n) => n.desde), PUNTAJE_MAXIMO];

/** Ancho del contenedor; la gráfica se dibuja a su tamaño real para que el texto no se encoja. */
function useAncho(): [React.RefObject<HTMLDivElement>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(560);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setAncho(Math.max(240, Math.round(el.getBoundingClientRect().width)));
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, ancho];
}

export const LineaPuntajes: React.FC<{ simulacros: TestAttemptRecord[] }> = ({ simulacros }) => {
  const [ref, ancho] = useAncho();

  if (simulacros.length < 2) {
    return (
      <p className="text-base text-key-texto">
        {simulacros.length === 0
          ? 'Haz un simulacro para empezar tu línea de puntajes.'
          : 'Con tu próximo simulacro verás cómo avanza tu puntaje.'}
      </p>
    );
  }

  const n = simulacros.length;
  const x0 = M.izq;
  const x1 = ancho - M.der;
  // Los puntos de las puntas no se pegan al eje ni al borde.
  const x = (i: number) => x0 + 18 + ((x1 - x0 - 36) * i) / (n - 1);
  const y = (p: number) => M.arriba + ((PUNTAJE_MAXIMO - p) / (PUNTAJE_MAXIMO - PUNTAJE_MINIMO)) * (ALTO - M.arriba - M.abajo);
  const puntos = simulacros.map((a, i) => ({ a, cx: x(i), cy: y(a.scaledScore) }));
  const hayLugarParaTodas = (x1 - x0 - 36) / (n - 1) >= 46;

  return (
    <figure>
      <div ref={ref}>
        <svg width={ancho} height={ALTO} viewBox={`0 0 ${ancho} ${ALTO}`} aria-hidden="true" focusable="false" className="block">
          {NIVELES.map((nivel, i) => (
            <rect
              key={nivel.id}
              x={x0}
              width={x1 - x0}
              y={y(Math.min(nivel.hasta + 1, PUNTAJE_MAXIMO))}
              height={y(nivel.desde) - y(Math.min(nivel.hasta + 1, PUNTAJE_MAXIMO))}
              fill="var(--color-key-azul)"
              fillOpacity={0.03 + i * 0.035}
            />
          ))}
          {MARCAS.map((p) => (
            <g key={p}>
              <line x1={x0} x2={x1} y1={y(p)} y2={y(p)} stroke="var(--color-key-linea)" strokeOpacity={0.25} strokeWidth={0.8} />
              <text x={x0 - 8} y={y(p) + 4} textAnchor="end" fontSize={12} fill="var(--color-key-texto-suave)" className="font-mono-num">
                {p}
              </text>
            </g>
          ))}
          <polyline
            points={puntos.map((p) => `${p.cx},${p.cy}`).join(' ')}
            fill="none"
            stroke="var(--color-key-azul)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {puntos.map((p, i) => {
            const ultimo = i === n - 1;
            return (
              <g key={p.a.id}>
                <circle cx={p.cx} cy={p.cy} r={ultimo ? 6 : 4.5} fill="var(--color-key-azul)" stroke="var(--color-key-blanco)" strokeWidth={2} />
                {(hayLugarParaTodas || ultimo) && (
                  <text
                    x={p.cx}
                    y={p.cy < M.arriba + 14 ? p.cy + 22 : p.cy - 12}
                    textAnchor={ultimo && p.cx > ancho - 28 ? 'end' : 'middle'}
                    fontSize={12}
                    fontWeight={600}
                    fill="var(--color-key-tinta)"
                    className="font-mono-num"
                  >
                    {p.a.scaledScore}
                  </text>
                )}
              </g>
            );
          })}
          {puntos.map((p, i) =>
            hayLugarParaTodas || i === 0 || i === n - 1 ? (
              <text
                key={`f-${p.a.id}`}
                x={p.cx}
                y={ALTO - 8}
                textAnchor={i === 0 && !hayLugarParaTodas ? 'start' : i === n - 1 && !hayLugarParaTodas ? 'end' : 'middle'}
                fontSize={12}
                fill="var(--color-key-texto-suave)"
              >
                {formatoDiaMes.format(new Date(p.a.completedAt))}
              </text>
            ) : null,
          )}
        </svg>
      </div>
      <table className="sr-only">
        <caption>Puntajes de tus simulacros, del más antiguo al más reciente</caption>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Puntaje</th>
            <th scope="col">Nivel</th>
          </tr>
        </thead>
        <tbody>
          {simulacros.map((a) => (
            <tr key={a.id}>
              <th scope="row">{formatoFecha.format(new Date(a.completedAt))}</th>
              <td>{a.scaledScore}</td>
              <td>{nivelDe(a.scaledScore).nombre}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
};
