import { handleGenerateImage } from './_lib/aiCore.ts';

interface VercelRequest {
  method?: string;
  body?: {
    prompt?: string;
    aspectRatio?: string;
    model?: string;
    mode?: string;
    allowDiagramFallback?: boolean;
  };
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
  let parsedBody = req.body || {};
  if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body);
    } catch {
      parsedBody = {};
    }
  }
  const result = await handleGenerateImage(parsedBody);
  res.status(result.status).json(result.payload);
}
