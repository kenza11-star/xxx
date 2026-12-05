import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import pkg from './package.json' with {type:'json'};

function revision(){
  if(process.env.VERCEL_GIT_COMMIT_SHA)return process.env.VERCEL_GIT_COMMIT_SHA;
  try{return execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}
  catch{return 'local';}
}
const release={version:pkg.version,revision:revision()};

export default defineConfig({
  define:{__GAME_RELEASE__:JSON.stringify(release)},
  build:{
    target:'es2022',
    assetsInlineLimit:0,
    chunkSizeWarningLimit:2500,
    rollupOptions:{output:{manualChunks:{render:['three'],physics:['@dimforge/rapier3d-compat'],network:['colyseus.js']}}},
  },
  plugins:[{
    name:'little-units-release',
    generateBundle(){this.emitFile({type:'asset',fileName:'build-info.json',source:JSON.stringify(release)+'\n'});},
  },{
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
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(file => new Request(file,{cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('little-units-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith(fetch(event.request,{cache:'no-cache'}).then(response => {
      if(!response.ok)throw new Error('Navigation unavailable');
      return response;
    }).catch(() => caches.open(CACHE).then(cache => cache.match('/index.html'))));
  } else if (url.pathname === '/build-info.json') {
    event.respondWith(fetch(event.request,{cache:'no-store'}).catch(() => caches.open(CACHE).then(cache => cache.match('/build-info.json'))));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(response => response || fetch(event.request)));
  }
});
`;
      await writeFile(resolve(dist,'sw.js'),worker);
    },
  }],
});
