import { levelIds, nodeId } from './types.js';
import type { LevelId, Link, PropSpec, Rect, Room, RoomKind, Permission } from './types.js';

type Def = {
  id: string; name: string; kind: RoomKind; levels: LevelId[]; rect: Rect; purpose: string; access?: Permission;
  sealed?: boolean; height?: number; void?: boolean; props: PropSpec[];
};
const p = (kit: string, x: number, z: number, yaw = 0, y = 0): PropSpec => ({ kit, x, z, yaw, y });
/** A row of identical props centred on (cx,cz) along an axis. */
const row = (kit: string, cx: number, cz: number, n: number, step: number, axis: 'x' | 'z', yaw = 0): PropSpec[] =>
  Array.from({ length: n }, (_, i) => {
    const o = (i - (n - 1) / 2) * step;
    return p(kit, axis === 'x' ? cx + o : cx, axis === 'z' ? cz + o : cz, yaw);
  });

const defs: Def[] = [
  // ---- L1 · main atrium & hub
  { id: 'atrium', name: 'Central Atrium', kind: 'hub', levels: ['L1', 'L2', 'L3'], rect: [-24, -24, 24, 24], height: 18, void: true,
    purpose: 'Hub: hologram globe, stairs to every level, lift to engineering and a gallery ring around the void.',
    props: [p('hologram_globe', 0, 0), ...row('terminal_desk', 0, 9, 3, 5, 'x'), p('robot_arm', -11, -11, 45), p('robot_arm', 11, -11, -45),
      p('stairs_grand', -17, 8, 90), p('stairs_grand', 17, 8, -90), p('lift_cab', 18, -18), p('planter_tall', -20, -20), p('planter_tall', 20, 20)] },
  { id: 'awakening', name: 'Robot Awakening Chamber', kind: 'awakening', levels: ['L1'], rect: [-18, -68, 18, -34],
    purpose: 'Start of the campaign: the dormant unit wakes on a charging dais.',
    props: [p('awaken_pod', 0, -52), ...row('server_rack', -14, -52, 3, 2.4, 'z', 90), p('terminal_desk', 10, -42), p('pipe_run', 0, -66)] },
  { id: 'crafting', name: 'Crafting Workshop', kind: 'craft', levels: ['L1'], rect: [-78, -36, -40, -6],
    purpose: 'Workbench (3×3 crafting), storage containers and recipe terminals.',
    props: [p('workbench', -60, -21), p('workbench', -60, -12), p('storage_locker', -74, -30), p('storage_locker', -74, -26), p('toolchest', -48, -32), p('lamp_arm', -60, -17), p('terminal_desk', -50, -10, 180)] },
  { id: 'assembly', name: 'Assembly Bay', kind: 'assembly', levels: ['L1'], rect: [-78, 6, -40, 36],
    purpose: 'Build equipment with robotic arms; stairs up to the Electronics Workshop.',
    props: [p('robot_arm', -60, 20), p('robot_arm', -52, 28), p('conveyor', -66, 12, 90), p('workbench', -72, 28), p('stairs_straight', -50, 22)] },
  { id: 'repair', name: 'Repair Station', kind: 'repair', levels: ['L1'], rect: [-34, 34, -6, 64],
    purpose: 'Charge, repair and meet the first other unit.',
    props: [p('repair_cradle', -20, 50), p('repair_cradle', -12, 50), p('terminal_desk', -28, 42), p('storage_locker', -31, 60)] },
  { id: 'studio', name: 'Customization Studio', kind: 'studio', levels: ['L1'], rect: [6, 34, 34, 64],
    purpose: 'Colour, material and accessory changes on a turntable.',
    props: [p('turntable', 20, 50), p('terminal_desk', 12, 40), p('mirror_wall', 20, 62)] },
  { id: 'hangar', name: 'Multiplayer Hangar', kind: 'hangar', levels: ['L1'], rect: [40, -40, 84, -6],
    purpose: 'Co-op staging pads, shared lift to storage and the transit gate to the next world.',
    props: [...row('launch_pad', 62, -20, 4, 8, 'x'), p('transit_gate', 80, -23, 90), p('terminal_desk', 46, -10), p('stairs_straight', 60, -20)] },
  { id: 'garage', name: 'Vehicle Garage', kind: 'garage', levels: ['L1'], rect: [40, 6, 84, 40],
    purpose: 'Vehicle bays; stairs up to the Server Room.',
    props: [...row('vehicle_bay', 62, 22, 3, 14, 'x'), p('toolchest', 44, 36), p('stairs_straight', 60, 24)] },
  { id: 'botanical', name: 'Botanical Laboratory', kind: 'botanical', levels: ['L1'], rect: [40, 46, 84, 80],
    purpose: 'Greenhouse planters, water channel and a missing unit among the plants.',
    props: [...row('planter_tall', 62, 56, 4, 8, 'x'), ...row('planter_tall', 62, 72, 4, 8, 'x'), p('water_channel', 62, 64, 90), p('terminal_desk', 44, 50)] },
  // ---- L2 · research & development
  { id: 'archive', name: 'Programming Archive', kind: 'archive', levels: ['L2'], rect: [-22, -72, 22, -30], access: 'power',
    purpose: 'Code Archive: terminals for every language in the registry and beginner lessons.',
    props: [...row('terminal_desk', 0, -62, 5, 6, 'x'), ...row('server_rack', -18, -50, 4, 3, 'z', 90), ...row('server_rack', 18, -50, 4, 3, 'z', -90)] },
  { id: 'robotics', name: 'Robotics Laboratory', kind: 'lab', levels: ['L2'], rect: [-74, -44, -32, -2],
    purpose: 'Robot arms, test rig and a missing unit; west service lift.',
    props: [p('robot_arm', -60, -30), p('robot_arm', -50, -20), ...row('workbench', -66, -10, 2, 10, 'x'), p('lift_cab', -48, -12)] },
  { id: 'research', name: 'Research Laboratory', kind: 'lab', levels: ['L2'], rect: [32, -44, 74, -2], access: 'research',
    purpose: 'Samples, spectrum bench and holo table; east service lift.',
    props: [p('holo_table', 52, -22), ...row('lab_bench', 44, -34, 3, 8, 'x'), p('lift_cab', 50, -20)] },
  { id: 'electronics', name: 'Electronics Workshop', kind: 'electronics', levels: ['L2'], rect: [-74, 8, -32, 50],
    purpose: 'Soldering benches, circuit configuration terminals; stairs down to Assembly Bay.',
    props: [...row('workbench', -60, 30, 3, 8, 'z'), p('circuit_terminal', -70, 20), p('stairs_straight', -50, 22)] },
  { id: 'server', name: 'Server Room', kind: 'server', levels: ['L2'], rect: [32, 8, 74, 50], access: 'research',
    purpose: 'Rack aisles, cooling and a critical infrastructure node; stairs down to the Garage.',
    props: [...row('server_rack', 46, 20, 6, 3, 'x'), ...row('server_rack', 46, 40, 6, 3, 'x', 180), p('stairs_straight', 60, 24)] },
  { id: 'experiment', name: 'Experiment Chamber', kind: 'experiment', levels: ['L2'], rect: [-22, 32, 22, 72], access: 'research',
    purpose: 'Neural experiment rig with abnormal readings; stairs up to the Observation Deck.',
    props: [p('neural_rig', 0, 52), ...row('lab_bench', 0, 38, 3, 8, 'x'), p('stairs_straight', 0, 40)] },
  // ---- L3 · control & observation
  { id: 'mission', name: 'Mission Control', kind: 'control', levels: ['L3'], rect: [-48, -58, -8, -26],
    purpose: 'Mission board, world map table and a critical infrastructure node.',
    props: [p('holo_table', -28, -42), ...row('terminal_desk', -28, -32, 4, 7, 'x'), p('wall_display', -28, -57)] },
  { id: 'security', name: 'Security Control', kind: 'security', levels: ['L3'], rect: [8, -58, 48, -26], access: 'badge',
    purpose: 'Camera wall and door logs that reveal the hidden passage.',
    props: [p('wall_display', 28, -57), ...row('terminal_desk', 28, -32, 4, 7, 'x')] },
  { id: 'deck', name: 'Observation Deck', kind: 'deck', levels: ['L3'], rect: [-34, 26, 34, 62],
    purpose: 'Glass ring overlooking the atrium and the facility overview table.',
    props: [p('overview_table', 0, 44), ...row('planter_tall', 0, 28, 4, 12, 'x'), p('stairs_straight', 0, 40)] },
  // ---- B1 · engineering
  { id: 'processing', name: 'Material Processing', kind: 'processing', levels: ['B1'], rect: [-74, -44, -32, -2],
    purpose: 'Smelter and fibre press: turns scrap into alloy, fibre and circuits.',
    props: [p('smelter', -60, -28), p('press', -50, -14), p('conveyor', -66, -12, 90), p('lift_cab', -48, -12), p('stairs_straight', -40, -20)] },
  { id: 'reactor', name: 'Energy Reactor', kind: 'reactor', levels: ['B1'], rect: [-26, -26, 26, 26],
    purpose: 'Reactor core with the power distribution board.',
    props: [p('reactor_core', 0, 0), p('breaker_panel', -22, -14), p('breaker_panel', 22, 14), p('lift_cab', 18, -18), p('stairs_straight', -20, 20)] },
  { id: 'storage', name: 'Storage Warehouse', kind: 'storage', levels: ['B1'], rect: [34, -50, 86, 4],
    purpose: 'Shared containers, pallets and the cargo shortcut up to the Hangar.',
    props: [...row('storage_shelf', 60, -40, 5, 8, 'x'), ...row('crate_stack', 50, -10, 3, 6, 'x'), p('lift_cab', 50, -20), p('stairs_straight', 60, -20)] },
  { id: 'maintenance', name: 'Underground Maintenance', kind: 'maintenance', levels: ['B1'], rect: [-74, 8, -32, 56], access: 'maintenance',
    purpose: 'Pipes, pumps and a missing unit; ladder shortcut up to the Assembly Bay.',
    props: [...row('pipe_run', -60, 20, 4, 8, 'x'), p('pump', -50, 40), p('ladder', -60, 20)] },
  // ---- B2 · restricted infrastructure
  { id: 'restricted', name: 'Restricted Laboratory', kind: 'restricted', levels: ['B2'], rect: [-66, -30, -22, 14], access: 'restricted',
    purpose: 'Sealed research bay with the unauthorised records and the first indirect contact.',
    props: [p('holo_table', -44, -8), ...row('lab_bench', -44, -24, 3, 8, 'x'), p('lift_cab', -48, -12), p('stairs_straight', -40, -20)] },
  { id: 'hidden', name: 'Hidden Archive', kind: 'hidden', levels: ['B2'], rect: [24, -34, 60, -2], access: 'hidden',
    purpose: 'Concealed records room holding XIT6 history.',
    props: [...row('server_rack', 42, -28, 4, 3, 'x'), p('record_pedestal', 42, -14), p('lift_cab', 50, -20), p('stairs_straight', 40, -25)] },
  { id: 'xit6_access', name: 'Sealed XIT6 Access Chamber', kind: 'sealed', levels: ['B2'], rect: [-16, -74, 16, -44], access: 'restricted', sealed: true,
    purpose: 'Sealed antechamber. Only clues and a viewing window exist in the Workshop; the core belongs to a later map.',
    props: [p('sealed_door', 0, -44), p('record_pedestal', 0, -50)] },
];

export const rooms: readonly Room[] = defs.map((d, i) => ({
  id: d.id, index: i + 1, name: d.name, kind: d.kind, levels: d.levels, rect: d.rect, height: d.height ?? 5, purpose: d.purpose,
  access: d.access, sealed: d.sealed, void: d.void, props: d.props,
}));
export const roomById = new Map(rooms.map(r => [r.id, r]));
export const room = (id: string): Room => {
  const r = roomById.get(id); if (!r) throw new Error('unknown room ' + id); return r;
};

const S = (r: string, l: LevelId) => ({ room: r, level: l });
const door = (id: string, kind: Link['kind'], label: string, level: LevelId, a: string, b: string, path: [number, number][], extra: Partial<Link> = {}): Link =>
  ({ id, kind, label, path, stops: [S(a, level), S(b, level)], ...extra });

export const links: readonly Link[] = [
  // L1
  door('l1_awakening', 'corridor', 'Chamber corridor', 'L1', 'atrium', 'awakening', [[0, -24], [0, -34]]),
  door('l1_crafting', 'corridor', 'West corridor', 'L1', 'atrium', 'crafting', [[-24, -16], [-40, -16]]),
  door('l1_assembly', 'corridor', 'Assembly corridor', 'L1', 'atrium', 'assembly', [[-24, 18], [-40, 18]]),
  door('l1_repair', 'corridor', 'Repair corridor', 'L1', 'atrium', 'repair', [[-20, 24], [-20, 34]]),
  door('l1_studio', 'corridor', 'Studio corridor', 'L1', 'atrium', 'studio', [[20, 24], [20, 34]]),
  door('l1_hangar', 'corridor', 'Hangar corridor', 'L1', 'atrium', 'hangar', [[24, -16], [40, -16]]),
  door('l1_garage', 'corridor', 'Garage corridor', 'L1', 'atrium', 'garage', [[24, 18], [40, 18]]),
  door('l1_botanical', 'corridor', 'Greenhouse link', 'L1', 'garage', 'botanical', [[62, 40], [62, 46]]),
  door('l1_craft_assembly', 'door', 'Workshop link door', 'L1', 'crafting', 'assembly', [[-59, -6], [-59, 6]]),
  // L2 (atrium gallery ring)
  door('l2_archive', 'corridor', 'Archive gate', 'L2', 'atrium', 'archive', [[0, -24], [0, -30]]),
  door('l2_robotics', 'corridor', 'Robotics link', 'L2', 'atrium', 'robotics', [[-24, -16], [-32, -16]]),
  door('l2_research', 'corridor', 'Research link', 'L2', 'atrium', 'research', [[24, -16], [32, -16]]),
  door('l2_electronics', 'corridor', 'Electronics link', 'L2', 'atrium', 'electronics', [[-24, 18], [-32, 18]]),
  door('l2_server', 'corridor', 'Server link', 'L2', 'atrium', 'server', [[24, 18], [32, 18]]),
  door('l2_experiment', 'corridor', 'Experiment link', 'L2', 'atrium', 'experiment', [[0, 24], [0, 32]]),
  // L3 (gallery ring + bridge)
  door('l3_mission', 'corridor', 'Control walkway', 'L3', 'atrium', 'mission', [[-16, -24], [-16, -26]]),
  door('l3_security', 'corridor', 'Security walkway', 'L3', 'atrium', 'security', [[16, -24], [16, -26]]),
  door('l3_deck', 'corridor', 'Deck walkway', 'L3', 'atrium', 'deck', [[0, 24], [0, 26]]),
  door('l3_bridge', 'bridge', 'Control bridge', 'L3', 'mission', 'security', [[-8, -42], [8, -42]]),
  // B1
  door('b1_material_reactor', 'tunnel', 'Smelter tunnel', 'B1', 'processing', 'reactor', [[-32, -14], [-26, -14]]),
  door('b1_reactor_storage', 'tunnel', 'Cargo tunnel', 'B1', 'reactor', 'storage', [[26, -10], [34, -10]]),
  door('b1_reactor_maintenance', 'tunnel', 'Maintenance tunnel', 'B1', 'reactor', 'maintenance', [[-26, 15], [-32, 15]]),
  door('b1_material_maintenance', 'tunnel', 'Pipe tunnel', 'B1', 'processing', 'maintenance', [[-53, -2], [-53, 8]]),
  // B2
  door('b2_hidden_restricted', 'secret', 'Secret passage', 'B2', 'hidden', 'restricted', [[24, -12], [-22, -12]], { lock: 'hidden', hidden: true }),
  door('b2_restricted_xit6', 'corridor', 'Sealed approach', 'B2', 'restricted', 'xit6_access', [[-22, -22], [-10, -22], [-10, -44]], { sealed: true }),
  // vertical
  { id: 'st_atrium_12', kind: 'stairs', label: 'Grand stairs L1–L2', path: [[-17, 8]], stops: [S('atrium', 'L1'), S('atrium', 'L2')] },
  { id: 'st_atrium_23', kind: 'stairs', label: 'Grand stairs L2–L3', path: [[17, 8]], stops: [S('atrium', 'L2'), S('atrium', 'L3')] },
  { id: 'st_service', kind: 'stairs', label: 'Emergency service stairs', path: [[-20, 20]], stops: [S('atrium', 'L1'), S('reactor', 'B1')] },
  { id: 'st_electronics', kind: 'stairs', label: 'Electronics stairs', path: [[-50, 22]], stops: [S('assembly', 'L1'), S('electronics', 'L2')] },
  { id: 'st_server', kind: 'stairs', label: 'Server stairs', path: [[60, 24]], stops: [S('garage', 'L1'), S('server', 'L2')] },
  { id: 'st_deck', kind: 'stairs', label: 'Observation stairs', path: [[0, 40]], stops: [S('experiment', 'L2'), S('deck', 'L3')] },
  { id: 'st_cargo', kind: 'stairs', label: 'Cargo stairs', path: [[60, -20]], stops: [S('hangar', 'L1'), S('storage', 'B1')], lock: 'cargo', shortcut: true },
  { id: 'ld_maintenance', kind: 'ladder', label: 'Maintenance ladder', path: [[-60, 20]], stops: [S('assembly', 'L1'), S('maintenance', 'B1')], lock: 'maintenance', shortcut: true },
  { id: 'st_deep_west', kind: 'stairs', label: 'Restricted stairwell', path: [[-40, -20]], stops: [S('processing', 'B1'), S('restricted', 'B2')] },
  { id: 'st_deep_east', kind: 'stairs', label: 'Archive stairwell', path: [[40, -25]], stops: [S('storage', 'B1'), S('hidden', 'B2')] },
  { id: 'lift_main', kind: 'elevator', label: 'Atrium lift', path: [[18, -18]],
    stops: [S('atrium', 'L3'), S('atrium', 'L2'), S('atrium', 'L1'), S('reactor', 'B1')], lock: 'power' },
  { id: 'lift_west', kind: 'elevator', label: 'West service lift', path: [[-48, -12]],
    stops: [S('robotics', 'L2'), S('crafting', 'L1'), S('processing', 'B1'), S('restricted', 'B2')], lock: 'power' },
  { id: 'lift_east', kind: 'elevator', label: 'East service lift', path: [[50, -20]],
    stops: [S('research', 'L2'), S('hangar', 'L1'), S('storage', 'B1'), S('hidden', 'B2')], lock: 'power' },
];
export const linkById = new Map(links.map(l => [l.id, l]));

export const levelRooms = (level: LevelId) => rooms.filter(r => r.levels.includes(level));
export const permissionList: readonly Permission[] = ['power', 'archive', 'badge', 'research', 'maintenance', 'security', 'hidden', 'restricted', 'cargo'];
export { levelIds, nodeId };
