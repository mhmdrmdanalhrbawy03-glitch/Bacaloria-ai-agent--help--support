interface VercelResponse {
  setHeader?(name: string, value: string): void;
  status(code: number): VercelResponse;
  json(data: unknown): void;
}

export default function handler(_req: unknown, res: VercelResponse) {
  res.setHeader?.('Cache-Control', 'no-store, max-age=0');
  res.status(200).json({
    ok: true,
    status: 'operational',
    uptimeSec: Math.floor(process.uptime()),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    orcaConfigured: Boolean(process.env.ORCAROUTER_API_KEY),
    edenConfigured: Boolean(process.env.EDENAI_API_KEY),
    timestamp: Date.now(),
  });
}
