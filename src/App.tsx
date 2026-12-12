import React from 'react';
import { Route, Routes } from 'react-router';
import { SesionProvider } from './estado/SesionContext';
import { useSesion } from './estado/useSesion';
import { ExamenProvider } from './estado/ExamenContext';
import { Cargando } from './paginas/Cargando';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PantallaError } from './components/PantallaError';
import { PaginaAcceso } from './paginas/PaginaAcceso';
import { PaginaLanding } from './paginas/PaginaLanding';
import { PaginaNoEncontrada } from './paginas/PaginaNoEncontrada';
import { LayoutEstudiante } from './paginas/estudiante/LayoutEstudiante';
import { PaginaInicioEstudiante } from './paginas/estudiante/PaginaInicioEstudiante';
import { PaginaPruebas } from './paginas/estudiante/PaginaPruebas';
import { PaginaMaterial } from './paginas/estudiante/PaginaMaterial';
import { PaginaMisResultados } from './paginas/estudiante/PaginaMisResultados';
import { LayoutDocente } from './paginas/docente/LayoutDocente';
import { PaginaEstudiantesDocente } from './paginas/docente/PaginaEstudiantesDocente';
import { PaginaFichaEstudiante } from './paginas/docente/PaginaFichaEstudiante';
import { PaginaIntentosDocente } from './paginas/docente/PaginaIntentosDocente';
import { PaginaMaterialDocente } from './paginas/docente/PaginaMaterialDocente';
import { PaginaFormularioMaterial } from './paginas/docente/PaginaFormularioMaterial';
import { PaginaExamen } from './paginas/PaginaExamen';
import { PaginaResultados } from './paginas/PaginaResultados';
import { RequiereCualquierSesion, RequiereSesion } from './paginas/RequiereSesion';
import { TransicionRutas } from './movimiento/TransicionRutas';
import { AvisosProvider } from './components/Avisos';
import { PanelAtajos } from './atajos/PanelAtajos';
import { rutas } from './rutas';

/**
 * Rutas de K-test. Cada pantalla tiene su URL, «Atrás» funciona y se puede compartir
 * un enlace. Ver docs/general/decisiones/0005-react-router-y-estado.md.
 *
 * | URL                     | Pantalla                         | Quién        |
 * | /                       | Landing                          | Todos        |
 * | /entrar                 | Acceso con Google o Microsoft    | Todos        |
 * | /inicio                 | Inicio: pruebas, material y      | Estudiante   |
 * |                         | resultados a la vista            |              |
 * | /inicio/pruebas         | Simulacro y sprints              | Estudiante   |
 * | /inicio/material        | Material de estudio              | Estudiante   |
 * | /inicio/resultados      | Mis resultados                   | Estudiante   |
 * | /examen/:clave          | Examen en curso                  | Estudiante   |
 * | /resultados/:intentoId  | Resultado y solucionario         | Ambos        |
 * | /docente                | Estudiantes (inicio del docente) | Docente      |
 * | /docente/estudiantes/:id| Ficha de un estudiante           | Docente      |
 * | /docente/intentos       | Todos los intentos               | Docente      |
 * | /docente/material       | Material publicado               | Docente      |
 * | /docente/material/nuevo | Publicar material                | Docente      |
 * | /docente/material/:id   | Editar material                  | Docente      |
 * | *                       | Página no encontrada (404)       | Todos        |
 */
const Rutas: React.FC = () => {
  const { cargando, errorCarga } = useSesion();
  if (cargando) return <Cargando />;
  // El servidor no respondió: no es «no hay sesión», así que no se manda al acceso.
  if (errorCarga) {
    return (
      <PantallaError
        titulo="No pudimos cargar K-Test"
        mensaje="Revisa tu conexión e inténtalo de nuevo."
        accion="Reintentar"
        onAccion={() => window.location.reload()}
      />
    );
  }

  return (
    <TransicionRutas>
      {(ubicacion) => (
        <Routes location={ubicacion}>
          <Route path={rutas.inicio} element={<PaginaLanding />} />
          <Route path={rutas.entrar} element={<PaginaAcceso />} />

          <Route element={<RequiereSesion rol="student" />}>
            <Route element={<LayoutEstudiante />}>
              <Route path={rutas.estudiante} element={<PaginaInicioEstudiante />} />
              <Route path={rutas.pruebas} element={<PaginaPruebas />} />
              <Route path={rutas.material} element={<PaginaMaterial />} />
              <Route path={rutas.misResultados} element={<PaginaMisResultados />} />
            </Route>
            <Route path="/examen/:clave" element={<PaginaExamen />} />
          </Route>

          <Route element={<RequiereSesion rol="teacher" />}>
            <Route element={<LayoutDocente />}>
              <Route path={rutas.docente} element={<PaginaEstudiantesDocente />} />
              <Route path="/docente/estudiantes/:id" element={<PaginaFichaEstudiante />} />
              <Route path={rutas.intentosDocente} element={<PaginaIntentosDocente />} />
              <Route path={rutas.materialDocente} element={<PaginaMaterialDocente />} />
              <Route path={rutas.materialNuevo} element={<PaginaFormularioMaterial key="nuevo" />} />
              <Route path="/docente/material/:id" element={<PaginaFormularioMaterial />} />
            </Route>
          </Route>

          <Route element={<RequiereCualquierSesion />}>
            <Route path="/resultados/:intentoId" element={<PaginaResultados />} />
          </Route>

          <Route path="*" element={<PaginaNoEncontrada />} />
        </Routes>
      )}
    </TransicionRutas>
  );
};

export const App: React.FC = () => (
  <ErrorBoundary>
    <AvisosProvider>
      <SesionProvider>
        <ExamenProvider>
          <Rutas />
          <PanelAtajos />
        </ExamenProvider>
      </SesionProvider>
    </AvisosProvider>
  </ErrorBoundary>
);

export default App;
