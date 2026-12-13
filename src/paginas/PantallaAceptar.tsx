import React, { useState } from 'react';
import { Link } from 'react-router';
import { useSesion } from '../estado/useSesion';
import { useTituloPagina } from '../hooks/useTituloPagina';
import { rutas } from '../rutas';
import { INICIO_DEL_CONSENTIMIENTO, type EdadDeclarada } from '../legal/version';

const claseEnlace = 'font-semibold text-key-azul-texto underline underline-offset-4';
const claseOpcion = 'flex items-start gap-3 py-2';
const claseControl =
  'mt-1 size-5 shrink-0 cursor-pointer accent-key-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul';

const EDADES: { valor: EdadDeclarada; texto: string }[] = [
  { valor: 'mayor', texto: 'Tengo 18 años o más.' },
  { valor: 'menor-con-permiso', texto: 'Tengo menos de 18 y mi madre, padre o tutor leyó esto y está de acuerdo.' },
];

/**
 * Primer ingreso: nada del portal se muestra hasta aceptar (ADR general/0012). La casilla empieza
 * sin marcar y la edad sin elegir. Se guardan la versión, la fecha y la edad declarada, así que no
 * vuelve a aparecer mientras los textos no cambien. «No acepto» borra en el acto la cuenta recién
 * creada al entrar con Google o Microsoft.
 */
export const PantallaAceptar: React.FC = () => {
  useTituloPagina('Antes de empezar');
  const { usuario, intentos, aceptarTerminos, borrarMiCuenta, salir } = useSesion();
  const [acepta, setAcepta] = useState(false);
  const [edad, setEdad] = useState<EdadDeclarada | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const esEstudiante = usuario?.role === 'student';
  // Solo quien entró desde el inicio del consentimiento y no tiene historial puede rechazar borrando;
  // cuentas anteriores o con intentos conservan su historial y ven «Salir».
  const creadaDesdeConsentimiento = Boolean(
    usuario?.createdAt && Date.parse(usuario.createdAt) >= Date.parse(INICIO_DEL_CONSENTIMIENTO)
  );
  const tieneHistorial = Boolean(usuario && intentos.some((i) => i.userId === usuario.id));
  const primeraVez =
    esEstudiante && !usuario?.termsVersion && creadaDesdeConsentimiento && !tieneHistorial;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acepta || (esEstudiante && !edad)) {
      setError(esEstudiante ? 'Marca la casilla y elige tu edad para continuar.' : 'Marca la casilla para continuar.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      await aceptarTerminos(edad ?? undefined);
    } catch {
      setError('No pudimos guardar tu respuesta. Revisa tu conexión e inténtalo de nuevo.');
      setEnviando(false);
    }
  };

  const rechazar = async () => {
    setEnviando(true);
    setError('');
    try {
      await borrarMiCuenta();
    } catch {
      setError('No pudimos borrar tu cuenta. Revisa tu conexión e inténtalo de nuevo.');
      setEnviando(false);
    }
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-key-blanco px-5 py-10">
      <div className="w-full max-w-[560px] border-[0.8px] border-key-linea px-5 py-7 sm:px-9">
        <h1 className="text-h1-movil font-semibold text-key-tinta sm:text-h1">Antes de empezar</h1>
        <p className="mt-2 text-key-texto">
          Guardamos tu nombre, tu correo y tus resultados para que practiques. Tu puntaje en K-Test no
          significa que estés admitido.
        </p>

        <form onSubmit={enviar} noValidate className="mt-5">
          <div className={claseOpcion}>
            <input
              id="acepta-terminos"
              type="checkbox"
              checked={acepta}
              onChange={(e) => {
                setAcepta(e.target.checked);
                setError('');
              }}
              className={claseControl}
            />
            <label htmlFor="acepta-terminos" className="cursor-pointer text-key-texto">
              Acepto los{' '}
              <Link to={rutas.terminos} target="_blank" rel="noopener noreferrer" className={claseEnlace}>
                Términos del servicio
              </Link>{' '}
              y la{' '}
              <Link to={rutas.privacidad} target="_blank" rel="noopener noreferrer" className={claseEnlace}>
                Política de privacidad
              </Link>
              , incluido que mis datos se guarden en servidores fuera de El Salvador.
            </label>
          </div>

          {esEstudiante && (
            <fieldset className="mt-2">
              <legend className="py-1 font-semibold text-key-tinta">Tu edad</legend>
              {EDADES.map((o) => (
                <div key={o.valor} className={claseOpcion}>
                  <input
                    id={`edad-${o.valor}`}
                    type="radio"
                    name="edad"
                    checked={edad === o.valor}
                    onChange={() => {
                      setEdad(o.valor);
                      setError('');
                    }}
                    className={claseControl}
                  />
                  <label htmlFor={`edad-${o.valor}`} className="cursor-pointer text-key-texto">
                    {o.texto}
                  </label>
                </div>
              ))}
            </fieldset>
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
              disabled={enviando}
              onClick={primeraVez ? rechazar : salir}
              className="h-11 rounded-full px-4 text-sm font-semibold text-key-texto cursor-pointer hover:underline underline-offset-4 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-key-azul"
            >
              {primeraVez ? 'No acepto' : 'Salir'}
            </button>
          </div>
          {primeraVez && (
            <p className="mt-3 text-sm text-key-texto-suave">Si no aceptas, borramos lo que se guardó al entrar.</p>
          )}
        </form>
      </div>
    </main>
  );
};
