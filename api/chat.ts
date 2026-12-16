import { handleChatStream, type ChatRequestBody, type StreamWriter } from './_lib/aiCore.ts';

interface VercelRequest {
  method?: string;
  body?: ChatRequestBody;
}

interface VercelResponse extends StreamWriter {
  status(code: number): VercelResponse;
  json(data: unknown): void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }
  let parsedBody: ChatRequestBody = {};
  if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body) as ChatRequestBody;
    } catch {
      parsedBody = {};
    }
  } else if (req.body && typeof req.body === 'object') {
    parsedBody = req.body;
  }
  await handleChatStream(parsedBody, res);
}

