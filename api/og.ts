import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyRequestSession } from './_auth.js';

function extractMetaImage(html: string, baseUrl: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
  ];
  for (const regex of patterns) {
    const match = html.match(regex);
    if (match?.[1]) {
      const raw = match[1].replace(/&amp;/g, '&').trim();
      try {
        return new URL(raw, baseUrl).toString();
      } catch {
        return null;
      }
    }
  }
  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!(await verifyRequestSession(req))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const targetUrl = typeof req.query.url === 'string' ? req.query.url : '';
  if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
    return res.status(400).json({ imageUrl: null });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(targetUrl, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    clearTimeout(timer);

    if (!response.ok) {
      return res.status(200).json({ imageUrl: null });
    }
    const html = await response.text();
    const rawImage = extractMetaImage(html, response.url || targetUrl);
    const isGenericMapsLogo =
      rawImage &&
      (rawImage.includes('maps_512dp.png') ||
        rawImage.includes('maps/about/images/icons/') ||
        rawImage.includes('google.com/images/branding/'));
    return res.status(200).json({ imageUrl: isGenericMapsLogo ? null : rawImage });
  } catch {
    return res.status(200).json({ imageUrl: null });
  }
}
