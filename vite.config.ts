import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

function localOgProxyPlugin(): Plugin {
  return {
    name: 'local-og-proxy',
    configureServer(server) {
      server.middlewares.use('/api/og', async (req, res) => {
        const reqUrl = new URL(req.url || '', 'http://localhost:3000');
        const targetUrl = reqUrl.searchParams.get('url') || '';
        res.setHeader('Content-Type', 'application/json');
        if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
          res.end(JSON.stringify({ imageUrl: null }));
          return;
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
            res.end(JSON.stringify({ imageUrl: null, title: null }));
            return;
          }
          const html = await response.text();
          const finalUrl = response.url || targetUrl;
          const decodeHtml = (s: string) =>
            s
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&#39;/g, "'")
              .replace(/&#x27;/g, "'")
              .trim();
          const patterns = [
            /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
            /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
            /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
          ];
          let imageUrl: string | null = null;
          for (const regex of patterns) {
            const match = html.match(regex);
            if (match?.[1]) {
              const candidate = new URL(decodeHtml(match[1]), finalUrl).toString();
              const isGenericMapsLogo =
                candidate.includes('maps_512dp.png') ||
                candidate.includes('maps/about/images/icons/') ||
                candidate.includes('google.com/images/branding/');
              imageUrl = isGenericMapsLogo ? null : candidate;
              break;
            }
          }
          const titlePatterns = [
            /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
            /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
            /<title[^>]*>([^<]+)<\/title>/i,
          ];
          let title: string | null = null;
          for (const regex of titlePatterns) {
            const match = html.match(regex);
            if (match?.[1]) {
              let t = decodeHtml(match[1]);
              if (!t || t === 'Google 地圖' || t === 'Google Maps') continue;
              if (finalUrl.includes('google.com/maps') && t.includes(' · ')) {
                t = t.split(' · ')[0].trim();
              }
              title = t.slice(0, 80);
              break;
            }
          }
          res.end(JSON.stringify({ imageUrl, title }));
        } catch {
          res.end(JSON.stringify({ imageUrl: null }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    localOgProxyPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'Trip Pocket — 個人旅行筆記',
        short_name: 'Trip Pocket',
        description: '極簡個人旅行規劃 PWA：防誤觸瀏覽、結構固定、離線可看',
        theme_color: '#f5f4f2',
        background_color: '#f5f4f2',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/api\//],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) =>
              request.destination === 'image' ||
              url.hostname.endsWith('googleusercontent.com') ||
              url.hostname.endsWith('ggpht.com') ||
              /\.(?:png|jpe?g|webp|gif|avif|svg)(?:\?|$)/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'trippocket-images-v1',
              expiration: {
                maxEntries: 150,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 3000,
  },
});
