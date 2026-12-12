/** Velocidad vertical en px/s (positiva hacia abajo) a partir de las últimas muestras (~100 ms). */
export function velocidadVertical(muestras: readonly { t: number; x: number }[]): number {
  if (muestras.length < 2) return 0;
  const ultima = muestras[muestras.length - 1];
  const primera = muestras.find((s) => ultima.t - s.t <= 100) ?? muestras[0];
  const dt = ultima.t - primera.t;
  return dt > 0 ? ((ultima.x - primera.x) / dt) * 1000 : 0;
}
