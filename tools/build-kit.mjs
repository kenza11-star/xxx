// Usage: node tools/build-kit.mjs [outDir]   (default public/assets/kit)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { texturesFor, validateGlb, writeGlb } from './kit/core.mjs';
import { buildAsset, kitNames, materials } from './kit/assets.mjs';

export function buildKit() {
  const cache = new Map(); const textureCache = k => { if (!cache.has(k)) cache.set(k, texturesFor(k, 256)); return cache.get(k); };
  const out = [];
  for (const name of kitNames) for (const lod of [0, 1]) {
    const a = buildAsset(name, lod); const glb = writeGlb(a, materials, textureCache, { lod, kit: name });
    out.push({ name, lod, file: `${a.name}.glb`, glb, triangles: a.triangles, collision: a.collision });
  }
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] ?? 'public/assets/kit'; mkdirSync(dir, { recursive: true }); const manifest = {};
  for (const e of buildKit()) {
    const v = validateGlb(e.glb); if (v.errors.length) throw new Error(`${e.file}: ${v.errors.join('; ')}`);
    writeFileSync(join(dir, e.file), e.glb); (manifest[e.name] ??= { lods: [] }).lods[e.lod] = { file: e.file, triangles: v.stats.triangles, bytes: v.stats.bytes }; manifest[e.name].size = v.stats.size; manifest[e.name].collision = e.collision;
  }
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 1)); console.log(`wrote ${Object.keys(manifest).length} assets (2 LODs each) to ${dir}`);
}
