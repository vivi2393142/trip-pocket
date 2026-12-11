import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyRequestSession } from './_auth.js';

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .trim();
}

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
      const raw = decodeHtmlEntities(match[1]);
      try {
        return new URL(raw, baseUrl).toString();
      } catch {
        return null;
      }
    }
  }
  return null;
}

function extractMetaTitle(html: string, finalUrl: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
    /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:title["']/i,
    /<title[^>]*>([^<]+)<\/title>/i,
  ];
  for (const regex of patterns) {
    const match = html.match(regex);
    if (match?.[1]) {
      let title = decodeHtmlEntities(match[1]);
      if (!title || title === 'Google 地圖' || title === 'Google Maps') continue;
      // For Google Maps "Place Name · Full Address", keep concise place name
      if (finalUrl.includes('google.com/maps') && title.includes(' · ')) {
        title = title.split(' · ')[0].trim();
      }
      return title.slice(0, 80);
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
    return res.status(400).json({ imageUrl: null, title: null });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(targetUrl, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'facebookexternalhit/1.1',
        'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    clearTimeout(timer);

    if (!response.ok) {
      return res.status(200).json({ imageUrl: null, title: null });
    }
    const html = await response.text();
    const finalUrl = response.url || targetUrl;
    const rawImage = extractMetaImage(html, finalUrl);
    const isGenericMapsLogo =
      rawImage &&
      (rawImage.includes('maps_512dp.png') ||
        rawImage.includes('maps/about/images/icons/') ||
        rawImage.includes('google.com/images/branding/'));
    const title = extractMetaTitle(html, finalUrl);
    return res.status(200).json({
      imageUrl: isGenericMapsLogo ? null : rawImage,
      title,
    });
  } catch {
    return res.status(200).json({ imageUrl: null, title: null });
  }
}
