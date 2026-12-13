import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { AlertCircle, Download, Search } from 'lucide-react';
import { useSesion } from '../../estado/useSesion';
import { apiDescargarIntentosExcel } from '../../services/api';
import { SPRINTS_CATALOG } from '../../data/sprintsCatalog';
import { Pastilla, TituloPagina, Vacio } from '../../components/estudiante/piezas';
import { FilaIntentoDocente } from '../../components/docente/FilasTabla';
import { NIVELES, claseCampo, enNivel, type Nivel } from '../../components/docente/datos';
import { contestadas, puntajeDeIntento } from '../../estado/puntaje';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import { entradaFila, useEntradaLista } from '../../hooks/useEntradaLista';

const PAGINA = 10;

/**
 * Intentos (/docente/intentos): todas las pruebas entregadas, la más reciente primero, con
 * filtros por estudiante, prueba y desempeño (en la URL). Cada fila abre el solucionario y el
 * nombre lleva a la ficha del estudiante. ADR docente/0002.
 */
export const PaginaIntentosDocente: React.FC = () => {
  useTituloPagina('Intentos');
  const { usuario, intentos } = useSesion();
  const [parametros, setParametros] = useSearchParams();
  const q = parametros.get('q') ?? '';
  const prueba = parametros.get('prueba') ?? 'all';
  const nivel = (parametros.get('nivel') ?? 'all') as Nivel;

  const entrando = useEntradaLista();
  const [limite, setLimite] = useState(PAGINA);
  // Desde qué fila son nuevas tras «Ver más»: solo esas entran con fundido escalonado.
  const [nuevasDesde, setNuevasDesde] = useState<number | null>(null);

  const cambiar = (clave: string, valor: string) => {
    setLimite(PAGINA);
    setNuevasDesde(null);
    const nuevos = new URLSearchParams(parametros);
    if (!valor || valor === 'all') nuevos.delete(clave);
    else nuevos.set(clave, valor);
    setParametros(nuevos, { replace: true });
  };

  const limpiar = () => {
    setLimite(PAGINA);
    setNuevasDesde(null);
    setParametros({}, { replace: true });
  };

  const ordenados = useMemo(
    () => [...intentos].sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
    [intentos],
  );

  const texto = q.trim().toLowerCase();
  const visibles = ordenados.filter((a) => {
    if (texto && !a.userName.toLowerCase().includes(texto) && !a.userEmail.toLowerCase().includes(texto)) return false;
    if (prueba.startsWith('code:')) {
      if (!a.modeTitle.startsWith(prueba.slice(5))) return false;
    } else if (prueba !== 'all' && a.mode !== prueba) return false;
    return enNivel(contestadas(a.answers) === 0 ? null : puntajeDeIntento(a).puntaje, nivel);
  });
  const mostrados = visibles.slice(0, limite);
  const hayFiltros = Boolean(texto) || prueba !== 'all' || nivel !== 'all';

  const [descargando, setDescargando] = useState(false);
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null);

  const descargarExcel = async () => {
    setErrorDescarga(null);
    setDescargando(true);
    try {
      await apiDescargarIntentosExcel({ q, prueba, nivel }, usuario?.id);
    } catch (err: unknown) {
      setErrorDescarga(
        err instanceof Error ? err.message : 'No se pudo descargar la lista de intentos.'
      );
    } finally {
      setDescargando(false);
    }
  };

  return (
    <>
      <TituloPagina
        titulo="Intentos"
        accion={
          <Pastilla
            variante="borde"
            disabled={descargando || visibles.length === 0}
            onClick={descargarExcel}
          >
            <Download aria-hidden="true" className="h-4 w-4 mr-2" />
            {descargando ? 'Descargando…' : 'Descargar en Excel'}
          </Pastilla>
        }
      />

      {errorDescarga && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 border-[0.8px] border-estado-error bg-estado-error-fondo p-3.5 text-sm text-estado-error"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="flex-1 font-medium">{errorDescarga}</p>
        </div>
      )}

      <section role="search" aria-label="Filtrar intentos" className="mt-8">
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)_auto] gap-3 items-end">
          <div>
            <label htmlFor="intentos-buscar" className="block text-sm font-medium text-key-tinta mb-1.5">
              Estudiante
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-key-texto-suave absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                id="intentos-buscar"
                type="search"
                name="q"
                autoComplete="off"
                spellCheck={false}
                value={q}
                onChange={(e) => cambiar('q', e.target.value)}
                placeholder="Nombre o correo"
                className={`${claseCampo} pl-10`}
              />
            </div>
          </div>
          <div>
            <label htmlFor="intentos-prueba" className="block text-sm font-medium text-key-tinta mb-1.5">
              Prueba
            </label>
            <select id="intentos-prueba" value={prueba} onChange={(e) => cambiar('prueba', e.target.value)} className={claseCampo}>
              <option value="all">Todas las pruebas</option>
              <option value="simulacro">Simulacro completo</option>
              <option value="sprint_reading">Sprints de Lectura y Redacción</option>
              <option value="sprint_math">Sprints de Matemáticas</option>
              <optgroup label="Un sprint">
                {SPRINTS_CATALOG.map((s) => (
                  <option key={s.id} value={`code:${s.code}`}>
                    {s.code} · {s.title}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          <div>
            <label htmlFor="intentos-nivel" className="block text-sm font-medium text-key-tinta mb-1.5">
              Desempeño
            </label>
            <select id="intentos-nivel" value={nivel} onChange={(e) => cambiar('nivel', e.target.value)} className={claseCampo}>
              {NIVELES.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.id === 'sin' ? 'Aún sin nivel' : n.texto}
                </option>
              ))}
            </select>
          </div>
          {hayFiltros && (
            <button
              type="button"
              onClick={limpiar}
              className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-full pulsa border-[0.8px] border-key-linea text-sm font-semibold text-key-tinta hover:bg-key-gris-claro cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
            >
              Limpiar
            </button>
          )}
        </div>
      </section>

      <p className="mt-6 mb-2 text-sm text-key-texto-suave" aria-live="polite">
        {hayFiltros ? `${visibles.length} de ${ordenados.length} intentos` : `${ordenados.length} intentos`}
      </p>

      {/* Alto mínimo: al filtrar, la página no encoge de golpe. */}
      <div className="min-h-[24rem]">
      {visibles.length === 0 ? (
        <Vacio
          texto="Ningún intento coincide con los filtros. Prueba con otro nombre o quita los filtros."
          accion={
            <Pastilla variante="borde" onClick={limpiar}>
              Limpiar filtros
            </Pastilla>
          }
        />
      ) : (
        <div className="border-[0.8px] border-key-linea">
          <table className="w-full text-left text-base">
            <caption className="sr-only">Intentos de los estudiantes</caption>
            <thead className="max-md:hidden">
              <tr className="border-b-[0.8px] border-key-linea text-sm text-key-texto-suave">
                <th scope="col" className="px-6 py-3 font-medium">Estudiante</th>
                <th scope="col" className="px-4 py-3 font-medium">Prueba</th>
                <th scope="col" className="px-4 py-3 font-medium">Nivel</th>
                <th scope="col" className="px-6 py-3"><span className="sr-only">Solucionario</span></th>
              </tr>
            </thead>
            <tbody>
              {mostrados.map((a, i) => {
                const nueva = nuevasDesde !== null && i >= nuevasDesde;
                // Primera carga: las primeras filas entran escalonadas; «Ver más» anima solo las nuevas.
                const inicial = entradaFila(entrando, i);
                return (
                  <FilaIntentoDocente
                    key={a.id}
                    intento={a}
                    style={nueva ? { animationDelay: `${Math.min(i - nuevasDesde, 8) * 30}ms` } : inicial.style}
                    className={`${nueva ? 'motion-safe:animate-[opcion-entra_200ms_var(--ease-key-salida)_both] motion-reduce:animate-[aparece_200ms_both] ' : ''}${inicial.className}`}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      </div>
      {visibles.length > mostrados.length && (
        <div className="mt-6 flex flex-col items-center gap-2">
          <p className="text-sm text-key-texto-suave">
            Mostrando {mostrados.length} de {visibles.length}
          </p>
          <button
            type="button"
            onClick={() => {
              setNuevasDesde(mostrados.length);
              setLimite((n) => n + PAGINA);
            }}
            className="inline-flex items-center justify-center h-11 px-6 rounded-full pulsa border-[0.8px] border-key-linea bg-key-blanco text-sm font-semibold text-key-tinta hover:bg-key-gris-claro cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            Ver más
          </button>
        </div>
      )}
    </>
  );
};
