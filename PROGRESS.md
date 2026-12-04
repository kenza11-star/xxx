# V4 release status

The ten-chapter campaign runs through Homecoming. Rapier playthrough tests cover the full solo route and the hidden waystations ending. Rule tests cover all three endings, optional discoveries, alternate puzzle solutions, scene timing and older campaigns. Four actual Colyseus clients exercised a shared cutscene and reconnect. Existing V1–V3 checkpoints keep their original chapter indices, and a new V3 expedition is available from the save menu. The Android nearby bridge and self-hosted multiplayer remain available.

V4 adds three simulated mechanical encounters, choice-dependent relay help and services, timed chapter replay, three solo slots, an archive gallery, and New Game Plus. Cinematics use camera paths in the live districts, with subtitles, expressions, environmental movement, scene controls and optional Ultra depth of field. The soundtrack uses two original compressed loops. Movement, vehicles and environment cues use Web Audio spatial panning.

## Remaining work

- Measure sustained frame pacing, heat, memory and battery usage on a physical POCO C71 running Android 15 in the garden and in a four-player room. Software-rendered Chromium provides a regression signal only.
- Test Android Wi-Fi/hotspot and Bluetooth across two physical phones, including reconnects during driving, cooperative carrying and story scenes. Colyseus retains a disconnected client’s live seat for 35 seconds. Android nearby rejoins assign a new seat and recover shared checkpoint progress.
- District changes load and dispose scenery. Intra-district disk streaming, asynchronous asset prefetch across transitions and GPU block-compressed textures remain open. The rendering path uses baked floor lighting, material AO, contact shadows, HDRI reflections and optional bloom and depth of field. Full-screen AO and dedicated water reflection probes are still open.
- The original GLB uses its existing pivots for procedural gait, planted-foot offsets, expressions and head tracking. A full inverse-kinematics rig, authored ledge and carry clips and motion-captured cinematic performances are future work.
- Story choices and NPC routines operate within the loaded district. Cross-district civilian schedules, broader secondary quests, voiced dialogue and unique score arrangements for every chapter remain open.
- Local replay records track completed chapters by save slot. New Game Plus retains equipment, records and unlocked chapters. There is no difficulty remix for repeat campaigns.
- V3’s ride controller remains kinematic. True per-wheel rigid-body suspension, aerodynamic stall, persistent cross-district wildlife and dedicated football teams remain open. Browser photo mode exports PNG. Android photo mode uses the system screenshot control.
