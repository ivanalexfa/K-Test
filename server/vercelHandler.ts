// Suppress benign DEP0169 warning emitted by runtime wrapper invoking legacy url.parse()
if (typeof process !== 'undefined' && typeof process.on === 'function') {
  process.removeAllListeners('warning');
  process.on('warning', (rawWarning: unknown) => {
    const warning = rawWarning as { name?: string; code?: string; message?: string } | null;
    if (
      warning &&
      warning.name === 'DeprecationWarning' &&
      (warning.code === 'DEP0169' || (warning.message && warning.message.includes('url.parse')))
    ) {
      return;
    }
    console.warn(rawWarning);
  });
}

import { handleApiRequest, type ApiRequest, type ApiResponse } from './apiPlugin.ts';
import type { HttpError } from './dbDriver.ts';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '15mb',
    },
  },
};

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    const handled = await handleApiRequest(req, res);
    if (!handled && !res.writableEnded) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: `Ruta API no encontrada en el servidor (${req.method || 'GET'} ${req.url || '/'})`,
        })
      );
    }
  } catch (err: unknown) {
    console.error('Unhandled Serverless Error:', err);
    const httpErr = err as HttpError | null;
    if (!res.writableEnded) {
      res.statusCode = httpErr?.statusCode || 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: httpErr?.message || 'Error interno en la función serverless',
          code: httpErr?.code,
        })
      );
    }
  }
}
