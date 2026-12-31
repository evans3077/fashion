import app from '../server.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export function normalizeVercelRequestUrl(rawUrl = '/') {
  const url = new URL(rawUrl, 'http://localhost');
  const vercelPath = url.searchParams.get('__vercel_path');
  if (vercelPath === null) {
    return rawUrl || '/';
  }

  url.searchParams.delete('__vercel_path');
  const cleanSegment = String(vercelPath || '').replace(/^\/+/, '');
  const pathname = cleanSegment === 'health' ? '/health' : `/api/${cleanSegment}`;
  const query = url.searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export default function handler(req, res) {
  req.url = normalizeVercelRequestUrl(req.url || '/');
  return app(req, res);
}
