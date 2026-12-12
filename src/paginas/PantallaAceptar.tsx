import React, { useState } from 'react';
import { Link } from 'react-router';
import { useSesion } from '../estado/useSesion';
import { useTituloPagina } from '../hooks/useTituloPagina';
import { rutas } from '../rutas';

const claseEnlace = 'font-semibold text-key-azul-texto underline underline-offset-4';

interface PropsCasilla {
  id: string;
  marcada: boolean;
  cambiar: (marcada: boolean) => void;
  children: React.ReactNode;
}

const Casilla: React.FC<PropsCasilla> = ({ id, marcada, cambiar, children }) => (
  <div className="flex items-start gap-3 py-2">
    <input
      id={id}
      type="checkbox"
      checked={marcada}
      onChange={(e) => cambiar(e.target.checked)}
      className="mt-1 size-5 shrink-0 cursor-pointer accent-key-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
    />
    <label htmlFor={id} className="cursor-pointer text-key-texto">
      {children}
    </label>
  </div>
);

/**
 * Primer ingreso: nada del portal se muestra hasta aceptar (ADR general/0012). Las casillas
 * empiezan sin marcar. La aceptación queda guardada con su versión y fecha, así que no vuelve
 * a aparecer mientras los textos no cambien.
 */
export const PantallaAceptar: React.FC = () => {
  useTituloPagina('Antes de empezar');
  const { usuario, aceptarTerminos, salir } = useSesion();
  const [acepta, setAcepta] = useState(false);
  const [edad, setEdad] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const esEstudiante = usuario?.role === 'student';

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acepta || (esEstudiante && !edad)) {
      setError(esEstudiante ? 'Marca las dos casillas para continuar.' : 'Marca la casilla para continuar.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      await aceptarTerminos(edad);
    } catch {
      setError('No pudimos guardar tu respuesta. Revisa tu conexión e inténtalo de nuevo.');
      setEnviando(false);
    }
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-key-blanco px-5 py-10">
      <div className="w-full max-w-[560px] border-[0.8px] border-key-linea px-5 py-7 sm:px-9">
        <h1 className="text-h1-movil font-semibold text-key-tinta sm:text-h1">Antes de empezar</h1>
        <p className="mt-2 text-key-texto">
          Guardamos tu nombre, tu correo y tus resultados para que practiques. El puntaje es estimado y no
          significa que estés admitido.
        </p>

        <form onSubmit={enviar} noValidate className="mt-5">
          <Casilla
            id="acepta-terminos"
            marcada={acepta}
            cambiar={(v) => {
              setAcepta(v);
              setError('');
            }}
          >
            Acepto los{' '}
            <Link to={rutas.terminos} target="_blank" className={claseEnlace}>
              Términos del servicio
            </Link>{' '}
            y la{' '}
            <Link to={rutas.privacidad} target="_blank" className={claseEnlace}>
              Política de privacidad
            </Link>
            , incluido que mis datos se guarden en servidores fuera de El Salvador.
          </Casilla>
          {esEstudiante && (
            <Casilla
              id="mayor-o-permiso"
              marcada={edad}
              cambiar={(v) => {
                setEdad(v);
                setError('');
              }}
            >
              Tengo 18 años o más. Si soy menor, mi madre, padre o tutor leyó esto y está de acuerdo.
            </Casilla>
          )}

          <p role="alert" className="min-h-6 text-sm font-semibold text-key-tinta">
            {error}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={enviando}
              className="h-[52px] rounded-full bg-key-azul px-8 text-boton-grande font-semibold text-key-fijo-blanco pulsa cursor-pointer hover:bg-key-azul-hover disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
            >
              {enviando ? 'Guardando…' : 'Aceptar y continuar'}
            </button>
            <button
              type="button"
              onClick={salir}
              className="h-11 rounded-full px-4 text-sm font-semibold text-key-texto cursor-pointer hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-key-azul"
            >
              Salir
            </button>
          </div>
        </form>
      </div>
    </main>
  );
};
