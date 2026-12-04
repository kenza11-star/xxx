# V5 overhaul status

V5 is a playable development build. It keeps the original robot GLB, ten-chapter V4 campaign, earlier campaign checkpoints, and the Colyseus and Android nearby transports.

## Implemented

- The animated title leads to dedicated worlds, settings, map, crafting and multiplayer screens. In-game selectors and confirmations use game UI. Android’s document provider handles importing and exporting files.
- Worlds have separate IndexedDB records, four modes, three difficulty levels, playtime and exploration statistics. Duplicate, rename, confirmed delete, import and export are available.
- Survey maps use Rapier layout data, hide unvisited cells, and show actual objectives, players, resources and services. Players can pan, zoom, filter, place waypoints and use a rotating minimap.
- Touch controls support a configurable dead zone, 360-degree input, left-hand mirroring, cluster position, scale and opacity, and optional vibration. Movement uses acceleration, short jump buffering and coyote time.
- Crafting uses 2×2 and 3×3 grids, stack allocation, shaped and shapeless blueprints, mirroring, batch preview and atomic consumption. Storage, consumables, equipment upgrades and panel kits interact with game state. Room authority validates crafting and storage.
- All six districts have added fixtures with matching collision. High-detail texture variants, wear decals, configurable post-processing and resolution controls complement existing HDRI, PBR, weather and bloom.
- The live lobby shows four slots, readiness and measured round-trip latency. The host can change shared spending. Online hosts pick a difficulty when creating a new room.

## Verification

The V5 regression run passed 35 automated tests and eight Playwright tests. The signed Android build was verified by apksigner. Chromium also loaded the packaged HTML, assets, cinematics and checkpoints offline. Chromium ANGLE SwiftShader at 860 × 393 measured 8–15 FPS on Low and 2–3 FPS on Medium with the Workshop rendered behind Settings. The measurements describe software rendering on this environment.

## Remaining work

- Profile sustained 30 FPS on a physical POCO C71 with Android 15 and stress-test large multiplayer scenes. Validate Android Bluetooth, hotspot, the document picker, and tactile feedback on hardware.
- Add automatic LAN service discovery where supported. Browser LAN currently uses a manual host address, and Android nearby uses a shared code or paired Bluetooth device. Local worlds and authoritative room checkpoints are stored separately.
- Improve per-region streaming granularity. District scenery already unloads on transition. Intra-district streaming, GPU block-compressed textures, selective height mapping and dedicated local reflection probes remain open.
- Extend the authored districts with more hidden paths, operable doors and unique props. More world sizes and procedural seeds depend on a procedural generator.
- Bind individual touch buttons freely. V5 can change both control cluster positions, button order, scale, opacity and handedness. The current robot uses battery as its recovery resource. A separate health system, custom hotbar remapping and broader equipment durability remain open.
- Continue older backlog items including full IK, rigid-body wheel suspension, cross-district NPC schedules, distinct chapter score arrangements and Android PNG photo export.
