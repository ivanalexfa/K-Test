import React, { useState } from 'react';
import { useSesion } from '../../estado/useSesion';
import { apiDescargarMisDatos } from '../../services/api';
import { ConfirmarBorrado } from '../ConfirmarBorrado';
import { EnlacesLegales } from '../../legal/EnlacesLegales';
import { MESES_DE_CONSERVACION } from '../../legal/version';

const formatoDia = new Intl.DateTimeFormat('es-SV', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Mismo cálculo que el servidor (`purgeExpiredStudents`): 4 meses desde que se creó la cuenta. */
function fechaDeBorrado(creada: string): string | null {
  const fecha = new Date(creada);
  if (Number.isNaN(fecha.getTime())) return null;
  fecha.setUTCMonth(fecha.getUTCMonth() + MESES_DE_CONSERVACION);
  return formatoDia.format(fecha);
}

const claseBoton =
  'inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold pulsa cursor-pointer border-[0.8px] border-key-linea text-key-tinta hover:bg-key-gris-claro disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul';

/** Perfil: el estudiante descarga sus datos o borra su cuenta sin pedírselo a nadie (ADR general/0013). */
export const TusDatos: React.FC = () => {
  const { usuario, borrarMiCuenta } = useSesion();
  const borrado = usuario ? fechaDeBorrado(usuario.createdAt) : null;
  const [confirmando, setConfirmando] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const [error, setError] = useState('');

  const descargar = async () => {
    setDescargando(true);
    setError('');
    try {
      const datos = await apiDescargarMisDatos();
      const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = 'mis-datos-k-test.json';
      enlace.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('No se pudieron descargar tus datos. Inténtalo de nuevo.');
    }
    setDescargando(false);
  };

  return (
    <section
      aria-labelledby="perfil-datos"
      className="mt-6 max-w-[520px] border-[0.8px] border-key-linea px-3 py-6 min-[380px]:px-5 sm:px-6"
    >
      <h2 id="perfil-datos" className="text-xl font-semibold text-key-tinta">
        Tu cuenta y tus datos
      </h2>
      <p className="mt-1 text-sm text-key-texto-suave">
        {borrado ? (
          <>
            Tu cuenta y tus pruebas se borran solas el <strong className="font-semibold text-key-tinta">{borrado}</strong>, 4
            meses después de crearla. También puedes borrarla antes.
          </>
        ) : (
          'Tu cuenta y tus pruebas se borran solas 4 meses después de crearla. También puedes borrarla antes.'
        )}
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <button type="button" onClick={descargar} disabled={descargando} className={claseBoton}>
          {descargando ? 'Preparando…' : 'Descargar mis datos'}
        </button>
        <button type="button" onClick={() => setConfirmando(true)} className={claseBoton}>
          Borrar mi cuenta
        </button>
      </div>
      <p role="alert" className="mt-2 text-sm font-semibold text-key-tinta">
        {error}
      </p>
      <EnlacesLegales className="mt-2" />

      <ConfirmarBorrado
        abierta={confirmando}
        titulo="¿Borrar tu cuenta?"
        texto="Se borran tu nombre, tu correo y todas tus pruebas. No se puede deshacer."
        accion="Borrar para siempre"
        onCerrar={() => setConfirmando(false)}
        onConfirmar={borrarMiCuenta}
      />
    </section>
  );
};
