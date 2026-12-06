import { levelRooms, links, rooms } from './layout.js';
import { corridorRects, ATRIUM_VOID } from './geometry.js';
import { canEnter, linkOpen } from './nav.js';
import { levelIds, levelNames, levelY, MAP_HALF, nodeId } from './types.js';
import type { LevelId, Permission, Rect } from './types.js';

export const CELL = 4;
const N = (MAP_HALF * 2) / CELL;
/** Fog of war: explored 4 m cells per level. */
export type Fog = Record<LevelId, Set<number>>;
export const newFog = (): Fog => Object.fromEntries(levelIds.map(l => [l, new Set<number>()])) as Fog;
const cellOf = (x: number, z: number) => Math.floor((z + MAP_HALF) / CELL) * N + Math.floor((x + MAP_HALF) / CELL);
export function reveal(fog: Fog, level: LevelId, x: number, z: number, radius = 14): number {
  let added = 0;
  for (let dz = -radius; dz <= radius; dz += CELL) for (let dx = -radius; dx <= radius; dx += CELL) {
    if (dx * dx + dz * dz > radius * radius) continue;
    const px = x + dx, pz = z + dz;
    if (px < -MAP_HALF || px >= MAP_HALF || pz < -MAP_HALF || pz >= MAP_HALF) continue;
    const c = cellOf(px, pz); if (!fog[level].has(c)) { fog[level].add(c); added++; }
  }
  return added;
}
export const isExplored = (fog: Fog, level: LevelId, x: number, z: number) => fog[level].has(cellOf(x, z));
const roomExplored = (fog: Fog, level: LevelId, [x0, z0, x1, z1]: Rect) => {
  for (let z = z0 + 1; z < z1; z += CELL) for (let x = x0 + 1; x < x1; x += CELL) if (fog[level].has(cellOf(x, z))) return true;
  return false;
};

export interface Marker { kind: 'player' | 'mission' | 'waypoint' | 'teammate'; x: number; z: number; label?: string; level: LevelId }
export interface MapOptions { level: LevelId; fog?: Fog; grants?: ReadonlySet<Permission>; markers?: readonly Marker[]; scale?: number; revealAll?: boolean }

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** Builds the 2D map for a level straight from the layout geometry. */
export function mapSvg(o: MapOptions): string {
  const s = o.scale ?? 4, grants = o.grants ?? new Set<Permission>(), size = MAP_HALF * 2 * s;
  const X = (x: number) => ((x + MAP_HALF) * s).toFixed(1), Z = (z: number) => ((z + MAP_HALF) * s).toFixed(1), L = (n: number) => (n * s).toFixed(1);
  const out: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(o.level + ' ' + levelNames[o.level])}">`,
    `<rect width="${size}" height="${size}" fill="#0b1018"/>`];
  const seen = (r: Rect) => o.revealAll || !o.fog || roomExplored(o.fog, o.level, r);
  for (const l of links) {
    if (l.hidden && !linkOpen(l, grants)) continue;
    if (['door', 'corridor', 'bridge', 'tunnel', 'secret'].includes(l.kind) && l.stops[0]!.level === o.level) {
      const open = linkOpen(l, grants);
      for (const c of corridorRects(l)) if (seen(c)) out.push(`<rect data-link="${l.id}" x="${X(c[0])}" y="${Z(c[1])}" width="${L(c[2] - c[0])}" height="${L(c[3] - c[1])}" fill="${open ? '#2b3645' : '#3a2f33'}"/>`);
    }
  }
  for (const r of levelRooms(o.level)) {
    const [x0, z0, x1, z1] = r.rect; const known = seen(r.rect);
    const open = canEnter(nodeId(r.id, o.level), grants);
    const fill = !known ? '#10161f' : r.sealed ? '#3a1f26' : open ? '#243044' : '#3a2f33';
    out.push(`<rect data-room="${r.id}" x="${X(x0)}" y="${Z(z0)}" width="${L(x1 - x0)}" height="${L(z1 - z0)}" fill="${fill}" stroke="${known ? '#8fb4e8' : '#1d2735'}" stroke-width="${known ? 1.5 : 1}"/>`);
    if (r.void && o.level !== 'L1') { const [a, b, c, d] = ATRIUM_VOID; out.push(`<rect x="${X(a)}" y="${Z(b)}" width="${L(c - a)}" height="${L(d - b)}" fill="#0b1018" stroke="#5f7da8" stroke-dasharray="4 3"/>`); }
    if (known) out.push(`<text x="${X((x0 + x1) / 2)}" y="${Z((z0 + z1) / 2)}" fill="${open ? '#e6edf7' : '#a0a8b5'}" font-size="${(3.2 * s).toFixed(0)}" text-anchor="middle" font-family="sans-serif">${r.index} ${esc(r.name)}${open ? '' : ' 🔒'}</text>`);
  }
  for (const l of links) {
    if (!['stairs', 'elevator', 'ladder'].includes(l.kind) || !l.stops.some(t => t.level === o.level)) continue;
    const [px, pz] = l.path[0]!; const glyph = l.kind === 'elevator' ? 'E' : l.kind === 'ladder' ? 'L' : 'S';
    const k = o.revealAll || !o.fog || isExplored(o.fog, o.level, px, pz);
    if (k && !(l.hidden && !linkOpen(l, grants))) out.push(`<g data-link="${l.id}"><circle cx="${X(px)}" cy="${Z(pz)}" r="${L(2)}" fill="${linkOpen(l, grants) ? '#3d7be0' : '#6b7280'}"/><text x="${X(px)}" y="${(+Z(pz) + 1.2 * s).toFixed(1)}" font-size="${(3 * s).toFixed(0)}" fill="#fff" text-anchor="middle" font-family="sans-serif">${glyph}</text></g>`);
  }
  for (const m of o.markers ?? []) if (m.level === o.level)
    out.push(`<circle data-marker="${m.kind}" cx="${X(m.x)}" cy="${Z(m.z)}" r="${L(m.kind === 'player' ? 1.8 : 1.4)}" fill="${{ player: '#ffffff', mission: '#4da3ff', waypoint: '#9fd0ff', teammate: '#7ad7b0' }[m.kind]}"/>`);
  return out.join('') + '</svg>';
}

/** Isometric projection for the 3D-overview/isometric map (screen units are metres). */
export function iso(x: number, y: number, z: number): [number, number] {
  const c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6);
  return [(x - z) * c, (x + z) * s - y];
}
export function isoOverview() {
  return levelIds.map(level => ({
    level, name: levelNames[level], y: levelY[level],
    rooms: levelRooms(level).map(r => ({ id: r.id, name: r.name, corners: ([[r.rect[0], r.rect[1]], [r.rect[2], r.rect[1]], [r.rect[2], r.rect[3]], [r.rect[0], r.rect[3]]] as const).map(([x, z]) => iso(x, levelY[level], z)) })),
  }));
}
export { rooms };
