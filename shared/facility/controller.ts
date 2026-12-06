import { buildLevel, walkable } from './geometry.js';
import type { Box } from './geometry.js';
import { linkById } from './layout.js';
import { canEnter, linkOpen } from './nav.js';
import { levelY, nodeId } from './types.js';
import type { LevelId, Permission } from './types.js';
import { roomAt } from './geometry.js';
import { room, rooms as allRoomList } from './layout.js';

export const ROBOT = { radius: 0.28, height: 0.6, eye: 0.5, walk: 2.4, run: 4.6, jump: 5.2, gravity: 14 };
export interface Obstacle { x: number; z: number; hx: number; hz: number; yaw: number; y0: number; y1: number }
export interface Body { x: number; y: number; z: number; vy: number; yaw: number; level: LevelId; grounded: boolean; speed: number }
export interface Input { dx: number; dz: number; run?: boolean; jump?: boolean }
export interface CollisionKit { [kit: string]: { collision: { size: [number, number, number]; center: [number, number, number] } | null } }

const cache = new Map<LevelId, Box[]>();
const solids = (l: LevelId) => { let b = cache.get(l); if (!b) { b = buildLevel(l).filter(x => x.kind === 'wall' || x.kind === 'corridor_wall' || x.kind === 'rail'); cache.set(l, b); } return b; };
/** Prop obstacles on a level from room props and the kit manifest's collision boxes (yawed AABBs). */
export function propObstacles(level: LevelId, kits: CollisionKit): Obstacle[] {
  const out: Obstacle[] = [];
  for (const r of roomsOn(level)) for (const p of r.props) {
    const c = kits[p.kit]?.collision; if (!c || (c as { ramp?: boolean }).ramp) continue;
    const yaw = ((p.yaw ?? 0) * Math.PI) / 180; const [sx, sy, sz] = c.size; const [cx, , cz] = c.center;
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    out.push({ x: p.x + cx * cs + cz * sn, z: p.z - cx * sn + cz * cs, hx: sx / 2, hz: sz / 2, yaw, y0: levelY[level] + (p.y ?? 0), y1: levelY[level] + (p.y ?? 0) + sy });
  }
  return out;
}
const roomsOn = (l: LevelId) => allRoomList.filter(r => r.levels.includes(l));

const hitBox = (b: Box, x: number, z: number, y: number, r: number) =>
  y + ROBOT.height > b.y - b.h / 2 && y < b.y + b.h / 2 && Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r;
const hitObs = (o: Obstacle, x: number, z: number, y: number, r: number) => {
  if (y + ROBOT.height <= o.y0 || y >= o.y1) return false;
  const dx = x - o.x, dz = z - o.z, c = Math.cos(o.yaw), s = Math.sin(o.yaw); const lx = dx * c - dz * s, lz = dx * s + dz * c;
  return Math.abs(lx) < o.hx + r && Math.abs(lz) < o.hz + r;
};
const blocked = (level: LevelId, x: number, z: number, y: number, obs: readonly Obstacle[]) =>
  !walkable(level, x, z) || solids(level).some(b => hitBox(b, x, z, y, ROBOT.radius)) || obs.some(o => hitObs(o, x, z, y, ROBOT.radius));

export const spawn = (roomId: string, level: LevelId): Body => { const r = room(roomId).rect; return { x: (r[0] + r[2]) / 2, y: levelY[level], z: (r[1] + r[3]) / 2, vy: 0, yaw: 0, level, grounded: true, speed: 0 }; };
/** Kinematic step: axis-separated sliding against walls, props and floor edges, gravity, jump. Pure and deterministic. */
export function stepBody(b: Body, inp: Input, dt: number, obs: readonly Obstacle[] = []): Body {
  const len = Math.hypot(inp.dx, inp.dz); const sp = len > 0.01 ? (inp.run ? ROBOT.run : ROBOT.walk) * Math.min(1, len) : 0;
  const mx = len > 0.01 ? (inp.dx / len) * sp * dt : 0, mz = len > 0.01 ? (inp.dz / len) * sp * dt : 0;
  let { x, z } = b; const floor = levelY[b.level];
  if (!blocked(b.level, x + mx, z, b.y, obs)) x += mx; if (!blocked(b.level, x, z + mz, b.y, obs)) z += mz;
  let vy = b.vy, y = b.y, grounded = b.grounded;
  if (grounded && inp.jump) { vy = ROBOT.jump; grounded = false; }
  if (!grounded) { vy -= ROBOT.gravity * dt; y += vy * dt; if (y <= floor) { y = floor; vy = 0; grounded = true; } }
  return { x, y, z, vy, yaw: len > 0.01 ? Math.atan2(mx, mz) : b.yaw, level: b.level, grounded, speed: sp };
}

/** Vertical links (stairs, ladders, lifts) are used at their footprint; the controller moves the body to the chosen stop. */
export function nearbyLinks(b: Body, grants: ReadonlySet<Permission>, reach = 1.8) {
  const out: { id: string; kind: string; stops: { room: string; level: LevelId }[]; usable: boolean }[] = [];
  for (const l of linkById.values()) {
    if (!['stairs', 'ladder', 'elevator'].includes(l.kind) || !l.stops.some(s => s.level === b.level)) continue;
    const [px, pz] = l.path[0]!; if (Math.hypot(px - b.x, pz - b.z) > reach) continue;
    out.push({ id: l.id, kind: l.kind, stops: [...l.stops], usable: linkOpen(l, grants) && l.stops.every(s => canEnter(nodeId(s.room, s.level), grants) || s.level === b.level) });
  }
  return out;
}
export function useLink(b: Body, linkId: string, toLevel: LevelId, grants: ReadonlySet<Permission>): Body | undefined {
  const l = linkById.get(linkId); const stop = l?.stops.find(s => s.level === toLevel); if (!l || !stop) return;
  if (!nearbyLinks(b, grants).some(n => n.id === linkId && n.usable) || !canEnter(nodeId(stop.room, stop.level), grants)) return;
  const [px, pz] = l.path[0]!; const near = (zOff: number) => ({ ...b, x: px, z: pz + zOff, y: levelY[toLevel], level: toLevel, vy: 0, grounded: true });
  for (const off of [2.2, -2.2, 0]) { const n = near(off); if (walkable(n.level, n.x, n.z)) return n; } return undefined;
}

// ---- animation state machine
export type Anim = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land' | 'interact';
export interface AnimState { anim: Anim; t: number }
export function stepAnim(a: AnimState, b: Body, dt: number, interact = false): AnimState {
  const t = a.t + dt; let next: Anim;
  if (interact && a.anim !== 'interact') return { anim: 'interact', t: 0 };
  if (a.anim === 'interact' && t < 0.6) return { anim: 'interact', t };
  if (!b.grounded) next = b.vy > 0 ? 'jump' : 'fall';
  else if (a.anim === 'fall' || a.anim === 'jump') next = 'land';
  else if (a.anim === 'land' && t < 0.15) next = 'land';
  else next = b.speed > ROBOT.walk + 0.5 ? 'run' : b.speed > 0.1 ? 'walk' : 'idle';
  return next === a.anim ? { anim: next, t } : { anim: next, t: 0 };
}

// ---- cameras
export type CamMode = 'third' | 'first' | 'top' | 'iso' | 'free';
export interface Pose { pos: [number, number, number]; target: [number, number, number]; fov: number }
/** Distance along a ray (from -> dir, unit) to the first solid box, or Infinity. Slab test. */
export function rayDistance(level: LevelId, from: [number, number, number], dir: [number, number, number], max: number): number {
  let best = Infinity;
  for (const b of solids(level)) {
    let t0 = 0, t1 = max; const lo = [b.x - b.w / 2, b.y - b.h / 2, b.z - b.d / 2], hi = [b.x + b.w / 2, b.y + b.h / 2, b.z + b.d / 2];
    for (let k = 0; k < 3; k++) { if (Math.abs(dir[k]!) < 1e-9) { if (from[k]! < lo[k]! || from[k]! > hi[k]!) { t0 = Infinity; break; } continue; } let a = (lo[k]! - from[k]!) / dir[k]!, c = (hi[k]! - from[k]!) / dir[k]!; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) { t0 = Infinity; break; } }
    if (t0 < best && t0 !== Infinity) best = t0;
  }
  return best;
}
export function cameraPose(mode: CamMode, b: Body, o: { yaw: number; pitch: number; dist?: number; free?: [number, number, number] }): Pose {
  const eye: [number, number, number] = [b.x, b.y + ROBOT.eye, b.z];
  if (mode === 'first') { const cp = Math.cos(o.pitch); return { pos: eye, target: [eye[0] + Math.sin(o.yaw) * cp, eye[1] + Math.sin(o.pitch), eye[2] + Math.cos(o.yaw) * cp], fov: 75 }; }
  if (mode === 'top') return { pos: [b.x, b.y + 28, b.z + 0.01], target: [b.x, b.y, b.z], fov: 45 };
  if (mode === 'iso') return { pos: [b.x + 18, b.y + 20, b.z + 18], target: [b.x, b.y, b.z], fov: 30 };
  if (mode === 'free') { const f = o.free ?? [b.x, b.y + 2, b.z]; const cp = Math.cos(o.pitch); return { pos: f, target: [f[0] + Math.sin(o.yaw) * cp, f[1] + Math.sin(o.pitch), f[2] + Math.cos(o.yaw) * cp], fov: 60 }; }
  const want = o.dist ?? 3.2, cp = Math.cos(o.pitch); const dir: [number, number, number] = [-Math.sin(o.yaw) * cp, -Math.sin(o.pitch), -Math.cos(o.yaw) * cp];
  const hit = rayDistance(b.level, eye, dir, want + 0.3); const d = Math.max(0.6, Math.min(want, hit - 0.3));
  return { pos: [eye[0] + dir[0] * d, eye[1] + dir[1] * d, eye[2] + dir[2] * d], target: eye, fov: 60 };
}
export { roomAt };
