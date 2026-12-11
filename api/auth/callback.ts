import type { VercelRequest, VercelResponse } from '@vercel/node';
import { signSessionToken } from '../_auth.js';

function getOrigin(req: VercelRequest): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  const proto = (req.headers['x-forwarded-proto'] as string) || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto.split(',')[0].trim()}://${host.split(',')[0].trim()}`;
}

function parseCookies(header: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const cookies = parseCookies(req.headers.cookie || '');

  if (!code || !state || !cookies.tp_oauth_state || cookies.tp_oauth_state !== state) {
    return res.redirect(302, '/?auth_error=invalid_state');
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const allowedEmails = (process.env.ALLOWED_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (!clientId || !clientSecret || allowedEmails.length === 0) {
    return res.redirect(302, '/?auth_error=not_configured');
  }

  try {
    const redirectUri = `${getOrigin(req)}/api/auth/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return res.redirect(302, '/?auth_error=token_exchange_failed');
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return res.redirect(302, '/?auth_error=missing_token');
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!userRes.ok) {
      return res.redirect(302, '/?auth_error=userinfo_failed');
    }

    const userInfo = (await userRes.json()) as { email?: string; email_verified?: boolean };
    const email = (userInfo.email || '').trim().toLowerCase();

    if (!userInfo.email_verified || !email || !allowedEmails.includes(email)) {
      return res.redirect(302, '/?auth_error=unauthorized');
    }

    const jwt = await signSessionToken({ sub: email });
    const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
    const clearStateCookie = `tp_oauth_state=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${
      isProd ? '; Secure' : ''
    }`;
    const sessionParts = [
      `tp_session=${jwt}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${30 * 24 * 60 * 60}`,
    ];
    if (isProd) sessionParts.push('Secure');
    res.setHeader('Set-Cookie', [clearStateCookie, sessionParts.join('; ')]);

    return res.redirect(302, '/');
  } catch {
    return res.redirect(302, '/?auth_error=oauth_error');
  }
}
