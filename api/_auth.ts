import type { VercelRequest, VercelResponse } from '@vercel/node';
import { SignJWT, jwtVerify } from 'jose';

const COOKIE_NAME = 'tp_session';

function getJwtSecret(): Uint8Array | null {
  const secret = process.env.AUTH_JWT_SECRET;
  if (!secret) return null;
  return new TextEncoder().encode(secret);
}

export function isCloudConfigured(): boolean {
  return Boolean(process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN);
}

export function isAuthRequired(): boolean {
  return Boolean(process.env.APP_ACCESS_KEY || (process.env.GOOGLE_CLIENT_ID && process.env.ALLOWED_EMAILS));
}

export async function signSessionToken(payload: { sub: string }): Promise<string> {
  const secret = getJwtSecret();
  if (!secret) throw new Error('AUTH_JWT_SECRET not configured');
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secret);
}

export function setSessionCookie(res: VercelResponse, token: string): void {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const parts = [
    `${COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${30 * 24 * 60 * 60}`,
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: VercelResponse): void {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export async function verifyRequestSession(req: VercelRequest): Promise<boolean> {
  if (!isAuthRequired()) return true;
  const secret = getJwtSecret();
  if (!secret) return false;
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return false;
  try {
    await jwtVerify(match[1], secret);
    return true;
  } catch {
    return false;
  }
}
