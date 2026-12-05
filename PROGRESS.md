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
