import { links, linkById, room, rooms } from './layout.js';
import { nodeId } from './types.js';
import type { LevelId, Link, NodeId, Permission } from './types.js';

export type Grants = ReadonlySet<Permission>;
const flat: ReadonlySet<Link['kind']> = new Set(['door', 'corridor', 'bridge', 'tunnel', 'secret']);

export const allNodes: readonly NodeId[] = rooms.flatMap(r => r.levels.map(l => nodeId(r.id, l)));
const split = (n: NodeId) => { const [r, l] = n.split('@'); return { room: r!, level: l as LevelId }; };

export function canEnter(node: NodeId, grants: Grants): boolean {
  const r = room(split(node).room);
  return !r.sealed && (!r.access || grants.has(r.access));
}
export function linkOpen(link: Link, grants: Grants): boolean {
  return !link.sealed && (!link.lock || grants.has(link.lock));
}
/** Pairs of nodes a link joins (elevators join every stop to every other). */
export function linkEdges(link: Link): [NodeId, NodeId][] {
  const ns = link.stops.map(s => nodeId(s.room, s.level));
  if (flat.has(link.kind)) return [[ns[0]!, ns[1]!]];
  const out: [NodeId, NodeId][] = [];
  for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) out.push([ns[i]!, ns[j]!]);
  return out;
}
const adjacency = new Map<NodeId, { to: NodeId; link: Link }[]>();
for (const l of links) for (const [a, b] of linkEdges(l)) {
  (adjacency.get(a) ?? adjacency.set(a, []).get(a)!).push({ to: b, link: l });
  (adjacency.get(b) ?? adjacency.set(b, []).get(b)!).push({ to: a, link: l });
}

export function reachable(from: NodeId, grants: Grants): Set<NodeId> {
  const seen = new Set<NodeId>([from]); const queue = [from];
  while (queue.length) {
    const n = queue.shift()!;
    for (const e of adjacency.get(n) ?? []) {
      if (seen.has(e.to) || !linkOpen(e.link, grants) || !canEnter(e.to, grants)) continue;
      seen.add(e.to); queue.push(e.to);
    }
  }
  return seen;
}
/** Shortest route as the list of link ids to use, or undefined when blocked. */
export function route(from: NodeId, to: NodeId, grants: Grants): string[] | undefined {
  if (from === to) return [];
  const prev = new Map<NodeId, { from: NodeId; link: string }>(); const seen = new Set<NodeId>([from]); const queue = [from];
  while (queue.length) {
    const n = queue.shift()!;
    for (const e of adjacency.get(n) ?? []) {
      if (seen.has(e.to) || !linkOpen(e.link, grants) || !canEnter(e.to, grants)) continue;
      seen.add(e.to); prev.set(e.to, { from: n, link: e.link.id });
      if (e.to === to) {
        const out: string[] = []; let c: NodeId = to;
        while (c !== from) { const p = prev.get(c)!; out.unshift(p.link); c = p.from; }
        return out;
      }
      queue.push(e.to);
    }
  }
}
export const linksAt = (node: NodeId) => (adjacency.get(node) ?? []).map(e => e.link.id);
export { linkById };
