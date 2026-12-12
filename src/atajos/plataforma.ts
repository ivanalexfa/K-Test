/** ¿Es un Mac (o iPad con teclado)? Decide si la tecla de mando es ⌘ o Ctrl. */
export function esMac(): boolean {
  if (typeof navigator === 'undefined') return false;
  const datos = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData;
  const plataforma = datos?.platform ?? navigator.platform ?? '';
  return /mac|iphone|ipad|ipod/i.test(plataforma);
}

/** Etiqueta de la tecla de mando: ⌘ en Mac, Ctrl en lo demás. */
export function etiquetaMando(): string {
  return esMac() ? '⌘' : 'Ctrl';
}

/** Valor para `aria-keyshortcuts` de la combinación con la tecla de mando. */
export function mandoAria(): string {
  return esMac() ? 'Meta' : 'Control';
}
