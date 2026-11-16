import React from 'react';
import katex from 'katex';

/**
 * Muestra el texto de la Prueba de práctica tal como viene en la transcripción (Markdown simple):
 * párrafos, listas, **negritas**, *cursivas*, `código` y fórmulas $…$ y $$…$$ (con «\$» para dinero).
 *
 * - `marcadores="lineas"`: los «(5)» de las lecturas son números de línea; se ven como en el
 *   margen del folleto, chicos y en gris.
 * - `marcadores="enunciados"`: en Redacción, «(1)» numera cada enunciado; se ve en negrita.
 */
type Marcadores = 'lineas' | 'enunciados';

function katexHtml(math: string, display: boolean): string | null {
  try {
    return katex.renderToString(math, { displayMode: display, throwOnError: false, strict: false });
  } catch {
    return null;
  }
}

/** Separa texto y fórmulas respetando «\$» (un signo de dólar dentro o fuera de la fórmula). */
function trozos(texto: string): { tipo: 'texto' | 'linea' | 'bloque'; valor: string }[] {
  const salida: { tipo: 'texto' | 'linea' | 'bloque'; valor: string }[] = [];
  let i = 0;
  let actual = '';
  while (i < texto.length) {
    const c = texto[i];
    if (c === '\\' && texto[i + 1] === '$') {
      actual += '$';
      i += 2;
      continue;
    }
    if (c === '$') {
      const bloque = texto[i + 1] === '$';
      const apertura = bloque ? 2 : 1;
      let j = i + apertura;
      let math = '';
      while (j < texto.length) {
        if (texto[j] === '\\' && texto[j + 1] === '$') {
          math += '\\$';
          j += 2;
          continue;
        }
        if (texto[j] === '$' && (!bloque || texto[j + 1] === '$')) break;
        math += texto[j];
        j += 1;
      }
      if (j >= texto.length) {
        actual += texto.slice(i);
        break;
      }
      if (actual) salida.push({ tipo: 'texto', valor: actual });
      actual = '';
      salida.push({ tipo: bloque ? 'bloque' : 'linea', valor: math.trim() });
      i = j + apertura;
      continue;
    }
    actual += c;
    i += 1;
  }
  if (actual) salida.push({ tipo: 'texto', valor: actual });
  return salida;
}

/** Negritas, cursivas, código y marcadores dentro de un trozo de texto. */
function enLinea(texto: string, marcadores: Marcadores | undefined, clave: string): React.ReactNode[] {
  const patron = marcadores
    ? /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\((\d{1,2})\)(?=\s|$))/g
    : /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g;
  const nodos: React.ReactNode[] = [];
  let ultimo = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = patron.exec(texto))) {
    if (m.index > ultimo) nodos.push(texto.slice(ultimo, m.index));
    const t = m[0];
    const k = `${clave}-${n++}`;
    if (t.startsWith('**')) nodos.push(<strong key={k}>{enLinea(t.slice(2, -2), marcadores, k)}</strong>);
    else if (t.startsWith('*')) nodos.push(<em key={k}>{enLinea(t.slice(1, -1), marcadores, k)}</em>);
    else if (t.startsWith('`')) nodos.push(<code key={k} className="font-mono text-[0.95em]">{t.slice(1, -1)}</code>);
    else if (marcadores === 'lineas')
      nodos.push(
        <span key={k} className="marcador-linea" aria-label={`línea ${m[2]}`}>
          {m[2]}
        </span>,
      );
    else nodos.push(<strong key={k} className="font-semibold text-key-tinta">({m[2]})</strong>);
    ultimo = m.index + t.length;
  }
  if (ultimo < texto.length) nodos.push(texto.slice(ultimo));
  return nodos;
}

function contenido(texto: string, marcadores: Marcadores | undefined, clave: string): React.ReactNode[] {
  return trozos(texto).map((t, i) => {
    const k = `${clave}-${i}`;
    if (t.tipo === 'texto') return <React.Fragment key={k}>{enLinea(t.valor, marcadores, k)}</React.Fragment>;
    const html = katexHtml(t.valor, t.tipo === 'bloque');
    if (html === null) return <code key={k}>{t.valor}</code>;
    return t.tipo === 'bloque' ? (
      <span key={k} className="block my-3 overflow-x-auto text-center" dangerouslySetInnerHTML={{ __html: html }} />
    ) : (
      <span key={k} className="inline-block align-middle" dangerouslySetInnerHTML={{ __html: html }} />
    );
  });
}

const ES_LISTA = /^\s*(\*|-|\d+\.)\s+/;

export const TextoPaa: React.FC<{ texto: string; marcadores?: Marcadores; className?: string; enLinea?: boolean }> = ({
  texto,
  marcadores,
  className = '',
  enLinea: soloLinea = false,
}) => {
  if (soloLinea) return <span className={className}>{contenido(texto, marcadores, 'l')}</span>;

  const bloques = texto.split(/\n\s*\n/).filter((b) => b.trim());
  return (
    <div className={`space-y-4 ${className}`}>
      {bloques.map((bloque, i) => {
        const lineas = bloque.split('\n');
        const lista = lineas.filter((l) => l.trim()).every((l) => ES_LISTA.test(l) || /^\s{2,}/.test(l));
        if (lista) {
          const ordenada = /^\s*\d+\./.test(lineas[0]);
          const Lista = ordenada ? 'ol' : 'ul';
          return (
            <Lista key={i} className={`${ordenada ? 'list-decimal' : 'list-disc'} pl-6 space-y-1`}>
              {lineas
                .filter((l) => l.trim())
                .map((l, j) => (
                  <li key={j} className={/^\s{2,}/.test(l) ? 'ml-5' : ''}>
                    {contenido(l.replace(ES_LISTA, '').trim(), marcadores, `${i}-${j}`)}
                  </li>
                ))}
            </Lista>
          );
        }
        // Un párrafo con líneas de lista al final (por ejemplo, «Si … entonces:» y una lista numerada).
        return (
          <p key={i} className="whitespace-pre-line">
            {contenido(bloque, marcadores, String(i))}
          </p>
        );
      })}
    </div>
  );
};
