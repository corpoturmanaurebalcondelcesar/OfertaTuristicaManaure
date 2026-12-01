import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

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

function fotos() {
  let dir;
  return {
    name: 'corptur-fotos',
    configResolved(c) { dir = path.resolve(c.root, c.publicDir || 'public', 'Fotos'); },
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : null),
    load(id) {
      if (id !== RESOLVED) return null;
      const list = fs.existsSync(dir) ? scan(dir).sort((a, b) => a.p.localeCompare(b.p, 'es', { numeric: true })) : [];
      if (!list.length) this.warn(`Sin archivos en ${dir}: coloca las fotos en public/Fotos/.`);
      return `export default ${JSON.stringify(list)};`;
    },
    configureServer(server) {
      const refresh = (f) => {
        if (!path.resolve(f).startsWith(dir)) return;
        const m = server.moduleGraph.getModuleById(RESOLVED);
        if (m) server.moduleGraph.invalidateModule(m);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', refresh).on('unlink', refresh);
    },
  };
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
    plugins: [react(), tailwindcss(), fotos()],
    server: { host: true, port: 5173 },
    build: { chunkSizeWarningLimit: 1000 },
  };
});
