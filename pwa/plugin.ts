// Writes dist/sw.js at build time with the list of every built file, so the
// app works offline from the first visit. A few lines instead of a library.
import type { Plugin } from 'vite';
import { createHash } from 'node:crypto';

const SW = (version: string, files: string[]) => `// Generated at build time. Do not edit.
const CACHE = 'human-brain-${version}';
const FILES = ${JSON.stringify(['./', ...files])};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// The page asks the new version to take over when the player agrees.
self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // The page itself: fresh when online, the saved copy when offline.
    e.respondWith(fetch(req).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put('./', copy));
      return r;
    }).catch(() => caches.match('./')));
    return;
  }
  // Built files have hashed names: the cache is always right.
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
`;

export function serviceWorker(): Plugin {
  return {
    name: 'human-brain-sw',
    // The app build only, not the Node scripts (vite build --ssr).
    apply: (config, env) => env.command === 'build' && !config.build?.ssr,
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'sw.js').sort();
      const extra = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/icon.svg'];
      const all = [...files, ...extra];
      const version = createHash('sha256').update(all.join('|')).digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: SW(version, all) });
    },
  };
}
