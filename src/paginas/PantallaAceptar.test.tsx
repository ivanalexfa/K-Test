import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { SesionContexto } from '../estado/contextos';
import type { SesionValor } from '../estado/SesionContext';
import type { TestAttemptRecord, UserRecord } from '../types/exam';
import { PantallaAceptar } from './PantallaAceptar';

function crearUsuario(extra: Partial<UserRecord> = {}): UserRecord {
  return {
    id: 'stu-nuevo',
    name: 'Aspirante',
    email: 'aspirante@gmail.com',
    role: 'student',
    cohort: '2027',
    createdAt: '2026-12-12T10:00:00Z',
    termsVersion: null,
    ...extra,
  };
}

function crearIntento(userId: string): TestAttemptRecord {
  return {
    id: 'att-1',
    userId,
    userName: 'Aspirante',
    userEmail: 'aspirante@gmail.com',
    userCohort: '2027',
    mode: 'simulacro',
    modeTitle: 'Simulacro PAA',
    readingCorrect: 10,
    readingTotal: 70,
    mathCorrect: 10,
    mathTotal: 55,
    totalCorrect: 20,
    totalQuestions: 125,
    percentage: 16,
    scaledScore: 600,
    durationSeconds: 300,
    answers: { 'read-1': 'A' },
    completedAt: '2026-12-12T11:00:00Z',
  };
}

function renderizar(usuario: UserRecord, intentos: TestAttemptRecord[] = []) {
  const salir = vi.fn();
  const borrarMiCuenta = vi.fn().mockResolvedValue(undefined);
  const valor: SesionValor = {
    cargando: false,
    errorCarga: false,
    usuarios: [usuario],
    materiales: [],
    intentos,
    usuario,
    entrarConMicrosoft: vi.fn(),
    entrarConGoogle: vi.fn(),
    entrarComo: vi.fn(),
    salir,
    aceptarTerminos: vi.fn().mockResolvedValue(undefined),
    borrarMiCuenta,
    eliminarEstudiante: vi.fn(),
    actualizarEstudiante: vi.fn(),
    crearMaterial: vi.fn(),
    editarMaterial: vi.fn(),
    eliminarMaterial: vi.fn(),
    actualizarIntentos: vi.fn(),
  };

  render(
    <MemoryRouter>
      <SesionContexto.Provider value={valor}>
        <PantallaAceptar />
      </SesionContexto.Provider>
    </MemoryRouter>,
  );

  return { salir, borrarMiCuenta };
}

describe('PantallaAceptar', () => {
  it('muestra «No acepto» a una cuenta nueva sin historial y borra al pulsarlo', async () => {
    const user = userEvent.setup();
    const { salir, borrarMiCuenta } = renderizar(crearUsuario());

    const boton = screen.getByRole('button', { name: 'No acepto' });
    expect(screen.queryByRole('button', { name: 'Salir' })).not.toBeInTheDocument();

    await user.click(boton);
    expect(borrarMiCuenta).toHaveBeenCalledTimes(1);
    expect(salir).not.toHaveBeenCalled();
  });

  it('muestra «Salir» a una cuenta creada antes del inicio del consentimiento y conserva la cuenta', async () => {
    const user = userEvent.setup();
    const { salir, borrarMiCuenta } = renderizar(
      crearUsuario({ id: 'stu-viejo', createdAt: '2026-11-01T10:00:00Z', termsVersion: null }),
    );

    const boton = screen.getByRole('button', { name: 'Salir' });
    expect(screen.queryByRole('button', { name: 'No acepto' })).not.toBeInTheDocument();

    await user.click(boton);
    expect(salir).toHaveBeenCalledTimes(1);
    expect(borrarMiCuenta).not.toHaveBeenCalled();
  });

  it('muestra «Salir» si el estudiante ya tiene intentos aunque su cuenta sea reciente', async () => {
    const user = userEvent.setup();
    const usuario = crearUsuario({ id: 'stu-con-historial', createdAt: '2026-12-12T10:00:00Z' });
    const { salir, borrarMiCuenta } = renderizar(usuario, [crearIntento(usuario.id)]);

    const boton = screen.getByRole('button', { name: 'Salir' });
    expect(screen.queryByRole('button', { name: 'No acepto' })).not.toBeInTheDocument();

    await user.click(boton);
    expect(salir).toHaveBeenCalledTimes(1);
    expect(borrarMiCuenta).not.toHaveBeenCalled();
  });
});
