import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SesionContexto } from './contextos';
import type { StudyMaterial, TestAttemptRecord, UserRecord } from '../types/exam';
import {
  apiAceptarTerminos,
  apiAuthenticateWithGoogle,
  apiAuthenticateWithMicrosoft,
  apiBorrarMiCuenta,
  apiEliminarEstudiante,
  apiCreateStudyMaterial,
  apiDeleteStudyMaterial,
  apiLogout,
  apiUpdateStudyMaterial,
  apiUpdateUserCohort,
  fetchBootstrapData,
} from '../services/api';
import { olvidarUsuario } from './persistenciaExamen';
import type { EdadDeclarada } from '../legal/version';

/**
 * Datos de la plataforma (usuarios, material e intentos) y sesión del usuario.
 * Antes vivía todo en App.tsx; ver docs/general/decisiones/0005-react-router-y-estado.md.
 *
 * La sesión se guarda en sessionStorage (solo el id del usuario) para que recargar
 * la página no cierre la sesión; se borra al cerrar la pestaña o al salir.
 */

const CLAVE_SESION = 'ktest_usuario';

type PayloadMicrosoft = Parameters<typeof apiAuthenticateWithMicrosoft>[0];
type PayloadGoogle = Parameters<typeof apiAuthenticateWithGoogle>[0];
type PayloadMaterial = Parameters<typeof apiCreateStudyMaterial>[0];
type CambiosMaterial = Parameters<typeof apiUpdateStudyMaterial>[1];

export interface SesionValor {
  cargando: boolean;
  /** Falló la carga inicial (servidor caído o sin conexión): no es lo mismo que «no hay sesión». */
  errorCarga: boolean;
  usuarios: UserRecord[];
  materiales: StudyMaterial[];
  intentos: TestAttemptRecord[];
  usuario: UserRecord | null;
  entrarConMicrosoft: (payload: PayloadMicrosoft) => Promise<UserRecord>;
  entrarConGoogle: (payload: PayloadGoogle) => Promise<UserRecord>;
  /** Solo para el panel de cuentas demo (VITE_ENABLE_DEMO_ACCOUNTS). */
  entrarComo: (usuario: UserRecord) => void;
  salir: () => void;
  /** Guarda la aceptación de los términos y vuelve a cargar los datos. */
  /** `edad` solo la declara un estudiante. */
  aceptarTerminos: (edad?: EdadDeclarada) => Promise<void>;
  /** Borra la cuenta propia y sus pruebas, y cierra la sesión. */
  borrarMiCuenta: () => Promise<void>;
  /** Docente: elimina a un estudiante y sus intentos. */
  eliminarEstudiante: (id: string) => Promise<void>;
  actualizarEstudiante: (
    estudianteId: string,
    datos: { cohort: string; name?: string }
  ) => Promise<void>;
  crearMaterial: (payload: PayloadMaterial) => Promise<void>;
  editarMaterial: (id: string, cambios: CambiosMaterial) => Promise<void>;
  eliminarMaterial: (id: string) => Promise<void>;
  /** Reemplaza la lista de intentos (después de guardar uno). */
  actualizarIntentos: (intentos: TestAttemptRecord[]) => void;
}

function leerSesionGuardada(): string | null {
  try {
    return sessionStorage.getItem(CLAVE_SESION);
  } catch {
    return null;
  }
}

function guardarSesion(id: string | null) {
  try {
    if (id) sessionStorage.setItem(CLAVE_SESION, id);
    else sessionStorage.removeItem(CLAVE_SESION);
  } catch {
    // Sin sessionStorage (modo privado estricto): la sesión dura hasta recargar.
  }
}

export const SesionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [usuarios, setUsuarios] = useState<UserRecord[]>([]);
  const [materiales, setMateriales] = useState<StudyMaterial[]>([]);
  const [intentos, setIntentos] = useState<TestAttemptRecord[]>([]);
  const [usuarioId, setUsuarioId] = useState<string | null>(leerSesionGuardada);

  useEffect(() => {
    const inicial = leerSesionGuardada();
    fetchBootstrapData(inicial)
      .then((datos) => {
        setUsuarios(datos.users);
        setMateriales(datos.materials);
        setIntentos(datos.attempts);
        if (datos.user) {
          setUsuarioId(datos.user.id);
          guardarSesion(datos.user.id);
        } else if (inicial && !datos.users.some((u) => u.id === inicial)) {
          setUsuarioId(null);
          guardarSesion(null);
        }
      })
      .catch((error) => {
        console.error('Error cargando la base de datos:', error);
        setErrorCarga(true);
      })
      .finally(() => setCargando(false));
  }, []);

  const usuario = useMemo(
    () => (usuarioId ? usuarios.find((u) => u.id === usuarioId) ?? null : null),
    [usuarioId, usuarios],
  );

  const iniciar = useCallback(async (nuevo: UserRecord, lista: UserRecord[]) => {
    setUsuarios(lista);
    setUsuarioId(nuevo.id);
    guardarSesion(nuevo.id);
    try {
      const datos = await fetchBootstrapData(nuevo.id);
      if (datos.users.length > 0) setUsuarios(datos.users);
      setMateriales(datos.materials);
      setIntentos(datos.attempts);
    } catch {
      // Conserva el usuario autenticado si falla la carga secundaria
    }
    return nuevo;
  }, []);

  const valor = useMemo<SesionValor>(
    () => ({
      cargando,
      errorCarga,
      usuarios,
      materiales,
      intentos,
      usuario,
      entrarConMicrosoft: async (payload) => {
        const res = await apiAuthenticateWithMicrosoft(payload);
        return iniciar(res.user, res.users);
      },
      entrarConGoogle: async (payload) => {
        const res = await apiAuthenticateWithGoogle(payload);
        return iniciar(res.user, res.users);
      },
      entrarComo: (u) => {
        setUsuarioId(u.id);
        guardarSesion(u.id);
        void fetchBootstrapData(u.id)
          .then((datos) => {
            if (datos.users.length > 0) setUsuarios(datos.users);
            setMateriales(datos.materials);
            setIntentos(datos.attempts);
          })
          .catch(() => {
            // En modo demo local conserva sesión si falla el refresco
          });
      },
      salir: () => {
        setUsuarioId(null);
        guardarSesion(null);
        setIntentos([]);
        void apiLogout()
          .then(() => fetchBootstrapData())
          .then((datos) => {
            setUsuarios(datos.users);
            setMateriales(datos.materials);
            setIntentos(datos.attempts);
          })
          .catch(() => {
            // Ignorar error de red al cerrar sesión
          });
      },
      aceptarTerminos: async (edad) => {
        const { user } = await apiAceptarTerminos(edad);
        const datos = await fetchBootstrapData(user.id);
        setUsuarios(datos.users.length > 0 ? datos.users : [user]);
        setMateriales(datos.materials);
        setIntentos(datos.attempts);
      },
      borrarMiCuenta: async () => {
        await apiBorrarMiCuenta();
        if (usuarioId) olvidarUsuario(usuarioId);
        guardarSesion(null);
        // Carga completa: no queda nada de la cuenta en memoria y vuelve a la página de inicio.
        window.location.assign('/');
      },
      eliminarEstudiante: async (id) => {
        const res = await apiEliminarEstudiante(id);
        setUsuarios(res.users);
        setIntentos(res.attempts);
      },
      actualizarEstudiante: async (estudianteId, datos) => {
        const res = await apiUpdateUserCohort(estudianteId, datos.cohort, {
          allowOverride: true,
          updatedByRole: usuario?.role || 'teacher',
          name: datos.name,
        });
        setUsuarios(res.users);
        setIntentos(res.attempts);
      },
      crearMaterial: async (payload) => {
        const res = await apiCreateStudyMaterial(payload);
        setMateriales(res.materials);
      },
      editarMaterial: async (id, cambios) => {
        const res = await apiUpdateStudyMaterial(id, cambios);
        setMateriales(res.materials);
      },
      eliminarMaterial: async (id) => {
        const res = await apiDeleteStudyMaterial(id);
        setMateriales(res.materials);
      },
      actualizarIntentos: setIntentos,
    }),
    [cargando, errorCarga, usuarios, materiales, intentos, usuario, usuarioId, iniciar],
  );

  return <SesionContexto.Provider value={valor}>{children}</SesionContexto.Provider>;
};
