# Little Units V5.1 development status

## Playable build

V5.1 replaces the menu, settings, pause, HUD, lobby and game workspaces. The character studio previews the original robot with orbit, zoom, finishes, expressions, accessories and saved presets. The published Android APK carries version 5.1.0 and source revision `688c2fe`. The ten-chapter V4 campaign and the older campaigns keep their existing checkpoint routes.

Twelve licensed PBR models dress the Workshop, including the shelves, desk, drill press and tool chests. Mobile presets use simplified versions of these meshes with the same textures. The bench adds a climb route and a magnet-operated calibration drawer with a single-use reward. The map can filter its real collision layout and markers by elevation. Personal and workbench crafting retain 2×2 and 3×3 patterns, stack handling, storage, and authoritative ingredient transactions.

The supplied robot and the runtime GLB match byte for byte. Its file contains 23 nodes, 16 meshes, seven materials and three animation clips. Runtime locomotion and screen expressions retain that mesh. A separate purchased model path was not provided.

## Recording and deployment findings

The three recordings show an earlier screen layout, and two show Android's native picker. The published V5 APK already implements the custom picker. The installed version or origin used for the recordings is unknown. No Vercel project for the repository was visible to the connected account, and GitHub returned no deployments. The production web URL and its served commit remain unverified.

The current web build writes `/build-info.json` and displays its revision in the main menu and credits. The service worker fetches navigations through the network first, fetches fresh offline assets during installation and uses its cache offline. The GitHub Android artifact was fetched back and matched the signed local build.

[Mobile-landscape comparisons and verification notes](verification/v5.1/README.md)

## Remaining work

- Measure sustained FPS, memory and heat on a physical POCO C71 running Android 15. Test Bluetooth, hotspot, vibration and the Android document picker on phones. Browser touch emulation cannot confirm those platform paths.
- Expand the Bedroom, Backyard, Kitchen, Underground and Digital World art passes. The V5.1 model replacement covers the Workshop. Some Workshop architecture and mechanical pieces still use existing authored meshes.
- Add GPU block-compressed materials and finer streaming within each district. District changes already release prior scenery, and Workshop props use reduced geometry and deferred loading.
- Extend per-button placement. The current HUD can move both clusters, order action buttons and set opacity, scale, dead zone and handedness. Build a larger set of equipment durability and advanced crafting mechanics on the current recipe system.
- Automatic LAN discovery, full foot IK, rigid-body wheel suspension and physical Android photo export remain open from earlier versions.
