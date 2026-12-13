/** Para abrir el panel de atajos desde un botón sin pasar estado por todo el árbol. */
export const EVENTO_ABRIR_PANEL = 'ktest:atajos';

export function abrirPanelAtajos(): void {
  window.dispatchEvent(new Event(EVENTO_ABRIR_PANEL));
}
