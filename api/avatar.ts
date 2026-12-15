import { fetchAllowedAvatar } from './_lib/aiCore.ts';

interface VercelRequest {
  method?: string;
  query?: { url?: string | string[] };
}

interface VercelResponse {
  status(code: number): VercelResponse;
  setHeader(name: string, value: string): void;
  send(body: unknown): void;
  end(): void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.status(405).end();
    return;
  }
  const raw = Array.isArray(req.query?.url) ? req.query.url[0] : req.query?.url;
  if (!raw || typeof raw !== 'string') {
    res.status(400).end();
    return;
  }
  const result = await fetchAllowedAvatar(raw);
  if (result.status !== 200 || !result.buffer) {
    res.status(result.status).end();
    return;
  }
  res.setHeader('Content-Type', result.contentType || 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
  res.status(200).send(result.buffer);
}
