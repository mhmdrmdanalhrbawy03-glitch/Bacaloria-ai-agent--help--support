import { handleTts } from './_lib/aiCore.ts';

interface VercelRequest {
  method?: string;
  body?: { text?: string; voiceName?: string };
}

interface VercelResponse {
  status(code: number): VercelResponse;
  json(data: unknown): void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }
  const result = await handleTts(req.body || {});
  res.status(result.status).json(result.payload);
}
