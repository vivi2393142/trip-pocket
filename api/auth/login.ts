import type { VercelRequest, VercelResponse } from '@vercel/node';
import { setSessionCookie, signSessionToken } from '../_auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const expectedKey = process.env.APP_ACCESS_KEY;
  if (!expectedKey) {
    return res.status(400).json({ error: 'Passcode login is not configured' });
  }

  const { passcode } = (req.body || {}) as { passcode?: string };
  if (!passcode || passcode !== expectedKey) {
    return res.status(401).json({ error: '密碼錯誤' });
  }

  const token = await signSessionToken({ sub: 'owner' });
  setSessionCookie(res, token);
  return res.status(200).json({ ok: true });
}
