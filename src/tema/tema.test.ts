import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CLAVE_TEMA,
  aplicarTema,
  aplicarTemaDeRuta,
  elegirPreferencia,
  guardarPreferencia,
  iniciarTema,
  leerPreferencia,
  obtenerEstado,
  reiniciarTemaParaPruebas,
  resolverTema,
  rutaSiempreClara,
} from './tema';

function almacenFalso(inicial: Record<string, string> = {}) {
  const datos = { ...inicial };
  return {
    getItem: (k: string) => datos[k] ?? null,
    setItem: (k: string, v: string) => {
      datos[k] = v;
    },
    removeItem: (k: string) => {
      delete datos[k];
    },
    datos,
  };
}

describe('resolverTema', () => {
  it('claro y oscuro ignoran al sistema', () => {
    expect(resolverTema('claro', true)).toBe('claro');
    expect(resolverTema('oscuro', false)).toBe('oscuro');
  });
  it('automático sigue al sistema', () => {
    expect(resolverTema('automatico', true)).toBe('oscuro');
    expect(resolverTema('automatico', false)).toBe('claro');
  });
});

describe('preferencia guardada', () => {
  it('sin valor o con un valor raro queda en automático', () => {
    expect(leerPreferencia(almacenFalso())).toBe('automatico');
    expect(leerPreferencia(almacenFalso({ [CLAVE_TEMA]: 'morado' }))).toBe('automatico');
  });
  it('guarda claro y oscuro, y automático borra la clave', () => {
    const a = almacenFalso();
    guardarPreferencia('oscuro', a);
    expect(a.datos[CLAVE_TEMA]).toBe('oscuro');
    expect(leerPreferencia(a)).toBe('oscuro');
    guardarPreferencia('automatico', a);
    expect(CLAVE_TEMA in a.datos).toBe(false);
  });
  it('sin almacenamiento no falla', () => {
    expect(() => guardarPreferencia('claro', null)).not.toThrow();
    expect(leerPreferencia(null)).toBe('automatico');
  });
});

describe('aplicar el tema en la página', () => {
  let oscuroDelSistema = false;
  let oyente: (() => void) | undefined;

  beforeEach(() => {
    localStorage.clear();
    window.history.pushState({}, '', '/inicio'); // el portal respeta la preferencia
    document.head.innerHTML = '<meta name="theme-color" content="#ffffff">';
    document.documentElement.removeAttribute('data-tema');
    oscuroDelSistema = false;
    vi.stubGlobal(
      'matchMedia',
      vi.fn((q: string) => ({
        get matches() {
          return q.includes('prefers-color-scheme') ? oscuroDelSistema : false;
        },
        media: q,
        addEventListener: (_: string, fn: () => void) => {
          if (q.includes('prefers-color-scheme')) oyente = fn;
        },
        removeEventListener: () => {},
      })),
    );
    reiniciarTemaParaPruebas();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.pushState({}, '', '/');
  });

  it('pone data-tema, color-scheme y theme-color', () => {
    aplicarTema('oscuro', false);
    expect(document.documentElement.dataset.tema).toBe('oscuro');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#0b0b0c');
    aplicarTema('claro', false);
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#ffffff');
  });

  it('elegir persiste y reinicia lee lo guardado', () => {
    iniciarTema();
    elegirPreferencia('oscuro');
    expect(localStorage.getItem(CLAVE_TEMA)).toBe('oscuro');
    expect(obtenerEstado()).toEqual({ preferencia: 'oscuro', tema: 'oscuro' });
    reiniciarTemaParaPruebas();
    iniciarTema();
    expect(obtenerEstado().tema).toBe('oscuro');
  });

  it('en automático cambia en vivo con el sistema; con una elección fija, no', () => {
    iniciarTema();
    expect(obtenerEstado().tema).toBe('claro');
    oscuroDelSistema = true;
    oyente?.();
    expect(document.documentElement.dataset.tema).toBe('oscuro');
    elegirPreferencia('claro');
    oscuroDelSistema = false;
    oscuroDelSistema = true;
    oyente?.();
    expect(document.documentElement.dataset.tema).toBe('claro');
  });

  it('usa startViewTransition salvo con reducir movimiento', () => {
    const vt = vi.fn((fn: () => void) => fn());
    (document as unknown as { startViewTransition: typeof vt }).startViewTransition = vt;
    aplicarTema('oscuro');
    expect(vt).toHaveBeenCalledTimes(1);
    vi.stubGlobal(
      'matchMedia',
      vi.fn((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => {} })),
    );
    aplicarTema('claro');
    expect(vt).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.tema).toBe('claro');
    delete (document as unknown as { startViewTransition?: unknown }).startViewTransition;
  });
});

describe('rutaSiempreClara', () => {
  it('la landing, la entrada y cualquier ruta desconocida van siempre en claro', () => {
    for (const ruta of ['/', '/entrar', '/entrar/', '/no-existe', '/inicioo', '/examenes', '/docentes/x']) {
      expect(rutaSiempreClara(ruta), ruta).toBe(true);
    }
  });
  it('el portal, el examen y los resultados respetan la preferencia', () => {
    for (const ruta of ['/inicio', '/inicio/', '/inicio/perfil', '/docente', '/docente/estudiantes/stu-1', '/examen/simulacro', '/resultados/att-1']) {
      expect(rutaSiempreClara(ruta), ruta).toBe(false);
    }
  });
});

describe('tema por ruta', () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = '<meta name="theme-color" content="#ffffff">';
    document.documentElement.removeAttribute('data-tema');
    vi.stubGlobal('matchMedia', vi.fn((q: string) => ({ matches: false, media: q, addEventListener: () => {} })));
    reiniciarTemaParaPruebas();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.pushState({}, '', '/');
  });

  it('con Oscuro guardado, la landing queda clara y al entrar al portal vuelve el oscuro', () => {
    localStorage.setItem(CLAVE_TEMA, 'oscuro');
    window.history.pushState({}, '', '/');
    iniciarTema();
    expect(document.documentElement.dataset.tema).toBe('claro');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#ffffff');
    expect(obtenerEstado()).toEqual({ preferencia: 'oscuro', tema: 'claro' });

    window.history.pushState({}, '', '/inicio/perfil');
    aplicarTemaDeRuta();
    expect(document.documentElement.dataset.tema).toBe('oscuro');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#0b0b0c');

    window.history.pushState({}, '', '/entrar');
    aplicarTemaDeRuta();
    expect(document.documentElement.dataset.tema).toBe('claro');
  });

  it('cambiar por ruta no usa View Transition', () => {
    const vt = vi.fn((fn: () => void) => fn());
    (document as unknown as { startViewTransition: typeof vt }).startViewTransition = vt;
    localStorage.setItem(CLAVE_TEMA, 'oscuro');
    window.history.pushState({}, '', '/inicio');
    iniciarTema();
    window.history.pushState({}, '', '/');
    aplicarTemaDeRuta();
    expect(document.documentElement.dataset.tema).toBe('claro');
    expect(vt).not.toHaveBeenCalled();
    delete (document as unknown as { startViewTransition?: unknown }).startViewTransition;
  });
});
