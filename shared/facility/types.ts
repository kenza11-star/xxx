export const levelIds = ['L3', 'L2', 'L1', 'B1', 'B2'] as const;
export type LevelId = typeof levelIds[number];
/** Floor elevation in metres. One storey is 6 m. */
export const levelY: Record<LevelId, number> = { L3: 12, L2: 6, L1: 0, B1: -6, B2: -12 };
export const levelNames: Record<LevelId, string> = {
  L3: 'Control & Observation', L2: 'Research & Development', L1: 'Main Atrium', B1: 'Engineering', B2: 'Restricted Infrastructure',
};
export const STOREY = 6;
export const MAP_HALF = 100;

/** [x0, z0, x1, z1] in metres, centred on the facility origin. */
export type Rect = readonly [number, number, number, number];
export type Permission =
  | 'power' | 'archive' | 'badge' | 'research' | 'maintenance' | 'security' | 'hidden' | 'restricted' | 'cargo';

export type RoomKind =
  | 'hub' | 'awakening' | 'control' | 'lab' | 'craft' | 'assembly' | 'repair' | 'studio' | 'electronics' | 'processing'
  | 'server' | 'archive' | 'security' | 'reactor' | 'storage' | 'hangar' | 'garage' | 'botanical' | 'experiment'
  | 'deck' | 'maintenance' | 'restricted' | 'hidden' | 'sealed';

export interface PropSpec { kit: string; x: number; z: number; yaw?: number; /** extra y offset in metres */ y?: number }
export interface Room {
  id: string;
  index: number;
  name: string;
  kind: RoomKind;
  levels: readonly LevelId[];
  rect: Rect;
  /** clear height per level in metres */
  height: number;
  purpose: string;
  /** permission needed to enter */
  access?: Permission;
  /** door permanently closed during the Workshop chapter */
  sealed?: boolean;
  props: readonly PropSpec[];
  /** upper levels of a room open to the level below (atrium void) */
  void?: boolean;
}

export type LinkKind = 'door' | 'corridor' | 'bridge' | 'tunnel' | 'stairs' | 'elevator' | 'ladder' | 'secret';
export interface Stop { room: string; level: LevelId }
export interface Link {
  id: string;
  kind: LinkKind;
  /** horizontal path in metres for corridors; a single point for vertical links */
  path: readonly (readonly [number, number])[];
  stops: readonly Stop[];
  /** permission required to use the link (shortcuts, lifts, secret doors) */
  lock?: Permission;
  /** lock applies only to stops on this level (elevator deep stops) */
  lockAt?: LevelId;
  sealed?: boolean;
  /** unlockable shortcut: becomes usable once its lock permission is granted */
  shortcut?: boolean;
  hidden?: boolean;
  label: string;
}
export type NodeId = `${string}@${LevelId}`;
export const nodeId = (room: string, level: LevelId): NodeId => `${room}@${level}`;
