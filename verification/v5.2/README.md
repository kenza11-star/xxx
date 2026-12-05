# Little Units V5.2 verification

The images pair real runs of the V5.1 and V5.2 Android web bundles in touch-enabled Chromium at 860 × 393 on Low. The V5.2 bundle came from the signed APK built at `2b182bd`. The comparison adds labels and resizes both frames for readability. The dialogue and ending were reached by playing from a seeded campaign checkpoint. The lobby connects a browser and a second real Colyseus client. Software rendering and automated input set the pace of the recording.

- [Gameplay recording](gameplay.webm)
- [Editable screen studies in Figma](https://www.figma.com/design/4apIjOnVXaZ3UQmre9BBdY)
- [Signed Android 5.2.0 APK](https://raw.githubusercontent.com/kenza11-star/xxx/c65d1da2d15cfb99cd7ee4e456abf0cbeba8166a/Little-Units.apk)

## Rendered comparisons

- [Loading](01-loading.jpg)
- [Opening](02-opening.jpg)
- [Settings](03-settings.jpg)
- [Quality picker](04-quality.jpg)
- [Character studio](05-studio.jpg)
- [Robot close-up](06-robot.jpg)
- [World creation](07-creation.jpg)
- [Gameplay HUD](08-hud.jpg)
- [Workshop](09-workshop.jpg)
- [Inventory](10-inventory.jpg)
- [Crafting](11-crafting.jpg)
- [Atlas](12-map.jpg)
- [Journal](13-journal.jpg)
- [Cinematic](14-cinematic.jpg)
- [Pause](15-pause.jpg)
- [World library](16-worlds.jpg)
- [Multiplayer setup](17-multiplayer.jpg)
- [Live lobby](18-lobby.jpg)
- [Dialogue](19-dialogue.jpg)
- [Campaign result](20-result.jpg)
- [Furniture detail](21-furniture.jpg)

## Build and asset verification

The production frontend and server built successfully. Type checking and 40 unit and integration tests passed, including campaign progression, asset integrity, real Colyseus clients, reconnect, crafting authority and checkpoint compatibility. The source audit found no native select elements, radio controls or calls to window alert, confirm or prompt in the game UI. The Android document picker remains available for importing saves.

All nine Playwright tests passed on the production build. They exercised movement and camera input together on a touch viewport, Indonesian settings and swipe zoom, the five settings categories, world management, waypoint placement, crafting, save migration, the character studio, and reconnecting to a synchronized cinematic in a second browser.

The published APK matches the built binary and uses the same signing certificate as V5.1. Package version is 5.2.0, version code 9, and SHA-256 is `e98720cd77ef3cfc053267aa726f57567316afffb58053f7c9a2b7c24372848f`. The packaged robot matches the supplied GLB. The file contains 23 nodes, 16 meshes, seven materials without external texture references, and clips named Idle, Blink and Head Tilt.

The local build served `/build-info.json` with `Cache-Control: no-store` and the service worker with `Cache-Control: no-cache`. The worker uses a content-derived cache name, tries the network first for navigation, and supplies the last installed build offline. The browser regression reloaded a checkpoint while offline. The Vercel connector returned no matching project in personal or team scope, and GitHub listed no deployments. [Remaining scope and hardware verification](../../PROGRESS.md)
