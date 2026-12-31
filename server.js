import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { closePool, getPool } from './db/pool.js';
import { createApiRouter } from './server/routes/api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (/\.test\.js$/i.test(req.path)) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  next();
});

app.use(express.json({ limit: '64kb' }));

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api', createApiRouter({ getPoolFn: getPool }));

app.use(express.static(path.join(__dirname, 'public')));
app.use('/src/assets', express.static(path.join(__dirname, 'src', 'assets')));

app.get('*', (req, res) => {
  if (
    req.path.startsWith('/api/') ||
    req.path.startsWith('/assets/') ||
    req.path.startsWith('/src/') ||
    path.extname(req.path) !== ''
  ) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const server = app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});

async function handleShutdown() {
  server.close(() => {
    closePool().finally(() => process.exit(0));
  });
}

process.on('SIGINT', handleShutdown);
process.on('SIGTERM', handleShutdown);
