# V5.1 mobile landscape comparisons

Both columns are Chromium captures at 860 × 393, device scale factor 1, with a touch viewport and the Low graphics preset. The V5 baseline came from the web assets inside the signed APK published at `0718b06`. The V5.1 captures use the production build from `688c2fe`. Labels and JPEG encoding were added after capture. The recordings show a different UI build from the published V5 APK, and their runtime origin could not be identified.

| Screen | Before and after |
| --- | --- |
| Main menu | [01-menu.jpg](01-menu.jpg) |
| Graphics settings | [02-settings.jpg](02-settings.jpg) |
| Custom quality picker | [03-quality.jpg](03-quality.jpg) |
| Gameplay HUD | [04-HUD.jpg](04-HUD.jpg) |
| Robot close-up | [05-robot.jpg](05-robot.jpg) |
| Character studio | [06-studio.jpg](06-studio.jpg) |
| Workshop | [07-workshop.jpg](07-workshop.jpg) |
| Furniture and tooling | [08-furniture.jpg](08-furniture.jpg) |
| Crafting grid with a wire preview | [09-crafting.jpg](09-crafting.jpg) |
| World selection with a real thumbnail | [10-worlds.jpg](10-worlds.jpg) |
| Interactive world map | [11-map.jpg](11-map.jpg) |
| Multiplayer lobby in a live local room | [12-lobby.jpg](12-lobby.jpg) |

V5.1's robot close-up uses the new studio camera. Furniture views use in-game camera movement. Room codes and latency vary with the active local session.

## Regression results

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm test` | 39 passed, including the complete V4 route, the Workshop calibration steps in Rapier, asset hashes, crafting transactions and real Colyseus reconnects |
| `npm run build` | Production Vite frontend and TypeScript server built |
| `npm run test:e2e` | 9 passed, including simultaneous touch movement and camera input, Indonesian settings, offline reload, world management, map, crafting, and a synchronized cinematic across two browser clients after reconnect |
| Android APK | Signature and package version verified, and downloaded artifact matched the local APK |

## Android bundle and performance

Chromium loaded the unpacked APK web assets with networking disabled. It loaded the original robot and all twelve Low Workshop GLBs, displayed the Indonesian settings, advanced the first objective through the PIP-07 cutscene and reopened the saved checkpoint after reload.

Four short samples from the Settings FPS counter measured 5, 10, 1 and 8 FPS at Low and 1 FPS in each sample at Medium. Chromium used software WebGL through ANGLE SwiftShader at 860 × 393 on a shared host while screenshots were being captured. These are diagnostic samples. A physical POCO C71 was unavailable, so the device's 30 FPS target remains unverified.

The signed APK is 5.1.0, version code 8. Its SHA-256 is `55e66715bb2025b77f6502f7701e77f01dd84082873c6bde291ca7ef4b118756`. The signing certificate matches that of the published V5 APK. The packaged build metadata points to `688c2fe1e23617af6e4ccc750320276afcb7d1a5`. [Published APK](https://raw.githubusercontent.com/kenza11-star/xxx/29cbfe3bc1df55b9f9d5e9e2593d15884c9e035c/Little-Units.apk)
