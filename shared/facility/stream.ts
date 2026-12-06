import { levelRooms, rooms, room, linkById } from './layout.js';
import { canEnter, linkEdges, linkOpen, linksAt } from './nav.js';
import { levelY, nodeId } from './types.js';
import type { LevelId, NodeId, Permission } from './types.js';
import { links } from './layout.js';

export type TierId = 'low' | 'medium' | 'high' | 'ultra';
export interface Tier { id: TierId; renderScale: number; shadowMap: number; portalDepth: number; maxTriangles: number; textureSize: number; lodDistance: number; bloom: boolean; contactShadows: boolean; reflections: boolean; instancing: true }
/** Real, selectable quality tiers. Numbers are budgets the streamer enforces, not measured performance. */
export const tiers: Record<TierId, Tier> = {
  low: { id: 'low', renderScale: 0.6, shadowMap: 0, portalDepth: 1, maxTriangles: 120_000, textureSize: 512, lodDistance: 10, bloom: false, contactShadows: false, reflections: false, instancing: true },
  medium: { id: 'medium', renderScale: 0.75, shadowMap: 1024, portalDepth: 1, maxTriangles: 250_000, textureSize: 1024, lodDistance: 16, bloom: false, contactShadows: true, reflections: false, instancing: true },
  high: { id: 'high', renderScale: 1, shadowMap: 2048, portalDepth: 2, maxTriangles: 500_000, textureSize: 1024, lodDistance: 24, bloom: true, contactShadows: true, reflections: false, instancing: true },
  ultra: { id: 'ultra', renderScale: 1, shadowMap: 4096, portalDepth: 3, maxTriangles: 900_000, textureSize: 2048, lodDistance: 40, bloom: true, contactShadows: true, reflections: true, instancing: true },
};
/** Adaptive resolution: step the render scale toward the frame-time target, clamped to the tier's floor and 1. */
export function adaptScale(scale: number, frameMs: number, targetMs = 33.3, floor = 0.5): number {
  const next = frameMs > targetMs * 1.15 ? scale - 0.05 : frameMs < targetMs * 0.8 ? scale + 0.025 : scale;
  return Math.min(1, Math.max(floor, +next.toFixed(3)));
}

/** Portal culling: nodes reachable within `depth` open-link hops. The atrium void always shows its three levels. */
export function visibleNodes(from: NodeId, grants: ReadonlySet<Permission>, depth: number): Set<NodeId> {
  const seen = new Map<NodeId, number>([[from, 0]]); const queue: NodeId[] = [from];
  while (queue.length) {
    const n = queue.shift()!; const d = seen.get(n)!; if (d >= depth) continue;
    for (const id of linksAt(n)) {
      const l = linkById.get(id)!; if (!linkOpen(l, grants)) continue;
      for (const [a, b] of linkEdges(l)) {
        const other = a === n ? b : b === n ? a : undefined;
        if (!other || seen.has(other) || !canEnter(other, grants)) continue;
        // vertical links are cheap to see through only for stairs/ladders; lifts are not portals
        seen.set(other, d + (l.kind === 'elevator' ? depth : 1)); queue.push(other);
      }
    }
  }
  const out = new Set(seen.keys());
  for (const n of [...out]) { const r = room(n.split('@')[0]!); if (r.void) for (const l of r.levels) out.add(nodeId(r.id, l)); }
  return out;
}
export const streamPlan = (loaded: ReadonlySet<NodeId>, wanted: ReadonlySet<NodeId>) =>
  ({ load: [...wanted].filter(n => !loaded.has(n)), unload: [...loaded].filter(n => !wanted.has(n)) });

export interface Batch { kit: string; transforms: number[] }
/** GPU-instancing batches: every prop of a kit across the streamed rooms becomes one instanced draw (x, y, z, yaw per instance). */
export function instanceBatches(nodes: ReadonlySet<NodeId>): Batch[] {
  const by = new Map<string, number[]>();
  for (const n of nodes) {
    const [id, lvl] = n.split('@') as [string, LevelId]; const r = room(id);
    for (const p of r.props) { const t = by.get(p.kit) ?? by.set(p.kit, []).get(p.kit)!; t.push(p.x, levelY[lvl] + (p.y ?? 0), p.z, ((p.yaw ?? 0) * Math.PI) / 180); }
  }
  return [...by].map(([kit, transforms]) => ({ kit, transforms })).sort((a, b) => a.kit.localeCompare(b.kit));
}
export interface KitStats { [kit: string]: { lods: { triangles: number }[] } }
/** Triangle cost of a streamed set, using LOD1 beyond the tier's distance (approximated as the share of instances far from the player). */
export function triangleCost(batches: Batch[], stats: KitStats, farShare = 0.5): { total: number; missing: string[] } {
  let total = 0; const missing: string[] = [];
  for (const b of batches) {
    const s = stats[b.kit]; if (!s) { missing.push(b.kit); continue; }
    const n = b.transforms.length / 4; total += n * (s.lods[0]!.triangles * (1 - farShare) + (s.lods[1] ?? s.lods[0]!).triangles * farShare);
  }
  return { total: Math.round(total), missing };
}
export const allNodeCount = rooms.reduce((n, r) => n + r.levels.length, 0);
export { levelRooms, links };
