import { Asset, X0, box, cyl, lathe, leaf, tube } from './core.mjs';

export const materials = {
  metal: { color: [0.9, 0.91, 0.93, 1], metallic: 1, roughness: 0.4, tex: 'brushed' },
  dark_metal: { color: [0.3, 0.31, 0.34, 1], metallic: 1, roughness: 0.5, tex: 'brushed' },
  panel: { color: [0.93, 0.94, 0.96, 1], metallic: 0, roughness: 0.5, tex: 'panel' },
  graphite: { color: [0.17, 0.18, 0.2, 1], metallic: 0.15, roughness: 0.55, tex: 'panel' },
  floor: { color: [0.86, 0.87, 0.9, 1], metallic: 0, roughness: 0.5, tex: 'floor' },
  machinery: { color: [0.82, 0.42, 0.1, 1], metallic: 0.1, roughness: 0.5, tex: 'panel' },
  accent: { color: [0.1, 0.36, 0.86, 1], metallic: 0, roughness: 0.4, emissive: [0.04, 0.16, 0.5] },
  led: { color: [0.8, 0.9, 1, 1], metallic: 0, roughness: 0.3, emissive: [0.55, 0.75, 1] },
  screen: { color: [0.02, 0.05, 0.1, 1], metallic: 0, roughness: 0.2, emissive: [0.12, 0.42, 0.9] },
  light_panel: { color: [1, 1, 1, 1], metallic: 0, roughness: 0.5, emissive: [0.9, 0.93, 1] },
  glass: { color: [0.72, 0.86, 0.95, 0.2], metallic: 0, roughness: 0.05, alpha: 'BLEND', doubleSided: true },
  hologram: { color: [0.3, 0.7, 1, 0.28], metallic: 0, roughness: 0.2, emissive: [0.18, 0.45, 0.85], alpha: 'BLEND', doubleSided: true },
  rubber: { color: [0.04, 0.04, 0.045, 1], metallic: 0, roughness: 0.9 },
  leaf: { color: [0.2, 0.48, 0.2, 1], metallic: 0, roughness: 0.6, doubleSided: true },
  soil: { color: [0.2, 0.14, 0.1, 1], metallic: 0, roughness: 0.95 },
};
const PI = Math.PI;
const B = (a, m, x, y, z, sx, sy, sz, bv = 0.01, xf = X0) => box(a, m, xf.at(x, y, z), sx, sy, sz, bv);
const rnd = (i, s = 1) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

export const kit = {
  wall_panel: (a, q) => {
    B(a, 'panel', 0, 1.8, 0, 4, 3.6, 0.2, 0.012); B(a, 'graphite', 0, 0.12, 0.02, 4.02, 0.24, 0.24, 0.01); B(a, 'dark_metal', 0, 3.56, 0.02, 4.02, 0.08, 0.24, 0.006);
    if (q.detail) for (const x of [-1.35, 0, 1.35]) { B(a, 'metal', x, 1.5, 0.1, 1.15, 1.7, 0.03, 0.01); B(a, 'panel', x, 1.5, 0.112, 1.0, 1.55, 0.01, 0.004); }
    B(a, 'accent', 0, 2.95, 0.105, 3.6, 0.04, 0.012, 0.004); a.collision = { size: [4, 3.6, 0.2], center: [0, 1.8, 0] };
  },
  floor_tile: (a, q) => {
    B(a, 'floor', 0, -0.1, 0, 4, 0.2, 4, 0.01); if (q.detail) { for (const s of [-1, 1]) { B(a, 'dark_metal', s * 1.97, 0.002, 0, 0.06, 0.012, 3.9, 0.002); B(a, 'dark_metal', 0, 0.002, s * 1.97, 3.9, 0.012, 0.06, 0.002); } B(a, 'accent', 0, 0.004, 0, 3.0, 0.006, 0.03, 0.001); }
    a.collision = { size: [4, 0.2, 4], center: [0, -0.1, 0] };
  },
  glass_partition: (a, q) => {
    for (const x of [-1.97, 1.97]) B(a, 'metal', x, 1.5, 0, 0.06, 3, 0.1, 0.008); for (const y of [0.03, 2.97]) B(a, 'metal', 0, y, 0, 4, 0.06, 0.1, 0.008);
    B(a, 'glass', 0, 1.5, 0, 3.88, 2.88, 0.012, 0); if (q.detail) { B(a, 'metal', 0, 1.5, 0, 0.04, 2.9, 0.09, 0.006); B(a, 'dark_metal', 0, 1.05, 0, 3.9, 0.04, 0.08, 0.004); }
    a.collision = { size: [4, 3, 0.1], center: [0, 1.5, 0] };
  },
  door_sliding: (a, q) => {
    B(a, 'graphite', -1.2, 1.7, 0, 0.2, 3.4, 0.3, 0.01); B(a, 'graphite', 1.2, 1.7, 0, 0.2, 3.4, 0.3, 0.01); B(a, 'graphite', 0, 3.3, 0, 2.6, 0.2, 0.3, 0.01);
    for (const s of [-1, 1]) { B(a, 'metal', s * 0.5, 1.5, 0, 0.98, 3.0, 0.06, 0.01); B(a, 'glass', s * 0.5, 2.2, 0.0, 0.7, 0.9, 0.03, 0); }
    B(a, 'accent', 0, 3.1, 0.16, 0.5, 0.04, 0.01, 0.003); B(a, 'dark_metal', 0, 0.01, 0, 2.4, 0.02, 0.3, 0.004); a.collision = { size: [2.6, 3.4, 0.3], center: [0, 1.7, 0] };
  },
  stairs_straight: (a, q) => {
    const n = 16, rise = 3.0 / n, run = 0.3375, w = 1.8;
    for (let i = 0; i < n; i++) { B(a, 'graphite', i * run + run / 2, (i + 1) * rise - 0.025, 0, run + 0.02, 0.05, w, 0.006); B(a, 'panel', i * run + run - 0.01, (i + 0.5) * rise, 0, 0.02, rise - 0.05, w - 0.1, 0.004); }
    const ang = Math.atan2(3.0, n * run), len = Math.hypot(3.0, n * run);
    for (const z of [-w / 2, w / 2]) { box(a, 'dark_metal', X0.at(n * run / 2, 1.5 - 0.15, z).rz(ang), len, 0.28, 0.06, 0.01); }
    if (q.detail) for (const z of [-w / 2 - 0.02, w / 2 + 0.02]) { for (let i = 0; i <= n; i += 4) B(a, 'metal', i * run, i * rise + 0.55, z, 0.04, 1.0, 0.04, 0.004); box(a, 'metal', X0.at(n * run / 2, 1.5 + 0.55, z).rz(ang), len, 0.04, 0.05, 0.006); }
    a.collision = { size: [n * run, 3.0, w], center: [n * run / 2, 1.5, 0], ramp: true };
  },
  terminal_desk: (a, q) => {
    const seg = q.seg; B(a, 'panel', 0, 0.74, 0, 1.6, 0.04, 0.8, 0.01);
    for (const x of [-0.76, 0.76]) for (const z of [-0.36, 0.36]) B(a, 'metal', x, 0.36, z, 0.05, 0.72, 0.05, 0.004);
    B(a, 'dark_metal', 0, 0.12, 0.36, 1.5, 0.04, 0.04, 0.004);
    B(a, 'graphite', 0.52, 0.42, 0, 0.5, 0.62, 0.7, 0.008); if (q.detail) for (const y of [0.6, 0.42, 0.24]) { B(a, 'panel', 0.52, y, 0.352, 0.46, 0.15, 0.012, 0.004); B(a, 'metal', 0.52, y, 0.362, 0.16, 0.014, 0.012, 0.003); }
    for (const x of [-0.42, 0.28]) { cyl(a, 'dark_metal', X0.at(x, 0.77, -0.2), 0.09, 0.016, seg); B(a, 'dark_metal', x, 0.92, -0.2, 0.04, 0.3, 0.03, 0.004); B(a, 'graphite', x, 1.18, -0.19, 0.62, 0.38, 0.03, 0.008); B(a, 'screen', x, 1.18, -0.172, 0.57, 0.33, 0.004, 0); }
    if (q.detail) { B(a, 'graphite', -0.07, 0.775, 0.16, 0.42, 0.015, 0.14, 0.004); B(a, 'dark_metal', 0.3, 0.775, 0.16, 0.06, 0.02, 0.1, 0.006); }
    a.collision = { size: [1.6, 1.4, 0.8], center: [0, 0.7, 0] };
  },
  server_rack: (a, q) => {
    for (const x of [-0.33, 0.33]) for (const z of [-0.46, 0.46]) B(a, 'metal', x, 1.05, z, 0.04, 2.1, 0.04, 0.004);
    B(a, 'graphite', 0, 0.04, 0, 0.7, 0.08, 1.0, 0.006); B(a, 'graphite', 0, 2.06, 0, 0.7, 0.08, 1.0, 0.006);
    for (const x of [-0.345, 0.345]) B(a, 'graphite', x, 1.05, 0, 0.012, 1.96, 0.94, 0.004);
    B(a, 'dark_metal', 0, 1.05, -0.47, 0.62, 1.96, 0.012, 0.004);
    const units = q.detail ? 14 : 6; const h = 1.8 / units;
    for (let i = 0; i < units; i++) { const y = 0.12 + (i + 0.5) * h; B(a, i % 4 === 3 ? 'machinery' : 'dark_metal', 0, y, 0, 0.6, h - 0.012, 0.8, 0.006); B(a, 'graphite', -0.12, y, 0.402, 0.3, h * 0.45, 0.004, 0); if (q.detail) { B(a, i % 3 ? 'led' : 'accent', 0.22, y, 0.404, 0.05, 0.012, 0.004, 0); B(a, 'led', 0.14, y, 0.404, 0.012, 0.012, 0.004, 0); } }
    a.collision = { size: [0.7, 2.1, 1.0], center: [0, 1.05, 0] };
  },
  robot_arm: (a, q) => {
    const seg = q.seg; lathe(a, 'graphite', X0, [[0, 0], [0.42, 0], [0.42, 0.06], [0.34, 0.14], [0.3, 0.3], [0, 0.3]], seg);
    cyl(a, 'machinery', X0.at(0, 0.45, 0), 0.26, 0.3, seg, 0.02); cyl(a, 'dark_metal', X0.at(0, 0.62, 0), 0.2, 0.04, seg, 0.004);
    const L1 = 0.95, L2 = 0.85, a1 = 0.55, a2 = -0.75; const sh = [0, 0.8, 0]; const el = [sh[0] + Math.sin(a1) * L1, sh[1] + Math.cos(a1) * L1]; const wr = [el[0] + Math.sin(a1 + a2 + 0.9) * L2, el[1] + Math.cos(a1 + a2 + 0.9) * L2];
    cyl(a, 'dark_metal', X0.at(0, 0.8, 0).rx(PI / 2), 0.17, 0.34, seg, 0.01);
    box(a, 'machinery', X0.at(sh[0] + (el[0] - sh[0]) / 2, 0.8 + (el[1] - 0.8) / 2, 0).rz(-a1), 0.2, L1, 0.24, 0.02);
    cyl(a, 'dark_metal', X0.at(el[0], el[1], 0).rx(PI / 2), 0.13, 0.3, seg, 0.01);
    const ang2 = a1 + a2 + 0.9; box(a, 'machinery', X0.at(el[0] + (wr[0] - el[0]) / 2, el[1] + (wr[1] - el[1]) / 2, 0).rz(-ang2), 0.16, L2, 0.2, 0.02);
    cyl(a, 'graphite', X0.at(wr[0], wr[1], 0).rz(-ang2), 0.09, 0.14, seg, 0.01);
    for (const z of [-0.05, 0.05]) box(a, 'metal', X0.at(wr[0] + Math.sin(ang2) * 0.2, wr[1] + Math.cos(ang2) * 0.2, z).rz(-ang2), 0.03, 0.22, 0.02, 0.004);
    if (q.detail) { cyl(a, 'led', X0.at(0, 0.45, 0.262).rx(PI / 2), 0.02, 0.01, 8, 0); for (const t of [0.35, 0.65]) cyl(a, 'rubber', X0.at(sh[0] + (el[0] - sh[0]) * t, 0.8 + (el[1] - 0.8) * t, 0.13).rx(PI / 2), 0.03, 0.02, 8, 0); }
    a.collision = { size: [1.8, 2.6, 0.9], center: [0.45, 1.3, 0] };
  },
  workbench: (a, q) => {
    B(a, 'metal', 0, 0.86, 0, 2.0, 0.05, 0.9, 0.01); B(a, 'graphite', 0, 0.82, 0, 1.96, 0.04, 0.86, 0.008);
    for (const x of [-0.92, 0.92]) for (const z of [-0.4, 0.4]) B(a, 'dark_metal', x, 0.42, z, 0.07, 0.84, 0.07, 0.006);
    B(a, 'dark_metal', 0, 0.25, 0, 1.8, 0.03, 0.8, 0.006); B(a, 'dark_metal', 0, 0.2, -0.4, 1.84, 0.1, 0.03, 0.004);
    B(a, 'graphite', 0, 1.35, -0.45, 1.9, 0.9, 0.04, 0.008);
    if (q.detail) { for (let i = 0; i < 9; i++) B(a, i % 2 ? 'machinery' : 'metal', -0.8 + i * 0.2, 1.4 + (i % 3) * 0.12, -0.42, 0.05, 0.22, 0.03, 0.004); B(a, 'dark_metal', 0.7, 0.93, 0.28, 0.2, 0.1, 0.16, 0.01); cyl(a, 'metal', X0.at(0.7, 0.97, 0.38).rz(PI / 2), 0.014, 0.25, 8, 0); }
    cyl(a, 'dark_metal', X0.at(-0.7, 0.9, 0.25), 0.1, 0.04, q.seg); cyl(a, 'metal', X0.at(-0.7, 1.12, 0.25), 0.012, 0.5, 8, 0); box(a, 'metal', X0.at(-0.62, 1.36, 0.25), 0.3, 0.02, 0.02, 0.004); B(a, 'led', -0.5, 1.33, 0.25, 0.1, 0.05, 0.1, 0.01);
    a.collision = { size: [2.0, 1.7, 0.9], center: [0, 0.85, 0] };
  },
  storage_locker: (a, q) => {
    B(a, 'panel', 0, 0.95, 0, 0.9, 1.9, 0.5, 0.012); B(a, 'graphite', 0, 0.04, 0, 0.92, 0.08, 0.52, 0.006);
    for (const x of [-0.225, 0.225]) { B(a, 'metal', x, 0.97, 0.255, 0.42, 1.76, 0.012, 0.004); B(a, 'dark_metal', x + (x < 0 ? 0.17 : -0.17), 1.0, 0.272, 0.025, 0.2, 0.022, 0.006); }
    if (q.detail) for (const x of [-0.225, 0.225]) for (let i = 0; i < 5; i++) B(a, 'graphite', x, 1.62 + i * 0.03, 0.264, 0.28, 0.012, 0.004, 0);
    B(a, 'accent', 0, 1.82, 0.262, 0.12, 0.02, 0.004, 0); a.collision = { size: [0.9, 1.9, 0.5], center: [0, 0.95, 0] };
  },
  toolchest: (a, q) => {
    B(a, 'machinery', 0, 0.55, 0, 0.7, 0.8, 0.5, 0.012); B(a, 'graphite', 0, 0.98, 0, 0.74, 0.04, 0.54, 0.008);
    for (let i = 0; i < 4; i++) { B(a, 'dark_metal', 0, 0.3 + i * 0.19, 0.255, 0.62, 0.16, 0.012, 0.004); if (q.detail) B(a, 'metal', 0, 0.35 + i * 0.19, 0.272, 0.36, 0.02, 0.025, 0.006); }
    for (const x of [-0.28, 0.28]) for (const z of [-0.18, 0.18]) cyl(a, 'rubber', X0.at(x, 0.08, z).rz(PI / 2), 0.07, 0.05, q.seg, 0.006);
    a.collision = { size: [0.7, 1.0, 0.5], center: [0, 0.5, 0] };
  },
  planter_tall: (a, q) => {
    lathe(a, 'panel', X0, [[0, 0], [0.3, 0], [0.38, 0.06], [0.42, 0.5], [0.45, 0.55], [0.4, 0.56], [0.37, 0.5]], q.seg * 2); lathe(a, 'soil', X0.at(0, 0.5, 0), [[0, 0], [0.37, 0]], q.seg * 2, false);
    cyl(a, 'dark_metal', X0.at(0, 0.9, 0), 0.025, 0.8, 8, 0);
    const n = q.detail ? 16 : 8; for (let i = 0; i < n; i++) { const yaw = (i / n) * PI * 2 + rnd(i) * 0.4, tilt = 0.55 + rnd(i, 2) * 0.5, h = 0.55 + rnd(i, 3) * 0.9; leaf(a, 'leaf', X0.at(0, h, 0).ry(yaw).rx(tilt), 0.55 + rnd(i, 4) * 0.35, 0.18 + rnd(i, 5) * 0.1, 0.4); }
    a.collision = { size: [0.9, 0.6, 0.9], center: [0, 0.3, 0] };
  },
  lift_cab: (a, q) => {
    B(a, 'floor', 0, 0.04, 0, 2.2, 0.08, 2.2, 0.008); B(a, 'dark_metal', 0, 3.04, 0, 2.2, 0.08, 2.2, 0.008); B(a, 'light_panel', 0, 2.99, 0, 1.6, 0.012, 1.6, 0);
    B(a, 'panel', 0, 1.55, -1.07, 2.2, 3.0, 0.06, 0.008); for (const x of [-1.07, 1.07]) { B(a, 'panel', x, 1.55, 0, 0.06, 3.0, 2.2, 0.008); }
    for (const x of [-1.1, 1.1]) B(a, 'metal', x, 1.55, 1.07, 0.1, 3.0, 0.1, 0.008);
    for (const x of [-0.45, 0.45]) B(a, 'metal', x, 1.5, 1.05, 0.88, 2.9, 0.05, 0.008); B(a, 'glass', 0.0, 1.55, -1.04, 1.5, 1.4, 0.01, 0);
    B(a, 'graphite', 1.0, 1.3, 0.7, 0.04, 0.9, 0.3, 0.006); if (q.detail) for (let i = 0; i < 4; i++) B(a, i === 1 ? 'accent' : 'led', 1.025, 1.6 - i * 0.2, 0.7, 0.012, 0.05, 0.05, 0.002); B(a, 'accent', 0, 3.1, 1.05, 0.5, 0.05, 0.012, 0.003);
    B(a, 'metal', 0, 0.9, -1.0, 2.0, 0.04, 0.06, 0.006); a.collision = { size: [2.2, 3.1, 2.2], center: [0, 1.55, 0] };
  },
  hologram_globe: (a, q) => {
    const seg = q.seg * 2; lathe(a, 'graphite', X0, [[0, 0], [1.9, 0], [1.9, 0.08], [1.7, 0.16], [1.55, 0.3], [0, 0.3]], seg); tube(a, 'accent', X0.at(0, 0.305, 0), 1.45, 1.38, 0.012, seg);
    lathe(a, 'dark_metal', X0.at(0, 0.3, 0), [[0, 0], [0.5, 0], [0.42, 0.1], [0.14, 0.3], [0.12, 0.55], [0, 0.55]], seg);
    const R = 1.3, cy = 2.5; const prof = []; for (let i = 0; i <= 20; i++) { const t = -PI / 2 + (i / 20) * PI; prof.push([Math.max(0.0001, R * Math.cos(t)), cy + R * Math.sin(t)]); } lathe(a, 'hologram', X0, prof, seg, false);
    if (q.detail) { for (const t of [-0.9, -0.45, 0, 0.45, 0.9]) tube(a, 'accent', X0.at(0, cy + R * Math.sin(t), 0), R * Math.cos(t) + 0.008, R * Math.cos(t) - 0.008, 0.01, seg); for (const yaw of [0, PI / 3, 2 * PI / 3]) tube(a, 'accent', X0.at(0, cy, 0).ry(yaw).rx(PI / 2), R + 0.008, R - 0.008, 0.01, seg); tube(a, 'led', X0.at(0, cy, 0).rx(0.35), 1.75, 1.72, 0.012, seg); }
    cyl(a, 'led', X0.at(0, 0.9, 0), 0.03, 0.7, 8, 0);
    a.collision = { size: [3.8, 0.55, 3.8], center: [0, 0.27, 0] };
  },
  reactor_core: (a, q) => {
    const seg = q.seg * 2; lathe(a, 'graphite', X0, [[0, 0], [1.6, 0], [1.6, 0.12], [1.3, 0.35], [0, 0.35]], seg);
    cyl(a, 'accent', X0.at(0, 2.3, 0), 0.55, 3.6, seg, 0.02); tube(a, 'glass', X0.at(0, 2.3, 0), 0.8, 0.77, 3.7, seg); 
    for (const y of [0.5, 1.3, 2.3, 3.3, 4.1]) tube(a, 'metal', X0.at(0, y, 0), 0.9, 0.78, 0.1, seg);
    for (let i = 0; i < 4; i++) { const t = (i / 4) * PI * 2 + PI / 4; B(a, 'dark_metal', Math.cos(t) * 0.9, 2.3, Math.sin(t) * 0.9, 0.08, 3.8, 0.08, 0.008); }
    lathe(a, 'graphite', X0.at(0, 4.15, 0), [[0, 0], [0.95, 0], [0.8, 0.2], [0.3, 0.5], [0.3, 0.8], [0, 0.8]], seg);
    if (q.detail) for (let i = 0; i < 4; i++) { const t = (i / 4) * PI * 2; cyl(a, 'metal', X0.at(Math.cos(t) * 1.25, 0.9, Math.sin(t) * 1.25), 0.08, 1.1, 12, 0.006); }
    a.collision = { size: [3.2, 5, 3.2], center: [0, 2.5, 0] };
  },
  crate_stack: (a, q) => {
    const crate = (x, y, z, yaw, s) => { const xf = X0.at(x, y, z).ry(yaw); box(a, 'graphite', xf, s, s * 0.8, s, 0.02); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(a, 'metal', xf.at(sx * s * 0.46, 0, sz * s * 0.46), 0.08, s * 0.82, 0.08, 0.005); box(a, 'machinery', xf.at(0, s * 0.1, s * 0.505), s * 0.7, 0.07, 0.01, 0.002); if (q.detail) box(a, 'metal', xf.at(0, s * 0.4, 0), s * 0.9, 0.02, s * 0.9, 0.004); };
    crate(0, 0.4, 0, 0, 1.0); crate(1.05, 0.3, 0.1, 0.12, 0.75); crate(0.2, 1.2, 0, -0.2, 0.8); a.collision = { size: [1.8, 1.6, 1.1], center: [0.5, 0.8, 0] };
  },
  holo_table: (a, q) => {
    const seg = q.seg * 2; lathe(a, 'graphite', X0, [[0, 0], [0.7, 0], [0.7, 0.06], [0.25, 0.2], [0.22, 0.8], [0, 0.8]], seg);
    lathe(a, 'panel', X0.at(0, 0.8, 0), [[0, 0], [0.88, 0], [0.9, 0.02], [0.9, 0.1], [0.84, 0.14], [0, 0.14]], seg); tube(a, 'accent', X0.at(0, 0.945, 0), 0.8, 0.78, 0.012, seg);
    cyl(a, 'screen', X0.at(0, 0.944, 0), 0.76, 0.006, seg, 0);
    if (q.detail) { for (let i = 0; i < 14; i++) { const t = rnd(i, 7) * PI * 2, r = 0.15 + rnd(i, 8) * 0.5, h = 0.1 + rnd(i, 9) * 0.35; B(a, 'hologram', Math.cos(t) * r, 0.95 + h / 2, Math.sin(t) * r, 0.1 + rnd(i, 3) * 0.1, h, 0.1 + rnd(i, 4) * 0.1, 0); } tube(a, 'led', X0.at(0, 1.4, 0), 0.45, 0.44, 0.008, seg); }
    a.collision = { size: [1.8, 0.95, 1.8], center: [0, 0.47, 0] };
  },
  lab_bench: (a, q) => {
    B(a, 'panel', 0, 0.9, 0, 2.4, 0.05, 0.9, 0.01); B(a, 'graphite', 0, 0.45, 0, 2.3, 0.8, 0.8, 0.01); for (let i = 0; i < 4; i++) { B(a, 'dark_metal', -0.9 + i * 0.6, 0.55, 0.405, 0.54, 0.4, 0.012, 0.004); B(a, 'metal', -0.9 + i * 0.6, 0.66, 0.42, 0.18, 0.02, 0.02, 0.005); }
    if (q.detail) { const flask = (x) => lathe(a, 'glass', X0.at(x, 0.925, 0.1), [[0, 0], [0.07, 0], [0.09, 0.02], [0.03, 0.14], [0.03, 0.22], [0.04, 0.24]], 12, false); [-0.8, -0.65, -0.5].forEach(flask); cyl(a, 'accent', X0.at(-0.65, 0.95, 0.1), 0.05, 0.05, 12, 0); B(a, 'dark_metal', 0.4, 0.93, 0, 0.3, 0.04, 0.3, 0.008); B(a, 'metal', 0.4, 1.12, -0.08, 0.1, 0.38, 0.1, 0.01); cyl(a, 'dark_metal', X0.at(0.4, 1.2, 0.1).rx(0.5), 0.04, 0.3, 12, 0.004); B(a, 'screen', 0.9, 1.1, -0.2, 0.4, 0.25, 0.015, 0.004); B(a, 'metal', 0.9, 0.98, -0.2, 0.04, 0.12, 0.03, 0.004); }
    a.collision = { size: [2.4, 0.95, 0.9], center: [0, 0.47, 0] };
  },
  pipe_run: (a, q) => {
    const seg = q.seg; const run = (y, z, r, mat) => { cyl(a, mat, X0.at(0, y, z).rz(PI / 2), r, 4, seg, 0); for (const x of [-1.5, 0, 1.5]) if (q.detail) cyl(a, 'dark_metal', X0.at(x, y, z).rz(PI / 2), r * 1.35, 0.06, seg, 0.004); };
    run(0.3, 0, 0.1, 'metal'); run(0.6, 0.15, 0.07, 'machinery'); run(0.9, -0.05, 0.06, 'metal');
    for (const x of [-1.5, 0.2, 1.7]) B(a, 'dark_metal', x, 0.45, 0, 0.06, 0.9, 0.3, 0.005);
    if (q.detail) { cyl(a, 'dark_metal', X0.at(0.7, 0.45, 0), 0.04, 0.3, 12, 0); cyl(a, 'accent', X0.at(0.7, 0.62, 0).rz(PI / 2), 0.08, 0.03, 16, 0); }
    a.collision = { size: [4, 1.0, 0.4], center: [0, 0.5, 0] };
  },
  breaker_panel: (a, q) => {
    B(a, 'graphite', 0, 1.0, 0, 1.2, 2.0, 0.35, 0.012); B(a, 'dark_metal', 0, 1.0, 0.18, 1.1, 1.9, 0.012, 0.005); B(a, 'glass', 0, 1.35, 0.192, 0.8, 0.7, 0.008, 0);
    for (let i = 0; i < 9; i++) { const x = -0.4 + (i % 3) * 0.4, y = 0.45 + Math.floor(i / 3) * 0.2; B(a, 'metal', x, y, 0.2, 0.12, 0.1, 0.03, 0.006); if (q.detail) { B(a, i % 2 ? 'accent' : 'led', x, y + 0.075, 0.2, 0.05, 0.015, 0.012, 0.002); B(a, 'panel', x, y, 0.218, 0.04, 0.07, 0.012, 0.003); } }
    if (q.detail) for (const x of [-0.35, 0, 0.35]) cyl(a, 'metal', X0.at(x, 2.2, 0), 0.03, 0.4, 8, 0); B(a, 'screen', 0, 1.35, 0.185, 0.7, 0.55, 0.004, 0);
    a.collision = { size: [1.2, 2.0, 0.35], center: [0, 1.0, 0] };
  },
  awaken_pod: (a, q) => {
    const seg = q.seg * 2; lathe(a, 'graphite', X0, [[0, 0], [1.1, 0], [1.1, 0.1], [0.95, 0.24], [0, 0.24]], seg); tube(a, 'accent', X0.at(0, 0.245, 0), 1.0, 0.94, 0.012, seg);
    B(a, 'panel', 0, 0.5, 0.1, 0.8, 0.5, 1.5, 0.05); B(a, 'dark_metal', 0, 0.78, -0.55, 0.7, 0.4, 0.1, 0.04);
    for (const x of [-0.5, 0.5]) { B(a, 'metal', x, 0.9, 0, 0.06, 1.3, 0.06, 0.006); box(a, 'glass', X0.at(x * 0.7, 1.25, 0.1).rz(x < 0 ? 0.35 : -0.35), 0.7, 0.012, 1.5, 0); }
    if (q.detail) { B(a, 'led', 0, 0.76, 0.62, 0.3, 0.02, 0.02, 0.004); for (const x of [-0.45, 0.45]) B(a, 'accent', x, 0.28, 0.9, 0.06, 0.03, 0.4, 0.004); }
    a.collision = { size: [2.2, 1.6, 2.2], center: [0, 0.8, 0] };
  },
  turntable: (a, q) => {
    const seg = q.seg * 2; lathe(a, 'graphite', X0, [[0, 0], [1.2, 0], [1.2, 0.3], [1.1, 0.34], [0, 0.34]], seg); tube(a, 'accent', X0.at(0, 0.341, 0), 1.0, 0.95, 0.012, seg); tube(a, 'led', X0.at(0, 0.342, 0), 0.5, 0.48, 0.012, seg);
    if (q.detail) for (let i = 0; i < 3; i++) { const t = (i / 3) * PI * 2 + 0.5; B(a, 'dark_metal', Math.cos(t) * 1.45, 1.2, Math.sin(t) * 1.45, 0.08, 2.4, 0.08, 0.006); B(a, 'light_panel', Math.cos(t) * 1.4, 2.4, Math.sin(t) * 1.4, 0.2, 0.05, 0.12, 0.01); }
    a.collision = { size: [2.4, 0.34, 2.4], center: [0, 0.17, 0] };
  },
};
export const kitNames = Object.keys(kit);

/** Build an asset at quality q: LOD0 uses full detail and segment counts; LOD1 drops fine detail. */
export function buildAsset(name, lod = 0) {
  const a = new Asset(lod ? `${name}.lod${lod}` : name); kit[name](a, lod ? { seg: 10, detail: false } : { seg: 24, detail: true }); return a;
}
