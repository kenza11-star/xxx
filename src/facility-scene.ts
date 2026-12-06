// UNVERIFIED: written without three.js installed, so it has not been type-checked, bundled or run.
// It only consumes the tested data layer in shared/facility; first job next session is `npm run typecheck`.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildLevel } from '../shared/facility/geometry.js';
import type { PartKind } from '../shared/facility/geometry.js';
import { instanceBatches, tiers, visibleNodes } from '../shared/facility/stream.js';
import type { TierId } from '../shared/facility/stream.js';
import { levelIds } from '../shared/facility/types.js';
import type { LevelId, NodeId, Permission } from '../shared/facility/types.js';

const palette: Record<PartKind, { color: number; metalness: number; roughness: number; opacity?: number }> = {
  floor: { color: 0xc9ced6, metalness: 0, roughness: 0.55 }, ceiling: { color: 0xe4e7ec, metalness: 0, roughness: 0.7 },
  wall: { color: 0xe8ebf0, metalness: 0, roughness: 0.6 }, door_frame: { color: 0x2b2f36, metalness: 0.3, roughness: 0.5 },
  rail: { color: 0x9aa3ad, metalness: 1, roughness: 0.35, opacity: 0.6 }, corridor_floor: { color: 0xb7bdc7, metalness: 0, roughness: 0.55 },
  corridor_wall: { color: 0xdfe3e9, metalness: 0, roughness: 0.6 },
};
export interface FacilityScene { scene: THREE.Scene; renderer: THREE.WebGLRenderer; setTier(t: TierId): void; stream(at: NodeId, grants: ReadonlySet<Permission>): void; dispose(): void }

export function createFacilityScene(canvas: HTMLCanvasElement, kitBase = './assets/kit/', tier: TierId = 'medium'): FacilityScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tier !== 'low', powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1018); scene.fog = new THREE.FogExp2(0x0b1018, 0.006);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x20262f, 0.9));
  const levelGroups = new Map<LevelId, THREE.Group>(); const box = new THREE.BoxGeometry(1, 1, 1);
  for (const lvl of levelIds) {
    const g = new THREE.Group(); g.name = lvl; const boxes = buildLevel(lvl);
    // one InstancedMesh per part kind: draw calls stay constant regardless of room count
    for (const kind of Object.keys(palette) as PartKind[]) {
      const list = boxes.filter(b => b.kind === kind); if (!list.length) continue; const p = palette[kind];
      const mesh = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: p.color, metalness: p.metalness, roughness: p.roughness, transparent: p.opacity !== undefined, opacity: p.opacity ?? 1 }), list.length);
      const m = new THREE.Matrix4(); list.forEach((b, i) => { m.compose(new THREE.Vector3(b.x, b.y, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d)); mesh.setMatrixAt(i, m); });
      mesh.castShadow = mesh.receiveShadow = kind === 'wall'; g.add(mesh);
    }
    levelGroups.set(lvl, g); scene.add(g);
  }
  const loader = new GLTFLoader(); const kitRoot = new THREE.Group(); scene.add(kitRoot); const loaded = new Map<string, THREE.Group>();
  let current = tiers[tier]; let streamedKey = '';
  const lod = (kit: string, far: boolean) => `${kitBase}${kit}${far ? '.lod1' : ''}.glb`;
  async function rebuild(nodes: Set<NodeId>) {
    kitRoot.clear();
    for (const b of instanceBatches(nodes)) {
      const url = lod(b.kit, current.id === 'low'); let src = loaded.get(url);
      if (!src) { const gltf = await loader.loadAsync(url); src = gltf.scene; loaded.set(url, src); }
      src.traverse(o => { const mesh = o as THREE.Mesh; if (!mesh.isMesh) return; const n = b.transforms.length / 4; const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, n); const m = new THREE.Matrix4(); const q = new THREE.Quaternion();
        for (let i = 0; i < n; i++) { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.transforms[i * 4 + 3]!); m.compose(new THREE.Vector3(b.transforms[i * 4]!, b.transforms[i * 4 + 1]!, b.transforms[i * 4 + 2]!), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m); } kitRoot.add(im); });
    }
  }
  return {
    scene, renderer,
    setTier(t) { current = tiers[t]; renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * current.renderScale); renderer.shadowMap.enabled = current.shadowMap > 0; streamedKey = ''; },
    stream(at, grants) { const nodes = visibleNodes(at, grants, current.portalDepth); const key = [...nodes].sort().join(); if (key === streamedKey) return; streamedKey = key; void rebuild(nodes); },
    dispose() { renderer.dispose(); },
  };
}
