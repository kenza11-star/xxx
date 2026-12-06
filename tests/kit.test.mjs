import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildKit } from '../tools/build-kit.mjs';
import { validateGlb } from '../tools/kit/core.mjs';
import { kitNames } from '../tools/kit/assets.mjs';
import { rooms } from '../build-check/shared/facility/layout.js';

const built = buildKit();
test('every kit GLB is structurally valid with positions, unit normals, UVs, materials and collision', () => {
  assert.ok(kitNames.length >= 20);
  for (const e of built) {
    const v = validateGlb(e.glb); assert.deepEqual(v.errors, [], e.file);
    assert.ok(v.stats.triangles >= 10 && v.stats.materials >= (e.lod ? 1 : 2), e.file); assert.ok(e.collision?.size?.length === 3, e.file + ' collision');
    assert.ok(v.stats.bytes < 700 * 1024, e.file + ' size');
  }
});
test('LOD1 is lighter than LOD0 for detailed assets and no asset exceeds the mobile triangle budget', () => {
  for (const n of kitNames) {
    const [l0, l1] = [0, 1].map(l => built.find(e => e.name === n && e.lod === l));
    assert.ok(l1.triangles <= l0.triangles, n); assert.ok(l0.triangles <= 7000, `${n} ${l0.triangles}`);
  }
  assert.ok(built.filter(e => e.lod === 0 && e.triangles > 3000).length <= 3);
});
test('real-world scale: dimensions match their purpose (metres)', () => {
  const size = n => validateGlb(built.find(e => e.name === n && e.lod === 0).glb).stats.size;
  const within = (v, lo, hi, what) => assert.ok(v >= lo && v <= hi, `${what} ${v}`);
  within(size('terminal_desk')[0], 1.4, 1.8, 'desk width'); within(size('terminal_desk')[1], 1.2, 1.6, 'desk+monitor height');
  within(size('server_rack')[1], 1.9, 2.3, 'rack height'); within(size('wall_panel')[1], 3.4, 3.8, 'wall height');
  within(size('door_sliding')[1], 3, 3.6, 'door height'); within(size('stairs_straight')[1], 3.0, 4.4, 'flight rise plus 1.1 m handrail');
});
test('textures are shared PBR maps (albedo, normal, occlusion-roughness-metal) on textured materials', () => {
  const e = built.find(x => x.name === 'wall_panel' && x.lod === 0); const jl = e.glb.readUInt32LE(12); const j = JSON.parse(e.glb.subarray(20, 20 + jl).toString());
  const m = j.materials.find(x => x.name === 'panel'); assert.ok(m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture && m.normalTexture && m.occlusionTexture);
});
test('props referenced by the facility layout: report which kit pieces exist (others are still unmodelled)', () => {
  const need = new Set(rooms.flatMap(r => r.props.map(p => p.kit))); const have = new Set(kitNames);
  const missing = [...need].filter(k => !have.has(k)).sort(); console.log(`modelled ${need.size - missing.length}/${need.size}; missing: ${missing.join(', ')}`);
  assert.deepEqual(missing, [], 'every prop kit referenced by the layout has a model');
});
