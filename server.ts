import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fetchAllowedAvatar, handleChatStream, handleTranscribe, handleTts } from './api/_lib/aiCore.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '80mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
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

async function startServer() {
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
