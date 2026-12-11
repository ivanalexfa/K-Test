import React from 'react';
import { PantallaError } from './PantallaError';

/**
 * Atrapa los errores de render: sin esto, un fallo a mitad del examen deja la pantalla en blanco.
 * Los errores de eventos y de promesas no llegan aquí (React no los captura), por eso cada
 * guardado tiene además su propio aviso.
 */
interface Estado {
  fallo: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, Estado> {
  state: Estado = { fallo: false };

  static getDerivedStateFromError(): Estado {
    return { fallo: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Error de render:', error);
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <PantallaError
        titulo="Algo salió mal"
        mensaje="Tus respuestas del examen siguen guardadas en este dispositivo."
        accion="Recargar"
        onAccion={() => window.location.reload()}
      />
    );
  }
}
