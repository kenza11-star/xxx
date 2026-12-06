// Procedural mesh + PBR texture + GLB writer. Pure Node, no dependencies.
import { deflateSync } from 'node:zlib';

// ---------- transforms (column-free: we keep rotation matrix R and translation t) ----------
const I3 = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mul3 = (a, b) => { const o = new Array(9).fill(0); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) o[r * 3 + c] += a[r * 3 + k] * b[k * 3 + c]; return o; };
const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
export class Xf {
  constructor(R = I3(), t = [0, 0, 0]) { this.R = R; this.t = t; }
  at(x, y, z) { return new Xf(this.R, [this.t[0] + this.R[0] * x + this.R[1] * y + this.R[2] * z, this.t[1] + this.R[3] * x + this.R[4] * y + this.R[5] * z, this.t[2] + this.R[6] * x + this.R[7] * y + this.R[8] * z]); }
  rx(a) { return new Xf(mul3(this.R, rotX(a)), this.t); } ry(a) { return new Xf(mul3(this.R, rotY(a)), this.t); } rz(a) { return new Xf(mul3(this.R, rotZ(a)), this.t); }
  p(v) { const R = this.R; return [R[0] * v[0] + R[1] * v[1] + R[2] * v[2] + this.t[0], R[3] * v[0] + R[4] * v[1] + R[5] * v[2] + this.t[1], R[6] * v[0] + R[7] * v[1] + R[8] * v[2] + this.t[2]]; }
  n(v) { const R = this.R; return [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]]; }
}
export const X0 = new Xf();

// ---------- geometry ----------
/** One primitive per material. UVs are in metres (1 unit = 1 m) so texel density is identical on every asset. */
export class Prim { constructor(material) { this.material = material; this.pos = []; this.nor = []; this.uv = []; this.idx = []; } }
export class Asset {
  constructor(name) { this.name = name; this.prims = new Map(); this.collision = null; }
  prim(material) { if (!this.prims.has(material)) this.prims.set(material, new Prim(material)); return this.prims.get(material); }
  get triangles() { let n = 0; for (const p of this.prims.values()) n += p.idx.length / 3; return n; }
}
const norm = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Quad with flat normal; UV from the dominant axis of the normal (box projection, metres). */
function quad(prim, xf, a, b, c, d, nHint) {
  const A = xf.p(a), B = xf.p(b), C = xf.p(c), D = xf.p(d);
  let n = norm(cross(sub(B, A), sub(C, A)));
  const nh = xf.n(nHint); if (n[0] * nh[0] + n[1] * nh[1] + n[2] * nh[2] < 0) n = n.map(v => -v);
  const ax = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])]; const m = ax.indexOf(Math.max(...ax));
  const uvOf = p => (m === 0 ? [p[2], p[1]] : m === 1 ? [p[0], p[2]] : [p[0], p[1]]);
  const base = prim.pos.length / 3;
  for (const p of [A, B, C, D]) { prim.pos.push(...p); prim.nor.push(...n); prim.uv.push(...uvOf(p)); }
  // wind so that the geometric normal matches n
  const g = cross(sub(B, A), sub(C, A)); const ok = g[0] * n[0] + g[1] * n[1] + g[2] * n[2] > 0;
  prim.idx.push(...(ok ? [base, base + 1, base + 2, base, base + 2, base + 3] : [base, base + 2, base + 1, base, base + 3, base + 2]));
}
function tri(prim, xf, a, b, c, nHint) {
  const A = xf.p(a), B = xf.p(b), C = xf.p(c); let n = norm(cross(sub(B, A), sub(C, A))); const nh = xf.n(nHint);
  if (n[0] * nh[0] + n[1] * nh[1] + n[2] * nh[2] < 0) n = n.map(v => -v);
  const ax = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])]; const m = ax.indexOf(Math.max(...ax)); const base = prim.pos.length / 3;
  for (const p of [A, B, C]) { prim.pos.push(...p); prim.nor.push(...n); prim.uv.push(...(m === 0 ? [p[2], p[1]] : m === 1 ? [p[0], p[2]] : [p[0], p[1]])); }
  const g = cross(sub(B, A), sub(C, A)); prim.idx.push(...(g[0] * n[0] + g[1] * n[1] + g[2] * n[2] > 0 ? [base, base + 1, base + 2] : [base, base + 2, base + 1]));
}

/** Bevelled box centred on the xf origin: 6 inset faces + 12 chamfer strips + 8 corner triangles. */
export function box(asset, mat, xf, sx, sy, sz, bevel = 0.012) {
  const prim = asset.prim(mat); const b = Math.min(bevel, sx / 2 - 1e-4, sy / 2 - 1e-4, sz / 2 - 1e-4);
  const h = [sx / 2, sy / 2, sz / 2]; const s = [-1, 1];
  if (b <= 0) { for (const ax of [0, 1, 2]) for (const sg of s) face(prim, xf, h, ax, sg, 0); return; }
  for (const ax of [0, 1, 2]) for (const sg of s) face(prim, xf, h, ax, sg, b);
  // edges
  for (const [a1, a2] of [[0, 1], [0, 2], [1, 2]]) for (const s1 of s) for (const s2 of s) {
    const a3 = 3 - a1 - a2; const mk = (t) => { const v = [0, 0, 0]; v[a1] = s1 * h[a1]; v[a2] = s2 * h[a2]; v[a3] = t; return v; };
    const o1 = v => { const w = [...v]; w[a1] -= s1 * b; return w; }, o2 = v => { const w = [...v]; w[a2] -= s2 * b; return w; };
    const lo = -h[a3] + b, hi = h[a3] - b; const n = [0, 0, 0]; n[a1] = s1; n[a2] = s2;
    quad(prim, xf, o1(mk(lo)), o2(mk(lo)), o2(mk(hi)), o1(mk(hi)), n);
  }
  // corners
  for (const sx_ of s) for (const sy_ of s) for (const sz_ of s) {
    const sg = [sx_, sy_, sz_]; const c = i => sg[i] * h[i];
    const p = [[c(0) - sx_ * b, c(1) - sy_ * 0, c(2) - sz_ * 0]];
    const A = [c(0), c(1) - sy_ * b, c(2) - sz_ * b], B = [c(0) - sx_ * b, c(1), c(2) - sz_ * b], C = [c(0) - sx_ * b, c(1) - sy_ * b, c(2)];
    void p; tri(prim, xf, A, B, C, sg);
  }
}
function face(prim, xf, h, ax, sg, b) {
  const u = (ax + 1) % 3, v = (ax + 2) % 3; const mk = (du, dv) => { const p = [0, 0, 0]; p[ax] = sg * h[ax]; p[u] = du * (h[u] - b); p[v] = dv * (h[v] - b); return p; };
  const n = [0, 0, 0]; n[ax] = sg; quad(prim, xf, mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1), n);
}

/** Smooth lathe around local Y. profile = [[radius, y], ...] bottom to top. */
export function lathe(asset, mat, xf, profile, seg = 24, cap = true) {
  const prim = asset.prim(mat);
  const segN = i => { const [r0, y0] = profile[i], [r1, y1] = profile[i + 1]; const nr = y1 - y0, ny = -(r1 - r0); const l = Math.hypot(nr, ny) || 1; return [nr / l, ny / l]; };
  // expand the profile: smooth normals on gentle bends, split rings (hard edge) on sharp corners
  const rings = [];
  for (let i = 0; i < profile.length; i++) {
    const prev = i > 0 ? segN(i - 1) : null, next = i < profile.length - 1 ? segN(i) : null;
    if (prev && next && prev[0] * next[0] + prev[1] * next[1] < 0.5) { rings.push({ p: profile[i], n: prev }, { p: profile[i], n: next }); }
    else { const n = prev && next ? [prev[0] + next[0], prev[1] + next[1]] : prev ?? next; const l = Math.hypot(...n) || 1; rings.push({ p: profile[i], n: [n[0] / l, n[1] / l] }); }
  }
  const base = prim.pos.length / 3;
  for (const { p: [r, y], n: [nr, ny] } of rings) for (let k = 0; k <= seg; k++) {
    const a = (k / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    prim.pos.push(...xf.p([r * c, y, r * s])); prim.nor.push(...norm(xf.n([nr * c, ny, nr * s]))); prim.uv.push((k / seg) * Math.PI * 2 * Math.max(r, 0.02), y);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const [r0, y0] = rings[i].p, [r1, y1] = rings[i + 1].p; if (r0 === r1 && y0 === y1) continue;
    for (let k = 0; k < seg; k++) { const a = base + i * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1; prim.idx.push(a, c, b, b, c, d); }
  }
  if (cap) for (const [i, up] of [[0, false], [profile.length - 1, true]]) {
    const [r, y] = profile[i]; if (r < 1e-4) continue; const cb = prim.pos.length / 3; const N = norm(xf.n([0, up ? 1 : -1, 0]));
    prim.pos.push(...xf.p([0, y, 0])); prim.nor.push(...N); prim.uv.push(0, 0);
    for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2; prim.pos.push(...xf.p([r * Math.cos(a), y, r * Math.sin(a)])); prim.nor.push(...N); prim.uv.push(r * Math.cos(a), r * Math.sin(a)); }
    for (let k = 0; k < seg; k++) prim.idx.push(...(up ? [cb, cb + 2 + k, cb + 1 + k] : [cb, cb + 1 + k, cb + 2 + k]));
  }
}
/** Cylinder along local Y, rounded by a small chamfer. */
export const cyl = (asset, mat, xf, r, h, seg = 24, ch = 0.006) => lathe(asset, mat, xf, ch > 0 ? [[0, -h / 2], [r - ch, -h / 2], [r, -h / 2 + ch], [r, h / 2 - ch], [r - ch, h / 2], [0, h / 2]] : [[0, -h / 2], [r, -h / 2], [r, h / 2], [0, h / 2]], seg);
/** Tube (hollow ring) around local Y. */
export const tube = (asset, mat, xf, ro, ri, h, seg = 32) => lathe(asset, mat, xf, [[ri, -h / 2], [ro, -h / 2], [ro, h / 2], [ri, h / 2], [ri, -h / 2]], seg, false);
/** Flat blade/leaf: a tapered double-sided quad strip bent along z. */
export function leaf(asset, mat, xf, len, wid, bend = 0.3, seg = 6) {
  const prim = asset.prim(mat); const base = prim.pos.length / 3;
  for (const side of [1, -1]) {
    const b0 = prim.pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, w = wid * Math.sin(Math.PI * (0.12 + 0.88 * t)) * (1 - 0.5 * t); const y = len * t, z = bend * len * t * t;
      for (const sx of [-1, 1]) { prim.pos.push(...xf.p([sx * w / 2, y, z])); const n = xf.n([0, -bend * 2 * t * side, side]); const nn = norm(n); prim.nor.push(...nn); prim.uv.push(sx * w / 2, y); }
    }
    for (let i = 0; i < seg; i++) { const a = b0 + i * 2; prim.idx.push(...(side > 0 ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])); }
  }
  void base;
}

// ---------- textures (procedural, tileable at 1 m) ----------
function crc32(buf) { let c, crc = ~0; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return ~crc >>> 0; }
export function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Tileable value noise on an N×N lattice. */
function vnoise(x, y, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sm = t => t * t * (3 - 2 * t);
  const v = (i, j) => hash(((i % period) + period) % period, ((j % period) + period) % period, seed);
  const a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1);
  return a + (b - a) * sm(fx) + (c - a) * sm(fy) + (a - b - c + d) * sm(fx) * sm(fy);
}
/** Returns {albedo, normal, orm} PNG buffers for a material family. kind: brushed | panel | floor */
export function texturesFor(kind, size = 256) {
  const N = size, height = new Float32Array(N * N), alb = new Uint8Array(N * N * 4), orm = new Uint8Array(N * N * 4), nor = new Uint8Array(N * N * 4);
  const seam = (u) => Math.min(u, 1 - u); // distance to tile edge in metres (tile = 1 m)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N; let h = 0, base = 0.6, rough = 0.5, metal = 0, ao = 1, tint = [1, 1, 1];
    if (kind === 'brushed') { const streak = vnoise(u * 4, v * 128, 4, 1) * 0.6 + vnoise(u * 8, v * 256, 8, 2) * 0.4; h = streak * 0.02; base = 0.62 + streak * 0.12; rough = 0.32 + streak * 0.18; metal = 1; }
    else if (kind === 'panel') {
      const d = Math.min(seam(u), seam(v)); const groove = d < 0.006 ? 1 : 0; const rivet = [0.06, 0.94].some(a => [0.06, 0.94].some(b => Math.hypot(u - a, v - b) < 0.012));
      const n = vnoise(u * 32, v * 32, 32, 3); h = -groove * 0.5 + (rivet ? 0.3 : 0) + n * 0.03; base = 0.9 - groove * 0.35 - n * 0.04; rough = 0.55 + n * 0.15; ao = 1 - groove * 0.5; tint = [1, 1, 1.02];
    } else {
      const tile = 0.5, tu = (u % tile) / tile, tv = (v % tile) / tile; const d = Math.min(tu, 1 - tu, tv, 1 - tv); const groove = d < 0.015 ? 1 : 0; const n = vnoise(u * 64, v * 64, 64, 4), m = vnoise(u * 8, v * 8, 8, 5);
      h = -groove * 0.4 + n * 0.05; base = 0.74 + (n - 0.5) * 0.08 + (m - 0.5) * 0.06 - groove * 0.3; rough = 0.45 + n * 0.25 + (1 - m) * 0.1; ao = 1 - groove * 0.6; tint = [1, 1, 1.03];
    }
    height[y * N + x] = h; const i = (y * N + x) * 4;
    alb[i] = Math.min(255, Math.round(base * 255 * tint[0])); alb[i + 1] = Math.min(255, Math.round(base * 255 * tint[1])); alb[i + 2] = Math.min(255, Math.round(base * 255 * tint[2])); alb[i + 3] = 255;
    orm[i] = Math.round(ao * 255); orm[i + 1] = Math.round(Math.min(1, rough) * 255); orm[i + 2] = Math.round(metal * 255); orm[i + 3] = 255;
  }
  const S = kind === 'brushed' ? 2.0 : 6.0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const g = (xx, yy) => height[((yy + N) % N) * N + ((xx + N) % N)];
    const dx = (g(x + 1, y) - g(x - 1, y)) * S * 8, dy = (g(x, y + 1) - g(x, y - 1)) * S * 8; const n = norm([-dx, -dy, 1]); const i = (y * N + x) * 4;
    nor[i] = Math.round((n[0] * 0.5 + 0.5) * 255); nor[i + 1] = Math.round((n[1] * 0.5 + 0.5) * 255); nor[i + 2] = Math.round((n[2] * 0.5 + 0.5) * 255); nor[i + 3] = 255;
  }
  return { albedo: png(N, N, alb), normal: png(N, N, nor), orm: png(N, N, orm) };
}

// ---------- GLB ----------
/** materials: name -> {color:[r,g,b,a], metallic, roughness, emissive?:[r,g,b], tex?:'brushed'|'panel'|'floor', alpha?:'BLEND'} */
export function writeGlb(asset, materials, textureCache, extras = {}) {
  const bin = []; let offset = 0; const views = [], accessors = [], images = [], textures = [], samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];
  const addView = (buf, target) => { const pad = (4 - (offset % 4)) % 4; if (pad) { bin.push(Buffer.alloc(pad)); offset += pad; } views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, ...(target ? { target } : {}) }); bin.push(buf); offset += buf.length; return views.length - 1; };
  const addAcc = (arr, type, comp, target, count, minmax) => { const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const view = addView(buf, target); accessors.push({ bufferView: view, componentType: comp, count, type, ...(minmax ? minmax : {}) }); return accessors.length - 1; };
  const texIndex = new Map(); const gltfMats = []; const matIndex = new Map();
  const tex = (key, buf) => { if (texIndex.has(key)) return texIndex.get(key); const v = addView(buf); images.push({ bufferView: v, mimeType: 'image/png' }); textures.push({ sampler: 0, source: images.length - 1 }); texIndex.set(key, textures.length - 1); return textures.length - 1; };
  const prims = [];
  for (const [name, p] of asset.prims) {
    if (!p.idx.length) continue;
    if (!matIndex.has(name)) {
      const d = materials[name]; if (!d) throw new Error(`asset ${asset.name} uses unknown material ${name}`);
      const m = { name, pbrMetallicRoughness: { baseColorFactor: d.color, metallicFactor: d.metallic, roughnessFactor: d.roughness } };
      if (d.tex) {
        const t = textureCache(d.tex);
        m.pbrMetallicRoughness.baseColorTexture = { index: tex(d.tex + ':a', t.albedo) };
        m.pbrMetallicRoughness.metallicRoughnessTexture = { index: tex(d.tex + ':orm', t.orm) };
        m.normalTexture = { index: tex(d.tex + ':n', t.normal), scale: 1 }; m.occlusionTexture = { index: tex(d.tex + ':orm', t.orm) };
        if (d.tex !== 'brushed') m.pbrMetallicRoughness.metallicFactor = d.metallic; // dielectric families keep metal from the factor
      }
      if (d.emissive) m.emissiveFactor = d.emissive; if (d.alpha) m.alphaMode = d.alpha; if (d.doubleSided) m.doubleSided = true;
      gltfMats.push(m); matIndex.set(name, gltfMats.length - 1);
    }
    const pos = new Float32Array(p.pos), nor = new Float32Array(p.nor), uv = new Float32Array(p.uv); const idx = new Uint32Array(p.idx); const n = pos.length / 3;
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i * 3 + k]); mx[k] = Math.max(mx[k], pos[i * 3 + k]); }
    prims.push({ attributes: { POSITION: addAcc(pos, 'VEC3', 5126, 34962, n, { min: mn, max: mx }), NORMAL: addAcc(nor, 'VEC3', 5126, 34962, n), TEXCOORD_0: addAcc(uv, 'VEC2', 5126, 34962, n) }, indices: addAcc(idx, 'SCALAR', 5125, 34963, idx.length), material: matIndex.get(name) });
  }
  const json = { asset: { version: '2.0', generator: 'little-units kit builder' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: asset.name, mesh: 0, extras: { collision: asset.collision, ...extras } }], meshes: [{ name: asset.name, primitives: prims }], materials: gltfMats, accessors, bufferViews: views, buffers: [{ byteLength: offset }], ...(textures.length ? { textures, images, samplers } : {}) };
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  let bb = Buffer.concat(bin); bb = Buffer.concat([bb, Buffer.alloc((4 - (bb.length % 4)) % 4)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bb.length, 8);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.writeUInt32LE(0x4e4f534a, 4); const c2 = Buffer.alloc(8); c2.writeUInt32LE(bb.length, 0); c2.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, c1, js, c2, bb]);
}

/** Independent validator: parses the GLB bytes and checks structure, ranges and normals. Returns {errors, stats}. */
export function validateGlb(buf) {
  const errors = []; if (buf.readUInt32LE(0) !== 0x46546c67) return { errors: ['bad magic'], stats: {} };
  if (buf.readUInt32LE(8) !== buf.length) errors.push('declared length mismatch');
  const jl = buf.readUInt32LE(12); const json = JSON.parse(buf.subarray(20, 20 + jl).toString()); const binStart = 20 + jl + 8; const bin = buf.subarray(binStart);
  let tris = 0; const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  const read = (ai) => { const a = json.accessors[ai], v = json.bufferViews[a.bufferView]; const comp = a.type === 'VEC3' ? 3 : a.type === 'VEC2' ? 2 : 1; const o = binStart + v.byteOffset + (a.byteOffset ?? 0); if (o % 4) errors.push('misaligned accessor'); const len = a.count * comp; const arr = a.componentType === 5125 ? new Uint32Array(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + len * 4)) : new Float32Array(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + len * 4)); return { arr, comp, a }; };
  for (const m of json.meshes) for (const p of m.primitives) {
    const P = read(p.attributes.POSITION), Nn = read(p.attributes.NORMAL), U = read(p.attributes.TEXCOORD_0), Ix = read(p.indices);
    if (!(P.a.count === Nn.a.count && P.a.count === U.a.count)) errors.push('attribute count mismatch');
    for (const i of Ix.arr) if (i >= P.a.count) { errors.push('index out of range'); break; }
    if (Ix.arr.length % 3) errors.push('index count not multiple of 3');
    for (let i = 0; i < Nn.arr.length; i += 3) { const l = Math.hypot(Nn.arr[i], Nn.arr[i + 1], Nn.arr[i + 2]); if (Math.abs(l - 1) > 1e-3) { errors.push('non-unit normal'); break; } }
    for (const f of [...P.arr, ...U.arr]) if (!Number.isFinite(f)) { errors.push('non-finite value'); break; }
    for (let i = 0; i < P.arr.length; i += 3) for (let k = 0; k < 3; k++) { box.min[k] = Math.min(box.min[k], P.arr[i + k]); box.max[k] = Math.max(box.max[k], P.arr[i + k]); }
    // degenerate triangles and outward winding check against stored normals
    let bad = 0; for (let i = 0; i < Ix.arr.length; i += 3) { const [a, b, c] = [Ix.arr[i], Ix.arr[i + 1], Ix.arr[i + 2]].map(j => [P.arr[j * 3], P.arr[j * 3 + 1], P.arr[j * 3 + 2]]); const g = cross(sub(b, a), sub(c, a)); const nrm = [Nn.arr[Ix.arr[i] * 3], Nn.arr[Ix.arr[i] * 3 + 1], Nn.arr[Ix.arr[i] * 3 + 2]]; if (Math.hypot(...g) > 1e-5 && g[0] * nrm[0] + g[1] * nrm[1] + g[2] * nrm[2] < 0) bad++; }
    if (bad > Ix.arr.length / 3 * 0.02) errors.push(`${bad} triangles wound against their normals`);
    tris += Ix.arr.length / 3;
  }
  if (!json.materials?.length) errors.push('no materials');
  return { errors, stats: { triangles: tris, size: box.max.map((v, k) => +(v - box.min[k]).toFixed(3)), min: box.min, max: box.max, materials: json.materials.length, textures: json.textures?.length ?? 0, bytes: buf.length } };
}
