import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isCloudConfigured } from './_auth.js';
import { ensureSchema, getDb } from './_db.js';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractShareToken(req: VercelRequest): string {
  const direct = typeof req.query.share === 'string' ? req.query.share.trim() : '';
  if (direct) return direct;

  const liffState =
    typeof req.query['liff.state'] === 'string' ? req.query['liff.state'].trim() : '';
  if (liffState) {
    const normalized = liffState.startsWith('?') ? liffState.slice(1) : liffState;
    const params = new URLSearchParams(normalized);
    return params.get('share')?.trim() || '';
  }
  return '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const proto = (req.headers['x-forwarded-proto'] as string) || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'trip-pocket-two.vercel.app';
  const origin = `${proto.split(',')[0].trim()}://${host.split(',')[0].trim()}`;

  let ogTitle = 'Trip Pocket';
  let ogDesc = '極簡口袋旅行筆記 — 瀏覽行程、重點備註與旅伴留言';

  const token = extractShareToken(req);
  if (token && isCloudConfigured()) {
    try {
      const db = getDb();
      await ensureSchema(db);
      const result = await db.execute({
        sql: 'SELECT title, dates_label FROM trips WHERE share_token = ? LIMIT 1',
        args: [token],
      });
      const row = result.rows[0] as { title?: string; dates_label?: string } | undefined;
      if (row?.title) {
        ogTitle = row.dates_label ? `${row.title}（${row.dates_label}）` : row.title;
        ogDesc = 'Trip Pocket · 點擊查看最新行程與留言討論';
      }
    } catch {
      // fallback to default metadata
    }
  }

  const html = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(ogTitle)}</title>
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(ogTitle)}" />
  <meta property="og:description" content="${escapeHtml(ogDesc)}" />
  <meta property="og:image" content="${escapeHtml(origin)}/og-image.png?v=2" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(ogTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(ogDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(origin)}/og-image.png?v=2" />
</head>
<body></body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(html);
}
