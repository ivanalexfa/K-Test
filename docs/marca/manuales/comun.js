// Comportamiento compartido de los manuales de marca. Módulo ES sin dependencias.
// Principio: el movimiento guía la mirada; nada aparece de golpe. Una sola dirección
// (desde abajo), en orden de lectura, y lo que crece lo hace desde donde nace.

const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
const todos = (selector, raiz = document) => [...raiz.querySelectorAll(selector)];

document.documentElement.classList.add('js');

/* ---------- Entrada escalonada en orden de lectura ---------- */
const PASO_MS = 60;
const MAX_RETRASO_MS = 600;

function iniciarEntradas() {
  const objetivos = todos('[data-entra], .muestra');
  if (sinMovimiento.matches || !('IntersectionObserver' in window)) {
    objetivos.forEach((el) => el.classList.add('es-visible'));
    return;
  }
  const observador = new IntersectionObserver((entradas) => {
    const visibles = entradas
      .filter((e) => e.isIntersecting)
      .map((e) => e.target)
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    visibles.forEach((el, i) => {
      observador.unobserve(el);
      el.style.transitionDelay = `${Math.min(i * PASO_MS, MAX_RETRASO_MS)}ms`;
      el.classList.add('es-visible');
      // El retraso solo sirve a la entrada; se quita para no frenar el hover.
      window.setTimeout(() => { el.style.transitionDelay = ''; }, 1500);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  objetivos.forEach((el) => observador.observe(el));
}

/* ---------- Conteo de cifras: data-cuenta="4.53" data-sufijo=":1" ---------- */
function formatear(valor, decimales, sufijo) {
  return `${valor.toFixed(decimales)}${sufijo}`;
}

function iniciarConteos() {
  const elementos = todos('[data-cuenta]');
  const datos = (el) => {
    const texto = el.dataset.cuenta;
    const final = parseFloat(texto);
    const decimales = (texto.split('.')[1] || '').length;
    return { final, decimales, sufijo: el.dataset.sufijo || '' };
  };
  if (sinMovimiento.matches || !('IntersectionObserver' in window)) {
    elementos.forEach((el) => {
      const { final, decimales, sufijo } = datos(el);
      el.textContent = formatear(final, decimales, sufijo);
    });
    return;
  }
  elementos.forEach((el) => {
    const { decimales, sufijo } = datos(el);
    el.textContent = formatear(0, decimales, sufijo);
  });
  const observador = new IntersectionObserver((entradas) => {
    entradas.forEach((entrada) => {
      if (!entrada.isIntersecting) return;
      const el = entrada.target;
      observador.unobserve(el);
      const { final, decimales, sufijo } = datos(el);
      const inicio = performance.now();
      const duracion = 900;
      const paso = (ahora) => {
        const t = Math.min((ahora - inicio) / duracion, 1);
        const suave = 1 - Math.pow(1 - t, 3);
        el.textContent = formatear(final * suave, decimales, sufijo);
        if (t < 1) requestAnimationFrame(paso);
        else el.textContent = formatear(final, decimales, sufijo);
      };
      requestAnimationFrame(paso);
    });
  }, { threshold: 0.6 });
  elementos.forEach((el) => observador.observe(el));
}

/* ---------- Copiar: <button data-copiar="#006DFF"> ---------- */
function crearAvisoCopiado() {
  const aviso = document.createElement('div');
  aviso.className = 'estado-copiado';
  aviso.setAttribute('role', 'status');
  aviso.setAttribute('aria-live', 'polite');
  document.body.append(aviso);
  return aviso;
}

async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const campo = document.createElement('textarea');
    campo.value = texto;
    campo.setAttribute('readonly', '');
    campo.style.position = 'fixed';
    campo.style.opacity = '0';
    document.body.append(campo);
    campo.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    campo.remove();
    return ok;
  }
}

function iniciarCopiar() {
  const botones = todos('[data-copiar]');
  if (!botones.length) return;
  const aviso = crearAvisoCopiado();
  botones.forEach((boton) => {
    const textoOriginal = boton.textContent.trim() || 'Copiar';
    let temporizador;
    boton.addEventListener('click', async () => {
      const valor = boton.dataset.copiar;
      const ok = await copiarTexto(valor);
      window.clearTimeout(temporizador);
      boton.textContent = ok ? 'Copiado' : 'No se pudo copiar';
      if (ok) boton.setAttribute('data-copiado', '');
      aviso.textContent = '';
      // Vaciar y volver a escribir hace que el lector de pantalla lo anuncie siempre.
      window.setTimeout(() => { aviso.textContent = ok ? `Copiado ${valor}` : 'No se pudo copiar'; }, 30);
      temporizador = window.setTimeout(() => {
        boton.textContent = textoOriginal;
        boton.removeAttribute('data-copiado');
      }, 1600);
    });
  });
}

/* ---------- Índice de secciones ---------- */
function iniciarIndice() {
  const enlaces = todos('.indice a[href^="#"]');
  if (!enlaces.length) return;
  const porId = new Map();
  enlaces.forEach((a) => {
    const seccion = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (seccion) porId.set(seccion.id, { a, seccion });
  });

  const marcar = (id) => {
    porId.forEach(({ a }, clave) => {
      if (clave === id) {
        a.setAttribute('aria-current', 'true');
        // Mantiene visible el enlace activo en la tira horizontal sin mover la página.
        const tira = a.parentElement;
        if (tira && tira.scrollWidth > tira.clientWidth) {
          tira.scrollTo({
            left: a.offsetLeft - (tira.clientWidth - a.offsetWidth) / 2,
            behavior: sinMovimiento.matches ? 'auto' : 'smooth',
          });
        }
      } else {
        a.removeAttribute('aria-current');
      }
    });
  };

  if ('IntersectionObserver' in window) {
    const observador = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => { if (e.isIntersecting) marcar(e.target.id); });
    }, { rootMargin: '-25% 0px -65% 0px' });
    porId.forEach(({ seccion }) => observador.observe(seccion));
  }

  enlaces.forEach((a) => {
    a.addEventListener('click', (evento) => {
      const destino = porId.get(decodeURIComponent(a.hash.slice(1)));
      if (!destino) return;
      evento.preventDefault();
      destino.seccion.scrollIntoView({ behavior: sinMovimiento.matches ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', a.hash);
      destino.seccion.setAttribute('tabindex', '-1');
      destino.seccion.focus({ preventScroll: true });
      marcar(destino.seccion.id);
    });
  });
}

iniciarEntradas();
iniciarConteos();
iniciarCopiar();
iniciarIndice();
