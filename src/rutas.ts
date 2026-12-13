import { BookOpen, ClipboardList, House, ListChecks, UserRound, Users } from 'lucide-react';
import type { UserRole } from './types/exam';

/**
 * Todas las URLs de K-test en un solo lugar. Las pantallas navegan con estas
 * funciones, nunca con cadenas sueltas. Ver docs/general/decisiones/0005-react-router-y-estado.md.
 */
export const rutas = {
  /** Landing pública. */
  inicio: '/',
  entrar: '/entrar',
  privacidad: '/privacidad',
  terminos: '/terminos',
  estudiante: '/inicio',
  pruebas: '/inicio/pruebas',
  material: '/inicio/material',
  /** Abre un material concreto en la pestaña de material. */
  materialDe: (id: string) => `/inicio/material?m=${encodeURIComponent(id)}`,
  perfil: '/inicio/perfil',
  /** Antes «Mis resultados»: redirige al perfil para no romper enlaces. */
  resultadosAntiguo: '/inicio/resultados',
  /** Portal del docente: estudiantes (inicio), ficha, intentos y material. */
  docente: '/docente',
  fichaEstudiante: (id: string) => `/docente/estudiantes/${encodeURIComponent(id)}`,
  intentosDocente: '/docente/intentos',
  materialDocente: '/docente/material',
  materialNuevo: '/docente/material/nuevo',
  editarMaterial: (id: string) => `/docente/material/${encodeURIComponent(id)}`,
  examen: (clave: string) => `/examen/${encodeURIComponent(clave)}`,
  resultados: (intentoId: string) => `/resultados/${encodeURIComponent(intentoId)}`,
} as const;

/** Pantalla de inicio de cada rol después de entrar. */
export function rutaDeRol(rol: UserRole): string {
  return rol === 'teacher' ? rutas.docente : rutas.estudiante;
}

/** Menú del portal del estudiante (encabezado), en orden. */
export const MENU_ESTUDIANTE = [
  { icono: House, texto: 'Inicio', ruta: rutas.estudiante, exacta: true },
  { icono: ClipboardList, texto: 'Pruebas', ruta: rutas.pruebas, exacta: false },
  { icono: BookOpen, texto: 'Material', ruta: rutas.material, exacta: false },
  { icono: UserRound, texto: 'Perfil', ruta: rutas.perfil, exacta: false },
] as const;

/** Menú del portal del docente (encabezado), en orden. */
export const MENU_DOCENTE = [
  // «Estudiantes» también queda activa en la ficha de un estudiante (/docente/estudiantes/<id>).
  { icono: Users, texto: 'Estudiantes', ruta: rutas.docente, exacta: true, tambien: '/docente/estudiantes' },
  { icono: ListChecks, texto: 'Intentos', ruta: rutas.intentosDocente, exacta: false },
  { icono: BookOpen, texto: 'Material', ruta: rutas.materialDocente, exacta: false },
] as const;
