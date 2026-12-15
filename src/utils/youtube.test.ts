import { describe, expect, it } from 'vitest';
import {
  extraerIdYoutube,
  normalizarUrlYoutube,
  urlEmbedYoutube,
  urlMiniaturaYoutube,
} from './youtube';

const VIDEO_ID = 'dQw4w9WgXcQ';

describe('youtube utils', () => {
  it('extrae el ID de enlaces watch, youtu.be, shorts, embed y live', () => {
    expect(extraerIdYoutube(`https://www.youtube.com/watch?v=${VIDEO_ID}`)).toBe(VIDEO_ID);
    expect(extraerIdYoutube(`https://youtube.com/watch?v=${VIDEO_ID}&t=42s`)).toBe(VIDEO_ID);
    expect(extraerIdYoutube(`https://m.youtube.com/watch?v=${VIDEO_ID}&list=PL123`)).toBe(VIDEO_ID);
    expect(extraerIdYoutube(`https://music.youtube.com/watch?v=${VIDEO_ID}`)).toBe(VIDEO_ID);
    expect(extraerIdYoutube(`  https://youtu.be/${VIDEO_ID}?si=abc123  `)).toBe(VIDEO_ID);
    expect(extraerIdYoutube(`https://www.youtube.com/shorts/${VIDEO_ID}`)).toBe(VIDEO_ID);
    expect(extraerIdYoutube(`https://www.youtube.com/embed/${VIDEO_ID}`)).toBe(VIDEO_ID);
    expect(extraerIdYoutube(`https://www.youtube-nocookie.com/embed/${VIDEO_ID}`)).toBe(VIDEO_ID);
    expect(extraerIdYoutube(`https://www.youtube.com/live/${VIDEO_ID}?feature=share`)).toBe(VIDEO_ID);
  });

  it('normaliza la URL, genera embed sin cookies y miniatura', () => {
    const entrada = `https://youtu.be/${VIDEO_ID}?t=10`;
    expect(normalizarUrlYoutube(entrada)).toBe(`https://www.youtube.com/watch?v=${VIDEO_ID}`);
    expect(urlEmbedYoutube(entrada)).toBe(`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?rel=0`);
    expect(urlEmbedYoutube(entrada, true)).toBe(
      `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?rel=0&autoplay=1`,
    );
    expect(urlMiniaturaYoutube(entrada)).toBe(`https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`);
  });

  it('rechaza URLs vacías, esquemas peligrosos, dominios falsos o IDs inválidos', () => {
    for (const mala of [
      '',
      '   ',
      'no-es-url',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      `https://youtube.com.evil.com/watch?v=${VIDEO_ID}`,
      `https://vimeo.com/${VIDEO_ID}`,
      'https://www.youtube.com/watch?v=corto',
      'https://www.youtube.com/watch?v=demasiado_largo_123',
      'https://www.youtube.com/channel/UC12345678901',
      'https://youtu.be/',
    ]) {
      expect(extraerIdYoutube(mala)).toBeNull();
      expect(normalizarUrlYoutube(mala)).toBeNull();
      expect(urlEmbedYoutube(mala)).toBeNull();
      expect(urlMiniaturaYoutube(mala)).toBeNull();
    }
  });
});
