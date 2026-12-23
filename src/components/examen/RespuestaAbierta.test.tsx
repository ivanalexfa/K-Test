import React, { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RespuestaAbierta } from './RespuestaAbierta';
import type { PreguntaPaa } from '../../types/exam';
import { esCorrecta } from '../../estado/banco';
import banco from '../../data/simulacroPaa.json';

const PREGUNTA_ABIERTA: PreguntaPaa = {
  id: 'matematicas-key2-48',
  parte: 'matematicas',
  grupo: 'mat-abiertas',
  numero: 48,
  tipo: 'abierta',
  enunciado: '¿Cuál es la probabilidad de que salga un número par o múltiplo de 3?',
  opciones: [],
  clave: '2/3',
  aceptadas: ['2/3', '.666', '.667'],
};

const Controlado: React.FC<{ inicial?: string; pregunta?: PreguntaPaa }> = ({
  inicial = '',
  pregunta = PREGUNTA_ABIERTA,
}) => {
  const [valor, setValor] = useState(inicial);
  return <RespuestaAbierta pregunta={pregunta} respuesta={valor} onResponder={setValor} />;
};

describe('RespuestaAbierta', () => {
  it('permite escribir números o fracciones, usa botones de ayuda y borra sin perder el foco', async () => {
    const user = userEvent.setup();
    render(<Controlado />);

    const campo = screen.getByLabelText('Tu respuesta a la pregunta 48');
    await user.click(campo);
    await user.type(campo, '2');
    await user.click(screen.getByRole('button', { name: 'Insertar barra de fracción' }));
    expect(campo).toHaveFocus();
    await user.type(campo, '3');

    expect(campo).toHaveValue('2/3');
    expect(campo).toHaveAttribute('aria-invalid', 'false');
    // Sin el valor decimal: la prueba es sin calculadora.
    expect(screen.getByText('Fracción válida · 2/3')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Borrar respuesta' }));
    expect(campo).toHaveValue('');
    expect(campo).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Insertar punto decimal' }));
    await user.type(campo, '5');
    expect(campo).toHaveValue('.5');
    expect(screen.getByText('Decimal válido · .5')).toBeInTheDocument();
  });

  it('no marca error mientras el estudiante completa una fracción y sí valida tras salir o ante errores estructurales', async () => {
    const user = userEvent.setup();
    render(<Controlado />);

    const campo = screen.getByLabelText('Tu respuesta a la pregunta 48');
    await user.type(campo, '2/');
    expect(campo).toHaveAttribute('aria-invalid', 'false');
    expect(
      screen.getByText('Completa el denominador después de «/», por ejemplo 7/9.'),
    ).toBeInTheDocument();

    await user.tab();
    expect(campo).toHaveAttribute('aria-invalid', 'true');

    await user.clear(campo);
    await user.type(campo, '/5');
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Escribe un número antes de «/», por ejemplo 7/9.')).toBeInTheDocument();

    await user.clear(campo);
    await user.type(campo, '2/0');
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('El denominador no puede ser 0.')).toBeInTheDocument();
  });

  it('muestra la guía visual interactiva en lugar de las instrucciones de hoja óptica en papel', async () => {
    const user = userEvent.setup();
    const { container } = render(<Controlado />);

    expect(container.textContent).not.toMatch(/oscurecer|círculos|ejemplos visuales/i);

    await user.click(screen.getByText('Cómo escribir tu respuesta'));
    await user.click(screen.getByRole('button', { name: '2. Decimal' }));
    expect(
      screen.getByText('En decimales periódicos como 7/9, usa tres cifras después del punto.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '3. Fracción' }));
    expect(
      screen.getByText('Convierte números mixtos (como 2½) a fracción impropia o decimal.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '4. Reglas' }));
    expect(screen.getByText('Se acepta')).toBeInTheDocument();
    expect(screen.getByText('No se acepta')).toBeInTheDocument();
  });

  it('ningún ejemplo de la pantalla es respuesta de un ejercicio abierto del simulacro', async () => {
    const abiertas = (Object.values(banco.preguntas) as PreguntaPaa[]).filter((p) => p.tipo === 'abierta');
    expect(abiertas).toHaveLength(10);

    const user = userEvent.setup();
    render(<Controlado />);
    const campo = screen.getByLabelText('Tu respuesta a la pregunta 48');
    const textos = [campo.getAttribute('placeholder') ?? ''];
    const seccion = screen.getByRole('region', { name: 'Área de respuesta a la pregunta 48' });

    // Mensajes de ayuda con ejemplo.
    for (const entrada of ['2/', '.', '/5', '1//2', '1..2', '.12']) {
      await user.clear(campo);
      await user.type(campo, entrada);
      textos.push(...(seccion.querySelector('[aria-live]')?.textContent?.match(/(?:ejemplo|como) .*/g) ?? []));
    }
    await user.clear(campo);

    // Los cuatro pasos de la guía, sin los números de sus botones ni las cuentas de caracteres.
    await user.click(screen.getByText('Cómo escribir tu respuesta'));
    for (const paso of ['1. Entero', '2. Decimal', '3. Fracción', '4. Reglas']) {
      await user.click(screen.getByRole('button', { name: paso }));
      for (const el of seccion.querySelectorAll('details span, details p, details code')) {
        const texto = el.textContent ?? '';
        if (!/caracteres|usa tres cifras/.test(texto) || el.tagName === 'CODE') textos.push(texto);
        else textos.push(...(texto.match(/como \S+/g) ?? []));
      }
    }

    // «2x», «2½» y «2 1/2» cuentan como un solo ejemplo, no como un 2.
    const ejemplos = textos.flatMap((t) => t.match(/\d*\.?\d+(?:\/\d+)?(?![\d.x½]| \d)/g) ?? []);
    expect(ejemplos).toEqual(expect.arrayContaining(['8', '34', '.778', '7/9']));
    const reveladas = ejemplos.filter((e) => abiertas.some((p) => esCorrecta(p, e)));
    expect(reveladas).toEqual([]);
  });
});
