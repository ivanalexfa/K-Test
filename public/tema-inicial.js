// Tema antes del primer pintado, sin parpadeo. Archivo aparte (no en línea) porque la CSP de Vercel
// solo permite scripts de 'self' (ADR general/0012). Misma lógica que src/tema/tema.ts.
(function () {
  try {
    var p = localStorage.getItem('ktest_tema');
    var c = location.pathname.replace(/\/+$/, '') || '/';
    var portal = /^\/(inicio|docente|examen|resultados)(\/|$)/.test(c);
    var o = portal && (p === 'oscuro' || (p !== 'claro' && window.matchMedia('(prefers-color-scheme: dark)').matches));
    var r = document.documentElement;
    r.setAttribute('data-tema', o ? 'oscuro' : 'claro');
    r.style.colorScheme = o ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').setAttribute('content', o ? '#0b0b0c' : '#ffffff');
  } catch (e) {}
})();
