import { levelRooms, links, room } from './layout.js';
import { levelIds, levelY } from './types.js';
import type { LevelId, Link, Rect, Room } from './types.js';

export type PartKind = 'floor' | 'ceiling' | 'wall' | 'door_frame' | 'rail' | 'corridor_floor' | 'corridor_wall';
export interface Box { kind: PartKind; room?: string; link?: string; x: number; y: number; z: number; w: number; h: number; d: number }
export const WALL = 0.5, SLAB = 0.5, DOOR_W = 4.4, DOOR_H = 3.6, CORRIDOR_W = 4, STORY_H = 5.5;
/** Inner rectangle of the atrium gallery ring is open to the level below. */
export const ATRIUM_VOID: Rect = [-14, -14, 14, 14];

const mid = (a: number, b: number) => (a + b) / 2;
const box = (kind: PartKind, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, extra: Partial<Box> = {}): Box =>
  ({ kind, x: mid(x0, x1), y: mid(y0, y1), z: mid(z0, z1), w: x1 - x0, h: y1 - y0, d: z1 - z0, ...extra });

export function corridorRects(link: Link): Rect[] {
  const out: Rect[] = []; const h = CORRIDOR_W / 2;
  for (let i = 0; i + 1 < link.path.length; i++) {
    const [ax, az] = link.path[i]!, [bx, bz] = link.path[i + 1]!;
    if (ax !== bx && az !== bz) throw new Error(`corridor ${link.id} segment is not axis aligned`);
    out.push([Math.min(ax, bx) - (ax === bx ? h : 0), Math.min(az, bz) - (az === bz ? h : 0),
      Math.max(ax, bx) + (ax === bx ? h : 0), Math.max(az, bz) + (az === bz ? h : 0)]);
  }
  return out;
}
const flatLinks = (level: LevelId) => links.filter(l => ['door', 'corridor', 'bridge', 'tunnel', 'secret'].includes(l.kind) && l.stops[0]!.level === level);

/** Door positions on a room edge for this level, as centre coordinates along the edge. */
function openings(r: Room, level: LevelId) {
  const [x0, z0, x1, z1] = r.rect; const out = { n: [] as number[], s: [] as number[], w: [] as number[], e: [] as number[] };
  for (const l of flatLinks(level)) {
    if (!l.stops.some(s => s.room === r.id)) continue;
    // the end of the path that lies on this room's rectangle edge
    for (const [px, pz] of [l.path[0]!, l.path[l.path.length - 1]!]) {
      if (pz === z0 && px > x0 && px < x1) out.n.push(px);
      if (pz === z1 && px > x0 && px < x1) out.s.push(px);
      if (px === x0 && pz > z0 && pz < z1) out.w.push(pz);
      if (px === x1 && pz > z0 && pz < z1) out.e.push(pz);
    }
  }
  return out;
}
/** Split [a,b] into solid spans around door gaps. */
function spans(a: number, b: number, gaps: number[]): [number, number][] {
  const out: [number, number][] = []; let cur = a;
  for (const g of [...gaps].sort((p, q) => p - q)) {
    const lo = g - DOOR_W / 2, hi = g + DOOR_W / 2;
    if (lo > cur) out.push([cur, lo]); cur = Math.max(cur, hi);
  }
  if (cur < b) out.push([cur, b]); return out;
}

export function buildLevel(level: LevelId): Box[] {
  const y = levelY[level]; const out: Box[] = [];
  for (const r of levelRooms(level)) {
    const [x0, z0, x1, z1] = r.rect; const top = y + (r.void ? STORY_H : Math.min(r.height, STORY_H));
    // floors (atrium upper levels are rings around the open void)
    if (r.void && level !== 'L1') {
      const [vx0, vz0, vx1, vz1] = ATRIUM_VOID;
      out.push(box('floor', x0, y - SLAB, z0, x1, y, vz0, { room: r.id }), box('floor', x0, y - SLAB, vz1, x1, y, z1, { room: r.id }),
        box('floor', x0, y - SLAB, vz0, vx0, y, vz1, { room: r.id }), box('floor', vx1, y - SLAB, vz0, x1, y, vz1, { room: r.id }));
      const rail = (a: number, b: number, c: number, d: number) => box('rail', a, y, b, c, y + 1.1, d, { room: r.id });
      out.push(rail(vx0, vz0, vx1, vz0 + 0.1), rail(vx0, vz1 - 0.1, vx1, vz1), rail(vx0, vz0, vx0 + 0.1, vz1), rail(vx1 - 0.1, vz0, vx1, vz1));
    } else out.push(box('floor', x0, y - SLAB, z0, x1, y, z1, { room: r.id }));
    if (!(r.void && level !== 'L3')) out.push(box('ceiling', x0, top, z0, x1, top + SLAB, z1, { room: r.id }));
    const o = openings(r, level); const h = top - y;
    for (const [a, b] of spans(x0, x1, o.n)) out.push(box('wall', a, y, z0 - WALL, b, y + h, z0, { room: r.id }));
    for (const [a, b] of spans(x0, x1, o.s)) out.push(box('wall', a, y, z1, b, y + h, z1 + WALL, { room: r.id }));
    for (const [a, b] of spans(z0, z1, o.w)) out.push(box('wall', x0 - WALL, y, a, x0, y + h, b, { room: r.id }));
    for (const [a, b] of spans(z0, z1, o.e)) out.push(box('wall', x1, y, a, x1 + WALL, y + h, b, { room: r.id }));
    for (const g of o.n) out.push(box('door_frame', g - DOOR_W / 2, y + DOOR_H, z0 - WALL, g + DOOR_W / 2, y + h, z0, { room: r.id }));
    for (const g of o.s) out.push(box('door_frame', g - DOOR_W / 2, y + DOOR_H, z1, g + DOOR_W / 2, y + h, z1 + WALL, { room: r.id }));
    for (const g of o.w) out.push(box('door_frame', x0 - WALL, y + DOOR_H, g - DOOR_W / 2, x0, y + h, g + DOOR_W / 2, { room: r.id }));
    for (const g of o.e) out.push(box('door_frame', x1, y + DOOR_H, g - DOOR_W / 2, x1 + WALL, y + h, g + DOOR_W / 2, { room: r.id }));
  }
  for (const l of flatLinks(level)) for (const [x0, z0, x1, z1] of corridorRects(l)) {
    out.push(box('corridor_floor', x0, y - SLAB, z0, x1, y, z1, { link: l.id }));
    const long = x1 - x0 >= z1 - z0;
    if (long) out.push(box('corridor_wall', x0, y, z0 - 0.2, x1, y + 3.8, z0, { link: l.id }), box('corridor_wall', x0, y, z1, x1, y + 3.8, z1 + 0.2, { link: l.id }));
    else out.push(box('corridor_wall', x0 - 0.2, y, z0, x0, y + 3.8, z1, { link: l.id }), box('corridor_wall', x1, y, z0, x1 + 0.2, y + 3.8, z1, { link: l.id }));
  }
  return out;
}
export const buildAll = (): Record<LevelId, Box[]> =>
  Object.fromEntries(levelIds.map(l => [l, buildLevel(l)])) as Record<LevelId, Box[]>;

const inRect = (x: number, z: number, [x0, z0, x1, z1]: Rect) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
/** True when a point on this level stands on a floor (room, gallery ring or corridor). */
export function walkable(level: LevelId, x: number, z: number): boolean {
  for (const r of levelRooms(level)) {
    if (!inRect(x, z, r.rect)) continue;
    if (r.void && level !== 'L1' && inRect(x, z, ATRIUM_VOID)) continue;
    return true;
  }
  return flatLinks(level).some(l => corridorRects(l).some(c => inRect(x, z, c)));
}
export const roomAt = (level: LevelId, x: number, z: number) =>
  levelRooms(level).find(r => inRect(x, z, r.rect) && !(r.void && level !== 'L1' && inRect(x, z, ATRIUM_VOID)));
export { room };
