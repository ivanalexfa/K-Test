/**
 * El foco pasa al contenido cuando la pantalla nueva termina de entrar, nunca a mitad de la
 * salida de la vieja. `useFocoAlNavegar` deja la acción pendiente y `PantallaAnimada` la
 * dispara al terminar la animación de entrada.
 */
let pendiente: (() => void) | null = null;

export function dejarFocoPendiente(accion: () => void): void {
  pendiente = accion;
}

export function cancelarFocoPendiente(accion: () => void): void {
  if (pendiente === accion) pendiente = null;
}

export function entradaTerminada(): void {
  const accion = pendiente;
  pendiente = null;
  accion?.();
}
