import { effective, initialState, step } from './missions.js';
import type { CampaignEvent, CampaignState } from './missions.js';
import { linkOpen } from './nav.js';
import { links } from './layout.js';
import { evaluate, reactorBoard, toggle } from './power.js';
import { nodeId } from './types.js';
import type { NodeId } from './types.js';

export const MAX_PLAYERS = 4;
export interface Player { id: string; name: string; node: NodeId; connected: boolean; token: string; lastSeq: number }
export interface Broadcast { seq: number; player: string; event: CampaignEvent | { type: 'breaker'; index: number }; events: string[] }
/** Host-authoritative co-op session. Clients only send intents; the server validates each against shared state and broadcasts accepted ones in order. */
export class Session {
  campaign: CampaignState = initialState(); players = new Map<string, Player>(); seq = 0; log: Broadcast[] = [];
  breakers: boolean[] = [...reactorBoard.start]; doors = new Set<string>();
  private n = 0;
  constructor(private secret = 'seed') {}
  private token(id: string) { let h = 0; for (const c of this.secret + id + this.n) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); }
  join(name: string, token?: string): { ok: true; player: Player } | { ok: false; error: string } {
    for (const p of this.players.values()) if (token && p.token === token) { p.connected = true; return { ok: true, player: p }; } // reconnection restores the slot
    if (token) return { ok: false, error: 'unknown token' };
    if (this.players.size >= MAX_PLAYERS) return { ok: false, error: 'session full' };
    const id = 'p' + ++this.n; const p: Player = { id, name: name.slice(0, 16) || id, node: this.campaign.position, connected: true, token: this.token(id), lastSeq: 0 };
    this.players.set(id, p); return { ok: true, player: p };
  }
  leave(id: string) { const p = this.players.get(id); if (p) p.connected = false; }
  /** Doors currently open for everyone: derived from shared permissions, so every client agrees. */
  openLinks() { return links.filter(l => linkOpen(l, effective(this.campaign))).map(l => l.id); }
  submit(id: string, ev: CampaignEvent | { type: 'breaker'; index: number }): { ok: boolean; reason?: string; seq?: number } {
    const p = this.players.get(id); if (!p || !p.connected) return { ok: false, reason: 'not connected' };
    if (ev.type === 'breaker') {
      if (!Number.isInteger(ev.index) || ev.index < 0 || ev.index >= this.breakers.length) return { ok: false, reason: 'bad breaker' };
      if (p.node.split('@')[0] !== 'reactor') return { ok: false, reason: 'wrong room' };
      this.breakers = toggle(this.breakers, ev.index); return this.record(p, ev, ['breaker:' + ev.index]);
    }
    // the reducer works on one position; run it from this player's node, then keep teammates' positions independent
    const shared = { ...this.campaign, position: p.node }; const r = step(shared, ev); if (!r.ok) return { ok: false, reason: r.reason };
    if (ev.type === 'do' && ev.target === 'power_board' && !evaluate(reactorBoard, this.breakers).solved) return { ok: false, reason: 'board not solved' };
    p.node = r.state.position; this.campaign = { ...r.state, position: this.campaign.position }; return this.record(p, ev, r.events);
  }
  private record(p: Player, event: Broadcast['event'], events: string[]) { const b = { seq: ++this.seq, player: p.id, event, events }; this.log.push(b); p.lastSeq = b.seq; return { ok: true, seq: b.seq }; }
  /** Everything a reconnecting client needs: authoritative state plus the events it missed. */
  resync(id: string) { const p = this.players.get(id)!; return { campaign: this.campaign, breakers: this.breakers, players: [...this.players.values()].map(({ id, name, node, connected }) => ({ id, name, node, connected })), missed: this.log.filter(b => b.seq > p.lastSeq) }; }
}
export const startNode = nodeId('awakening', 'L1');
