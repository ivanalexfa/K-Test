import React, { useMemo } from 'react';
import { AnimatePresence } from 'motion/react';
import { useLocation, useOutlet } from 'react-router';
import { ContextoMovimiento, useMovimiento } from './contexto';
import { esRutaDeslizada } from './deslizar';
import { PantallaAnimada } from './PantallaAnimada';

/**
 * Reemplaza a `<Outlet />` dentro de los marcos (LayoutEstudiante, LayoutDocente): el encabezado
 * se queda quieto y solo el contenido de la pestaña se anima. Cada pestaña, detalle o formulario
 * es una pantalla con su propia entrada y salida.
 */
export const OutletAnimado: React.FC = () => {
  const outlet = useOutlet();
  const { pathname } = useLocation();
  const base = useMovimiento();
  // Si se llegó deslizando, la pantalla ya está en su sitio: entra y sale sin animar.
  const instantaneo = esRutaDeslizada(pathname);
  const movimiento = useMemo(() => (instantaneo ? { ...base, instantaneo } : base), [base, instantaneo]);

  return (
    <ContextoMovimiento.Provider value={movimiento}>
      <div className="relative overflow-x-clip">
        <AnimatePresence
          mode="popLayout"
          initial={false}
          custom={movimiento}
          onExitComplete={() => {
            if (!movimiento.pop) window.scrollTo({ top: 0 });
          }}
        >
          <PantallaAnimada key={pathname} zona={pathname}>
            {outlet}
          </PantallaAnimada>
        </AnimatePresence>
      </div>
    </ContextoMovimiento.Provider>
  );
};
