import React, { useId, useState } from 'react';
import { Hoja } from '../Hoja';
import { KEY_ADMISSION_COHORTS } from '../../data/cohortsCatalog';
import { claseCampo } from './datos';
import type { UserRecord } from '../../types/exam';

interface ModalEditarEstudianteProps {
  isOpen: boolean;
  onClose: () => void;
  estudiante: UserRecord;
  onGuardar: (datos: { cohort: string; name?: string }) => Promise<void>;
}

interface FormularioEditarEstudianteProps {
  estudiante: UserRecord;
  onGuardar: (datos: { cohort: string; name?: string }) => Promise<void>;
  onCancelar: () => void;
}

const FormularioEditarEstudiante: React.FC<FormularioEditarEstudianteProps> = ({
  estudiante,
  onGuardar,
  onCancelar,
}) => {
  const titleId = useId();
  const [nombre, setNombre] = useState(estudiante.name);
  const [ciclo, setCiclo] = useState(estudiante.cohort || '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError('El nombre no puede estar vacío.');
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await onGuardar({
        name: nombre.trim(),
        cohort: ciclo.trim(),
      });
      onCancelar();
    } catch (err: unknown) {
      const mensaje = err instanceof Error ? err.message : 'Error al actualizar los datos del estudiante.';
      setError(mensaje);
    } finally {
      setGuardando(false);
    }
  };

  const opcionesCiclo = Array.from(
    new Set([...KEY_ADMISSION_COHORTS, ...(estudiante.cohort ? [estudiante.cohort] : [])]),
  );

  return (
    <form onSubmit={handleSubmit} className="p-6 pt-8 md:pt-7 sm:p-7 space-y-5">
      <div>
        <h2 id={titleId} className="text-xl sm:text-2xl font-semibold text-key-tinta">
          Editar información del estudiante
        </h2>
      </div>

      {/* Franja reservada: el error aparece sin mover el formulario ni los botones. */}
      <div className="min-h-[3.25rem]" aria-live="polite">
        {error && (
          <p role="alert" className="p-3 border-[0.8px] border-estado-error bg-estado-error-fondo text-estado-error text-sm font-medium">
            {error}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="edit-estudiante-nombre" className="block text-sm font-medium text-key-tinta mb-1.5">
          Nombre completo
        </label>
        <input
          id="edit-estudiante-nombre"
          name="nombre"
          autoComplete="off"
          type="text"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className={claseCampo}
          required
        />
      </div>

      <div>
        <label htmlFor="edit-estudiante-ciclo" className="block text-sm font-medium text-key-tinta mb-1.5">
          Ciclo de admisión
        </label>
        <select
          id="edit-estudiante-ciclo"
          value={ciclo}
          onChange={(e) => setCiclo(e.target.value)}
          className={claseCampo}
        >
          <option value="">Sin ciclo asignado</option>
          {opcionesCiclo.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className="block text-sm font-medium text-key-texto-suave mb-1">
          Correo electrónico
        </span>
        <p className="text-sm font-mono-num text-key-tinta break-all px-3.5 py-2.5 bg-key-gris-claro border-[0.8px] border-key-linea/30">
          {estudiante.email}
        </p>
      </div>

      <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-3 border-t-[0.8px] border-key-linea/20">
        <button
          type="button"
          onClick={onCancelar}
          disabled={guardando}
          className="w-full sm:w-auto inline-flex items-center justify-center h-11 px-5 rounded-full pulsa border-[0.8px] border-key-linea bg-key-blanco hover:bg-key-gris-claro text-sm font-semibold text-key-tinta cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={guardando}
          className="w-full sm:w-auto inline-flex items-center justify-center h-11 px-6 rounded-full pulsa bg-key-azul hover:bg-key-azul-hover text-sm font-semibold text-key-fijo-blanco cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
        >
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  );
};

export const ModalEditarEstudiante: React.FC<ModalEditarEstudianteProps> = ({
  isOpen,
  onClose,
  estudiante,
  onGuardar,
}) => {
  return (
    <Hoja abierta={isOpen} onCerrar={onClose} ancho="md:max-w-lg">
      {({ cerrar }) => (
        <div className="bg-key-blanco text-key-tinta border-[0.8px] border-key-linea overflow-hidden">
          {isOpen && (
            <FormularioEditarEstudiante
              key={`${estudiante.id}-${estudiante.name}-${estudiante.cohort}`}
              estudiante={estudiante}
              onGuardar={onGuardar}
              onCancelar={() => cerrar()}
            />
          )}
        </div>
      )}
    </Hoja>
  );
};
