const HOSTS_YOUTUBE = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const ID_YOUTUBE_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extrae el identificador de 11 caracteres de un enlace válido de YouTube.
 * Soporta enlaces `watch?v=`, `youtu.be/`, `/shorts/`, `/embed/` y `/live/`.
 */
export function extraerIdYoutube(rawUrl: string): string | null {
  const limpio = rawUrl.trim();
  if (!limpio) return null;

  let parsed: URL;
  try {
    parsed = new URL(limpio);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!HOSTS_YOUTUBE.has(host)) {
    return null;
  }

  let candidate: string | null = null;
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    candidate = segments[0] ?? null;
  } else if (parsed.pathname === '/watch') {
    candidate = parsed.searchParams.get('v');
  } else if (segments.length >= 2 && (segments[0] === 'shorts' || segments[0] === 'embed' || segments[0] === 'live')) {
    candidate = segments[1] ?? null;
  }

  if (!candidate || !ID_YOUTUBE_RE.test(candidate)) {
    return null;
  }

  return candidate;
}

/** Devuelve la URL canónica de YouTube (`https://www.youtube.com/watch?v=...`), o `null` si no es válida. */
export function normalizarUrlYoutube(rawUrl: string): string | null {
  const id = extraerIdYoutube(rawUrl);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

/** Devuelve la URL de reproducción embebida con dominio de privacidad `youtube-nocookie.com`. */
export function urlEmbedYoutube(rawUrl: string, autoplay = false): string | null {
  const id = extraerIdYoutube(rawUrl);
  if (!id) return null;
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0${autoplay ? '&autoplay=1' : ''}`;
}

/** Devuelve la URL de la miniatura del video en `i.ytimg.com`. */
export function urlMiniaturaYoutube(rawUrl: string): string | null {
  const id = extraerIdYoutube(rawUrl);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}
