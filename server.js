import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { closePool, getPool } from './db/pool.js';
import { applySecurityHeaders } from './server/middleware/security.js';
import { createApiRouter } from './server/routes/api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.use(applySecurityHeaders(process.env));
app.use((req, res, next) => {
  if (/\.test\.js$/i.test(req.path)) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  next();
});

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api', createApiRouter({ getPoolFn: getPool }));

app.use(express.static(path.join(__dirname, 'public')));
app.use('/src/assets', express.static(path.join(__dirname, 'src', 'assets')));

const PUBLIC_INDEX_PATH = path.join(__dirname, 'public', 'index.html');
const CWD_INDEX_PATH = path.join(process.cwd(), 'public', 'index.html');
let cachedGeneratedHtml = null;

async function sendSpaShell(res) {
  if (fs.existsSync(PUBLIC_INDEX_PATH)) {
    res.sendFile(PUBLIC_INDEX_PATH);
    return;
  }
  if (fs.existsSync(CWD_INDEX_PATH)) {
    res.sendFile(CWD_INDEX_PATH);
    return;
  }
  if (cachedGeneratedHtml === null) {
    try {
      const mod = await import('./server/spa-shell.generated.js');
      cachedGeneratedHtml = typeof mod.default === 'string' ? mod.default : '';
    } catch {
      cachedGeneratedHtml = '';
    }
  }
  if (cachedGeneratedHtml) {
    res.status(200).type('html').send(cachedGeneratedHtml);
    return;
  }
  res.status(404).type('text/plain').send('Not Found');
}

app.get('*', async (req, res, next) => {
  if (
    req.path.startsWith('/api/') ||
    req.path.startsWith('/assets/') ||
    req.path.startsWith('/src/') ||
    path.extname(req.path) !== ''
  ) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  try {
    await sendSpaShell(res);
  } catch (err) {
    next(err);
  }
});

export { app };
export default app;

const isVercelServerless = Boolean(process.env.VERCEL);
const isDirectRun = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === __filename;

if (!isVercelServerless && isDirectRun) {
  const server = app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });

  function handleShutdown() {
    server.close(() => {
      closePool().finally(() => process.exit(0));
    });
  }

  process.on('SIGINT', handleShutdown);
  process.on('SIGTERM', handleShutdown);
}
