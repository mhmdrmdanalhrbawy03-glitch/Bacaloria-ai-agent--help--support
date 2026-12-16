import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import {
  fetchAllowedAvatar,
  handleChatStream,
  handleGenerateFile,
  handleGenerateImage,
  handleTranscribe,
  handleTts,
} from './api/_lib/aiCore.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '80mb' }));

app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.json({
    ok: true,
    status: 'operational',
    uptimeSec: Math.floor(process.uptime()),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    orcaConfigured: Boolean(process.env.ORCAROUTER_API_KEY),
    edenConfigured: Boolean(process.env.EDENAI_API_KEY),
    timestamp: Date.now(),
  });
});

app.get('/api/avatar', async (req, res) => {
  const raw = typeof req.query.url === 'string' ? req.query.url : '';
  if (!raw) {
    res.status(400).end();
    return;
  }
  const result = await fetchAllowedAvatar(raw);
  if (result.status !== 200 || !result.buffer) {
    res.status(result.status).end();
    return;
  }
  res.setHeader('Content-Type', result.contentType || 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.status(200).send(result.buffer);
});

app.post('/api/chat', async (req, res) => {
  await handleChatStream(req.body || {}, res);
});

app.post('/api/transcribe', async (req, res) => {
  const result = await handleTranscribe(req.body || {});
  res.status(result.status).json(result.payload);
});

app.post('/api/tts', async (req, res) => {
  const result = await handleTts(req.body || {});
  res.status(result.status).json(result.payload);
});

app.post('/api/generate-image', async (req, res) => {
  const result = await handleGenerateImage(req.body || {});
  res.status(result.status).json(result.payload);
});

app.post('/api/generate-file', async (req, res) => {
  const result = await handleGenerateFile(req.body || {});
  res.status(result.status).json(result.payload);
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'صيغة الطلب غير صالحة.' });
      return;
    }
    next(err);
  }
);

let serverGuardsInstalled = false;
function installServerGuards() {
  if (serverGuardsInstalled) return;
  serverGuardsInstalled = true;
  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Rejection caught (24/7 guard):', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception caught (24/7 guard):', err);
  });
}

async function startServer() {
  installServerGuards();
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
}

startServer();
