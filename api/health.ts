import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isAuthRequired, isCloudConfigured } from './_auth.js';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({
    ok: true,
    cloudConfigured: isCloudConfigured(),
    authRequired: isAuthRequired(),
    timestamp: new Date().toISOString(),
  });
}
