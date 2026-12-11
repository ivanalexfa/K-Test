import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LazyMotion, MotionConfig, useReducedMotion } from 'motion/react';
import { useLocation, useNavigationType, type Location } from 'react-router';
import { ContextoMovimiento, type Movimiento } from './contexto';
import { calcularDireccion, claveDeZona, SIN_DIRECCION, type Direccion } from './direccion';
import { FantasmaOrigen } from './FantasmaOrigen';
import { decidirOrigen, registrarOrigenes, type DecisionOrigen } from './origen';
import { PantallaAnimada } from './PantallaAnimada';

// Motion se baja aparte de la primera carga; mientras llega, las pantallas cambian sin animar.
const cargarCaracteristicas = () => import('./caracteristicas').then((modulo) => modulo.default);

interface Props {
  /** Las rutas, con la ubicación que se les pasa: la pantalla que sale conserva la suya. */
  children: (ubicacion: Location) => React.ReactNode;
}

/**
 * Anima el cambio entre zonas de la app (landing, entrar, portal del estudiante, portal del
 * docente, examen, resultados, 404). Dentro de un portal el marco no se mueve: lo anima
 * `OutletAnimado`. El tipo de transición (lateral, adentro, afuera) sale de `direccion.ts`.
 */
export const TransicionRutas: React.FC<Props> = ({ children }) => {
  const ubicacion = useLocation();
  const tipoNavegacion = useNavigationType();
  const reducir = useReducedMotion() ?? false;

  // Se guarda la ruta anterior para saber de dónde viene el cambio (ajuste durante el render).
  const [ultima, setUltima] = useState<{
    key: string;
    pathname: string;
    direccion: Direccion;
    origen: DecisionOrigen | null;
  }>({
    key: ubicacion.key,
    pathname: ubicacion.pathname,
    direccion: SIN_DIRECCION,
    origen: null,
  });
  if (ultima.key !== ubicacion.key) {
    setUltima({
      key: ubicacion.key,
      pathname: ubicacion.pathname,
      direccion: calcularDireccion(ultima.pathname, ubicacion.pathname, tipoNavegacion === 'POP'),
      origen: decidirOrigen(ubicacion.key, ultima.pathname, ubicacion.pathname),
    });
  }

  const pop = tipoNavegacion === 'POP';
  const { tipo, lado } = ultima.direccion;
  // Con «reducir movimiento» no hay caja que crezca: queda el fundido corto.
  const modoOrigen = reducir ? null : (ultima.origen?.modo ?? null);
  const movimiento = useMemo<Movimiento>(
    () => ({ tipo, lado, reducir, pop, origen: modoOrigen }),
    [tipo, lado, reducir, pop, modoOrigen],
  );
  const [terminado, setTerminado] = useState('');
  const alTerminarFantasma = useCallback(() => setTerminado(ubicacion.key), [ubicacion.key]);
  useEffect(() => registrarOrigenes(), []);
  const zona = claveDeZona(ubicacion.pathname);

  return (
    <LazyMotion features={cargarCaracteristicas} strict>
      <MotionConfig reducedMotion="user">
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
              <PantallaAnimada key={zona} zona={zona}>
                {children(ubicacion)}
              </PantallaAnimada>
            </AnimatePresence>
          </div>
          {modoOrigen && ultima.origen && terminado !== ultima.key && (
            <FantasmaOrigen
              key={ultima.key}
              modo={modoOrigen}
              origen={ultima.origen.origen}
              alTerminar={alTerminarFantasma}
            />
          )}
        </ContextoMovimiento.Provider>
      </MotionConfig>
    </LazyMotion>
  );
};
