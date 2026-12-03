import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';

/* Content-Security-Policy (meta) solo en el build: GitHub Pages no permite cabeceras propias.
   En dev no se inyecta porque Vite usa scripts inline para HMR. */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'", // estilos inline de React (variables CSS dinámicas)
  "font-src 'self'", // fuentes alojadas en la app (@fontsource)
  "img-src 'self' data: blob: https:", // fotos locales, Drive/Googleusercontent y URLs https de la hoja
  "media-src 'self' blob: https:",
  // Videos de muestra de aves (iframe aislado con sandbox, solo tras pulsar ▶): YouTube sin cookies, Vimeo y Google Drive
  "frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com",
  "connect-src 'self' https://docs.google.com https://*.googleusercontent.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  'upgrade-insecure-requests',
].join('; ');
function securityHeaders() {
  return {
    name: 'corptur-security-meta',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head' },
    ],
  };
}

/* `virtual:fotos-manifest`: lista los archivos REALES de public/Fotos (nombre, mayúsculas, tildes, extensión) para que
   src/lib/fotos.js resuelva lo que venga escrito en el Google Sheet. Vite copia public/ a dist/ por sí solo. */
const VIRTUAL = 'virtual:fotos-manifest';
const RESOLVED = `\0${VIRTUAL}`;
const TYPES = {
  image: ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.svg'],
  video: ['.mp4', '.webm', '.mov', '.m4v'],
  audio: ['.mp3', '.ogg', '.wav', '.m4a', '.aac'],
};
const typeOf = (f) => Object.keys(TYPES).find((k) => TYPES[k].includes(path.extname(f).toLowerCase())) ?? null;
const scan = (dir, rel = '') =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    if (d.name.startsWith('.')) return [];
    const r = rel ? `${rel}/${d.name}` : d.name;
    if (d.isDirectory()) return scan(path.join(dir, d.name), r);
    const t = typeOf(d.name);
    return t ? [{ p: r.normalize('NFC'), t }] : [];
  });

/* Ubicación canónica: public/Fotos/. Si la carpeta quedó en la raíz (Fotos/ o fotos/), también se acepta:
   se sirve en dev y se copia a dist/Fotos en el build, así la URL siempre es <base>/Fotos/... */
const CANDIDATES = ['public/Fotos', 'public/fotos', 'Fotos', 'fotos'];
function fotos() {
  let dir, outDir, inPublic = false;
  return {
    name: 'corptur-fotos',
    configResolved(c) {
      outDir = path.resolve(c.root, c.build.outDir);
      const found = CANDIDATES.map((d) => path.resolve(c.root, d)).find((d) => fs.existsSync(d) && fs.statSync(d).isDirectory());
      dir = found ?? path.resolve(c.root, 'public/Fotos');
      inPublic = dir === path.resolve(c.root, c.publicDir || 'public', 'Fotos');
      c.logger.info(`[fotos] ${found ? `usando ${path.relative(c.root, dir)}` : 'SIN carpeta de fotos: crea public/Fotos/'}`);
    },
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : null),
    load(id) {
      if (id !== RESOLVED) return null;
      const list = fs.existsSync(dir) ? scan(dir).sort((a, b) => a.p.localeCompare(b.p, 'es', { numeric: true })) : [];
      if (!list.length) this.warn(`Sin archivos en ${dir}: coloca las fotos en public/Fotos/.`);
      return `export default ${JSON.stringify(list)};`;
    },
    writeBundle() {
      if (inPublic || !fs.existsSync(dir)) return; // public/ ya lo copia Vite
      fs.cpSync(dir, path.join(outDir, 'Fotos'), { recursive: true });
    },
    configureServer(server) {
      if (!inPublic) server.middlewares.use((req, res, next) => {
        const m = decodeURIComponent((req.url || '').split('?')[0]).match(/\/Fotos\/(.+)$/);
        if (!m) return next();
        const f = path.join(dir, m[1]);
        if (!f.startsWith(dir) || !fs.existsSync(f)) return next();
        fs.createReadStream(f).pipe(res);
      });
      const refresh = (f) => {
        if (!path.resolve(f).startsWith(dir)) return;
        const m = server.moduleGraph.getModuleById(RESOLVED);
        if (m) server.moduleGraph.invalidateModule(m);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.add(dir);
      server.watcher.on('add', refresh).on('unlink', refresh);
    },
  };
}

/* PWA offline-first (Workbox):
   · precache: App Shell (HTML, JS, CSS), fuentes locales, íconos y TODAS las fotos de public/Fotos (~7 MB, sin videos);
   · hoja de Google = NetworkFirst (en vivo con señal, última copia sin señal);
   · cantos = CacheFirst con soporte de peticiones Range (<audio>); src/lib/pwa.js los precalienta en segundo plano;
   · videos (decenas de MB) quedan fuera para no agotar el almacenamiento del teléfono. */
function pwa(base) {
  return VitePWA({
    registerType: 'autoUpdate',
    injectRegister: null, // se registra desde main.jsx (sin scripts inline → compatible con la CSP)
    includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
    manifest: {
      id: base, name: 'DTI Manaure – Balcón del Cesar', short_name: 'Manaure DTI', lang: 'es-CO', dir: 'ltr',
      description: 'Destino Turístico Inteligente de Manaure, Balcón del Cesar: operadores, productos, aves y mapa 3D de la Serranía del Perijá.',
      start_url: base, scope: base, display: 'standalone', orientation: 'any',
      background_color: '#0c1e15', theme_color: '#143222', categories: ['travel', 'navigation'],
      icons: [
        { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,avif,ico,woff2,webmanifest}'],
      globIgnores: ['**/*.{mp4,mov,webm,m4v}'],
      navigateFallback: 'index.html',
      navigateFallbackDenylist: [/\/Fotos\//],
      cleanupOutdatedCaches: true, clientsClaim: true, skipWaiting: true,
      maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      runtimeCaching: [
        { urlPattern: /^https:\/\/docs\.google\.com\/spreadsheets\/.*\/gviz\//, handler: 'NetworkFirst',
          options: { cacheName: 'dti-sheets', networkTimeoutSeconds: 6, expiration: { maxEntries: 20, maxAgeSeconds: 30 * 86400 }, cacheableResponse: { statuses: [200] } } },
        { urlPattern: /\/Fotos\/.+\.(?:jpe?g|png|webp|avif|gif|svg)$/i, handler: 'CacheFirst',
          options: { cacheName: 'dti-fotos', expiration: { maxEntries: 160, maxAgeSeconds: 60 * 86400, purgeOnQuotaError: true }, cacheableResponse: { statuses: [200] } } },
        { urlPattern: /\/Fotos\/.+\.(?:mp3|ogg|oga|wav|m4a|aac|opus)$/i, handler: 'CacheFirst',
          options: { cacheName: 'dti-cantos', rangeRequests: true, expiration: { maxEntries: 40, maxAgeSeconds: 90 * 86400, purgeOnQuotaError: true }, cacheableResponse: { statuses: [200] } } },
        { urlPattern: /^https:\/\/(lh3\.googleusercontent\.com|drive\.google\.com\/thumbnail)/, handler: 'CacheFirst',
          options: { cacheName: 'dti-fotos-drive', expiration: { maxEntries: 80, maxAgeSeconds: 30 * 86400, purgeOnQuotaError: true }, cacheableResponse: { statuses: [0, 200] } } },
      ],
    },
    devOptions: { enabled: false },
  });
}

// base: VITE_BASE (env o .env) → si no, el repo de GitHub Actions (/<repo>/) → "/".
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
  const ci = process.env.GITHUB_ACTIONS && repo ? (/\.github\.io$/i.test(repo) ? '/' : `/${repo}/`) : '';
  const raw = process.env.VITE_BASE || env.VITE_BASE || ci || '/';
  const base = raw === '/' ? '/' : `/${String(raw).replace(/^\/+|\/+$/g, '')}/`;
  return {
    base, // = env.VITE_BASE || '/'  (con respaldo automático al nombre del repo en GitHub Actions)
    plugins: [securityHeaders(), react(), tailwindcss(), fotos(), pwa(base)],
    server: { host: true, port: 5173 },
    build: { chunkSizeWarningLimit: 1000 },
  };
});
