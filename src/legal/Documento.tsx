import React from 'react';
import { Link } from 'react-router';

/**
 * Pinta los documentos legales de docs/legal/ (única fuente del texto). Solo entiende lo que esos
 * archivos usan: títulos, párrafos, listas, tablas, **negritas**, `código` y enlaces internos.
 */
function enLinea(texto: string): React.ReactNode[] {
  return texto.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g).map((parte, i) => {
    if (parte.startsWith('**'))
      return (
        <strong key={i} className="font-semibold text-key-tinta">
          {parte.slice(2, -2)}
        </strong>
      );
    if (parte.startsWith('`'))
      return (
        <code key={i} className="font-mono-num text-[0.9em] break-words">
          {parte.slice(1, -1)}
        </code>
      );
    const enlace = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(parte);
    if (enlace)
      return (
        <Link key={i} to={enlace[2]} className="text-key-azul-texto underline underline-offset-4">
          {enlace[1]}
        </Link>
      );
    return parte;
  });
}

const celdas = (fila: string) =>
  fila
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim());

export const Documento: React.FC<{ markdown: string }> = ({ markdown }) => (
  <div className="space-y-4 text-base leading-7 text-key-texto sm:text-lg sm:leading-8">
    {markdown
      .replace(/\r\n/g, '\n')
      .trim()
      .split(/\n{2,}/)
      .map((bloque, i) => {
        if (bloque.startsWith('## '))
          return (
            <h2 key={i} className="pt-4 text-xl font-semibold leading-7 text-key-tinta sm:text-2xl">
              {bloque.slice(3)}
            </h2>
          );
        if (bloque.startsWith('# '))
          return (
            <h1 key={i} className="text-h1-movil font-semibold tracking-[-0.01em] text-key-tinta sm:text-h1">
              {bloque.slice(2)}
            </h1>
          );
        const lineas = bloque.split('\n');
        if (lineas.every((l) => l.startsWith('- ')))
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-6">
              {lineas.map((l, j) => (
                <li key={j}>{enLinea(l.slice(2))}</li>
              ))}
            </ul>
          );
        if (lineas.every((l) => l.startsWith('|'))) {
          const [titulos, , ...filas] = lineas;
          // En pantallas angostas cada fila se apila, sin desplazamiento horizontal.
          return (
            <table key={i} className="w-full border-[0.8px] border-key-linea text-left text-base leading-6">
              <thead className="max-sm:sr-only">
                <tr className="border-b-[0.8px] border-key-linea">
                  {celdas(titulos).map((c) => (
                    <th key={c} scope="col" className="px-4 py-2.5 font-semibold text-key-tinta">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((f, j) => (
                  <tr key={j} className="border-b-[0.8px] border-key-linea last:border-b-0 max-sm:block max-sm:py-2">
                    {celdas(f).map((c, k) => (
                      <td key={k} className="px-4 py-2.5 align-top break-words max-sm:block max-sm:py-0.5 max-sm:first:font-semibold">
                        {enLinea(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          );
        }
        return <p key={i}>{enLinea(bloque)}</p>;
      })}
  </div>
);
