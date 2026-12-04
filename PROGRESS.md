# V3 release status

V3 includes seven campaign missions, six vehicle types, shared passenger seats, workshop recipes, grid construction, environmental changes, and replayable activities. The original GLB, legacy save routes, Colyseus server, and Android nearby transports remain in the project.

## Remaining work

- Profile Low and Medium on a physical POCO C71 running Android 15 with a sustained play session in the backyard and a four-player room. Measure frame pacing, memory, battery drain, and heat. Desktop software-rendered profiling does not establish the phone's performance.
- Test Wi-Fi/hotspot and Bluetooth on two physical Android phones, including disconnects while riding or holding workshop materials.
- The world loads and disposes assets by district. Intra-district disk streaming and GPU block-compressed textures are further optimization work. Current materials use WebP, packed PBR channels, shared textures and geometries, and baked floor light.
- Vehicle motion uses validated kinematic collision, acceleration, steering, braking, buoyancy and altitude control. Truck suspension travel is visual. A per-wheel rigid-body suspension and aerodynamic stall model remain future work.
- NPCs follow district routines and weather comes from the shared simulation clock. A persistent cross-district NPC schedule and continuous travel across district boundaries remain future work.
- Football uses a shared timed pitch with local score records. Dedicated opposing teams and matchmaking are future work. Android photo mode supports framing with the OS screenshot control. PNG export is provided in the browser.
