import { missionById } from './missions.js';
import type { CampaignState } from './missions.js';
import { permissionList } from './layout.js';
import { allNodes } from './nav.js';
import { levelIds } from './types.js';
import type { Fog } from './map.js';
import { newFog } from './map.js';
import type { LevelId, NodeId } from './types.js';

export const SAVE_VERSION = 1;
export interface SaveFile { v: number; campaign: CampaignState; fog: Record<LevelId, number[]>; seed: number; sum: string }
const fnv = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };

export function encodeSave(campaign: CampaignState, fog: Fog, seed: number): string {
  const body = { v: SAVE_VERSION, campaign, fog: Object.fromEntries(levelIds.map(l => [l, [...fog[l]].sort((a, b) => a - b)])), seed };
  const text = JSON.stringify(body); return JSON.stringify({ ...body, sum: fnv(text) });
}
export type Decoded = { ok: true; campaign: CampaignState; fog: Fog; seed: number } | { ok: false; error: string };
const isNode = (n: unknown): n is NodeId => typeof n === 'string' && (allNodes as readonly string[]).includes(n);
/** Strict loader: unknown ids, bad counts or a checksum mismatch are rejected, never partially applied. */
export function decodeSave(text: string): Decoded {
  let o: SaveFile; try { o = JSON.parse(text) as SaveFile; } catch { return { ok: false, error: 'not JSON' }; }
  if (!o || typeof o !== 'object' || o.v !== SAVE_VERSION) return { ok: false, error: 'unsupported version' };
  const { sum, ...body } = o as SaveFile & Record<string, unknown>;
  if (fnv(JSON.stringify(body)) !== sum) return { ok: false, error: 'checksum mismatch' };
  const c = o.campaign; if (!c || !Array.isArray(c.done) || !Array.isArray(c.granted)) return { ok: false, error: 'bad campaign' };
  if (!c.done.every(id => missionById.has(id))) return { ok: false, error: 'unknown mission' };
  if (c.active !== null && !missionById.has(c.active)) return { ok: false, error: 'unknown active mission' };
  if (![...c.granted, ...(c.suppressed ?? [])].every(p => (permissionList as readonly string[]).includes(p))) return { ok: false, error: 'unknown permission' };
  if (!isNode(c.position)) return { ok: false, error: 'unknown position' };
  for (const [k, v] of Object.entries(c.items)) if (!/^[a-z]$/.test(k) || !Number.isInteger(v) || v < 0 || v > 9999) return { ok: false, error: 'bad item count' };
  for (const v of Object.values(c.progress)) if (!Number.isInteger(v) || v < 0 || v > 99) return { ok: false, error: 'bad progress' };
  const fog = newFog(); for (const l of levelIds) { const cells = o.fog?.[l]; if (!Array.isArray(cells) || !cells.every(x => Number.isInteger(x) && x >= 0 && x < 2500)) return { ok: false, error: 'bad fog' }; for (const x of cells) fog[l].add(x); }
  return { ok: true, campaign: c, fog, seed: o.seed >>> 0 };
}
