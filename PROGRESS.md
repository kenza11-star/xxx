# Little Units · Workshop rebuild: status (Phase 1)

Written honestly: Bash has **no network for npm** (re-checked: DNS fails, only a stale partial cache exists), so `three`, `vite`, `rapier3d`, `colyseus` and Playwright browsers for the game could not be installed. The renderer, UI and multiplayer layers were therefore **not rebuilt and not run**. Everything below marked DONE was executed and tested here.

## DONE and verified (run with `tsc` + `node --test`)

- `shared/facility/*`: data-driven Workshop with 5 levels (L3, L2, L1, B1, B2), 25 rooms inside the 200 × 200 m footprint, 40+ links (corridors, bridge, tunnels, stairs, 3 lifts, ladder, secret passage, unlockable shortcuts), permission-gated access, generated collision/wall geometry with door openings, atrium void, reachability and route finding, 2D map SVG generated from the same geometry (fog of war, locks, markers) and isometric projection.
- `shared/facility/missions.ts`: all 12 Workshop missions as a pure reducer. A scripted single-player run completes the whole campaign, unlocks the next map and never enters the sealed XIT6 chamber. The test found and fixed a real softlock (player stranded on B2 during lockdown); stairwells were added.
- `shared/facility/director.ts`: deterministic, local XIT6 director (no LLM). XIT6 is unnamed in broadcasts until the Unknown Authority chapter and no boss encounter exists.
- `shared/facility/power.ts`: reactor power-distribution puzzle, proven solvable by brute force.
- `shared/code/*`: extensible registry of 32 languages (verified years and creators, valid sample programs), lossless highlighter with XSS-safe HTML, completion, sandboxed LU-ASM VM, LU-BOT robot interpreter, circuit evaluator, 10 challenges (beginner and advanced; every starter fails and every reference solution passes), 9 predict-the-output quizzes (Python/JS answers executed in tests). All execution is in-process interpreters with step, memory, output and size limits; no `eval`, no host access.
- `tools/kit`, `tools/build-kit.mjs`: 22 modular GLB assets with 2 LODs each (bevelled geometry, metre-based UVs, normals, shared procedural PBR maps, emissive and glass materials, collision extras). Output in `public/assets/kit`. Contact sheet: `verification/workshop-rebuild/kit-preview.png` (rendered with a small raw-WebGL viewer, not the game).
- Crafting reuses `shared/crafting.ts` (already shaped/shapeless, atomic); a test proves the Assembly Protocol materials craft the required items.
- `shared/facility/stream.ts`: Low/Medium/High/Ultra tiers with enforced triangle budgets (checked against the real kit manifest), portal-culling room streaming, GPU-instancing batches, adaptive-resolution controller. `save.ts`: versioned, checksummed, strictly validated save/load. `sync.ts`: host-authoritative 1-4 player co-op session (shared missions, per-player positions, shared breaker board, reconnection with token and missed-event replay).
- Kit now has all 38 prop kits referenced by the layout (42 assets × 2 LODs). Contact sheets: `kit-preview.png`, `kit-preview-2.png`.
- Tests: `npm test` (tsx, existing + `tests/facility.test.ts`, `tests/missions.test.ts`, `tests/code.test.ts`) and `npm run test:kit`. Here: 48 + 5 passing.

- `shared/facility/controller.ts`: kinematic character controller (wall/door-gap/prop collision from kit boxes, void edges, gravity/jump, vertical-link use with permissions), animation state machine, five camera rigs (third with wall collision, first, top, isometric, free). 8 tests.
- **Written but UNVERIFIED** (no three.js/bundler here; not type-checked or run, not wired into `main.ts`): `src/facility-scene.ts` (instanced facility geometry, kit GLB instancing, ACES, tier + portal streaming) and `src/facility-ui.ts` (tabbed pannable map, accessible custom select).

## NOT DONE (exact list)

1. Compile, run and wire `src/facility-scene.ts` / `src/facility-ui.ts` into `main.ts`; baked lighting, HDRI, bloom, water shader, plant sway. Rapier is not used: the controller is custom and tested.
2. Asset polish: all kits exist but are first-pass (stairs read thin, planter soil artifacts, transit-gate hologram orientation). Normal-map tangents are not exported. Textures are embedded per GLB (about 12 MB total); move to shared KTX2 later.
3. Removal of old district maps (`src/scenery.ts`, `shared/layout.ts`, `shared/campaign.ts` regions) and rewiring of `main.ts` to the new facility.
4. Full UI/UX redesign (menu, lobby, studio, inventory, crafting, code terminal, map, settings, pause, loading), custom replacements for native controls.
5. (needs three/rapier) Character controller/camera collision/animation state machine on the new geometry; 5 camera modes; interactive 3D facility overview.
6. Network transport for `sync.ts` (Colyseus room wrapper) and hooking save/load to storage.
7. Android/POCO C71 quality tiers and measurement. No FPS claim is made.
8. Rendered screenshots (third-person, first-person, top-down, isometric, free camera) and `vite build`: impossible without dependencies. The Workshop acceptance gate is NOT passed.

## Next session (needs network for `npm install`)

`npm install`, `npm run typecheck`, then wire `shared/facility` into `src/` starting with floor/wall boxes from `buildLevel`, load kit GLBs per `room.props`, and add the Playwright screenshot suite.

---

# Little Units V5.2 development status

## Shipped in 5.2.0

- Modern Cinematic Adventure replaces the previous navigation rail, condensed lettering, and olive/amber components. The live opening uses a low camera, the original robot and the Workshop. Worlds, world creation, Studio, co-op, HUD, inventory, assembly, survey, journal, settings, pause and story screens have dedicated compositions.
- The signed APK, version code 9, uses the original supplied robot byte for byte. Its build marker points to `2b182bd9eabd069c047592fc0cd63727c6407469`.
- The Workshop gets natural-light grading, new window and electronics bench arrangements, a CC0 laptop, wood table, chair and desk plant, and tabletop/leg collision that leaves the work table's underside open. The movable conveyor, calibration drawer, RC activities and campaign objectives remain playable.
- Lobby stages display original robot models driven by real room state, with player names, ready state, room code, invites and latency. A fresh room starts the campaign, Mechanical Rush, or an open district exploration. The nearby transport keeps separate checkpoints for each choice and retains the previous campaign save key.
- The assembly interface continues to use the existing authoritative 2×2 and 3×3 recipe and inventory rules. Item portraits come from dedicated 3D meshes. The live atlas uses collision layout, persistent exploration cells, in-game waypoints, region captures and level filters.

[Before-and-after screenshots and test evidence](verification/v5.2/README.md)

## Remaining work

- The detailed model and lighting overhaul covers the Workshop. The Bedroom, Backyard, Kitchen, Underground and Digital World retain their earlier environment art. Their atlas and world previews use current gameplay captures.
- Stable FPS, thermals, touch latency, Bluetooth, hotspot play and the native document picker need physical Android testing. No physical POCO C71 was connected during the update. Desktop Chromium uses software WebGL and cannot establish a phone's frame rate.
- District unloading, reduced GLB geometry, packed PBR materials and adaptive resolution remain in use. GPU block-compressed textures, finer streaming within districts, full foot IK, and free per-button HUD positioning remain open.
- World records are still local solo saves. Room expeditions retain separate authoritative storage. The lobby selects a route when creating a new room. A live expedition's current mission follows its saved progression.
- The connected Vercel personal and team scopes returned no project linked to the repository, and GitHub listed no deployments. We verified the source revision packaged in the published APK and the locally served build marker. A production web deployment remains unverified.
