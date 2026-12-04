import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build:{
    target:'es2022',
    assetsInlineLimit:0,
    chunkSizeWarningLimit:2500,
    rollupOptions:{output:{manualChunks:{render:['three'],physics:['@dimforge/rapier3d-compat'],network:['colyseus.js']}}},
  },
  plugins:[{
    name:'little-units-offline',
    apply:(_config,environment)=>environment.command==='build'&&environment.mode!=='android',
    async closeBundle() {
      const dist=resolve('dist');
      const files=(await readdir(dist,{recursive:true,withFileTypes:true}))
        .filter(item=>item.isFile()&&item.name!=='sw.js')
        .map(item=>'/'+resolve(item.parentPath,item.name).slice(dist.length+1).replaceAll('\\','/')).sort();
      const hash=createHash('sha256');
      for(const file of files) hash.update(await readFile(dist+file));
      const version='little-units-'+hash.digest('hex').slice(0,13);
      const worker=`
const CACHE = ${JSON.stringify(version)};
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('little-units-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match('/index.html')).then(response => response || fetch(event.request)));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(response => response || fetch(event.request)));
  }
});
`;
      await writeFile(resolve(dist,'sw.js'),worker);
    },
  }],
});
