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
              'User-Agent':
                'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
              Accept: 'text/html,application/xhtml+xml',
            },
          });
          clearTimeout(timer);
          if (!response.ok) {
            res.end(JSON.stringify({ imageUrl: null }));
            return;
          }
          const html = await response.text();
          const patterns = [
            /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
            /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
            /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
          ];
          let imageUrl: string | null = null;
          for (const regex of patterns) {
            const match = html.match(regex);
            if (match?.[1]) {
              const candidate = new URL(match[1].replace(/&amp;/g, '&').trim(), response.url || targetUrl).toString();
              const isGenericMapsLogo =
                candidate.includes('maps_512dp.png') ||
                candidate.includes('maps/about/images/icons/') ||
                candidate.includes('google.com/images/branding/');
              imageUrl = isGenericMapsLogo ? null : candidate;
              break;
            }
          }
          res.end(JSON.stringify({ imageUrl }));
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
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: {
    port: 3000,
  },
});
