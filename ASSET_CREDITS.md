# Asset credits

| Asset | Origin | License or provenance |
| --- | --- | --- |
| `robot_reference.glb` | User-supplied LITTLE UNITS attachment. Vendored unchanged. | Supplied for this project. No third-party redistribution license was provided. |
| Brown Photostudio 02 | [Poly Haven](https://polyhaven.com/a/brown_photostudio_02) | [CC0](https://polyhaven.com/license). 1K HDRI. |
| Concrete Floor 02 | [Poly Haven](https://polyhaven.com/a/concrete_floor_02) | CC0. Albedo, OpenGL normals, roughness and ambient occlusion. |
| Metal Plate | [Poly Haven](https://polyhaven.com/a/metal_plate) | CC0. Albedo, OpenGL normals and a packed ambient occlusion, roughness and metalness map. |
| Forest Ground 04 | [Poly Haven](https://polyhaven.com/a/forest_ground_04) | CC0. Albedo, OpenGL normals, roughness and ambient occlusion. |
| Wood Planks Dirt | [Poly Haven](https://polyhaven.com/a/wood_planks_dirt) | CC0. Albedo, OpenGL normals, roughness and ambient occlusion. |
| Barlow Condensed | [Google Fonts](https://fonts.google.com/specimen/Barlow+Condensed) | [SIL OFL 1.1](licenses/barlowcondensed-OFL.txt). |
| IBM Plex Mono | [Google Fonts](https://fonts.google.com/specimen/IBM+Plex+Mono) | [SIL OFL 1.1](licenses/ibmplexmono-OFL.txt). |
| Inter | [Google Fonts](https://fonts.google.com/specimen/Inter) | [SIL OFL 1.1](licenses/inter-OFL.txt). |

Texture maps were resized to 512 × 512 and stored as WebP. The packed metal map is lossless 256 × 256. Its red, green, and blue channels hold ambient occlusion, roughness, and metalness. Scene models, signs, particles, sound synthesis and title artwork were created for this repository.

V3 cave walls, conveyor steps, vehicle meshes, lab trim, football markings and modular base pieces were modeled in this repository. They reuse the credited materials above. Environmental and vehicle textures are included in the local build.

V4 adds two original 24-second Vorbis loops, *Workshop* and *Lamplight*, under CC0. The melodies and synthesis are in `scripts/generate-soundtrack.py`. Guardian effects, footsteps, machinery, vehicle tones and weather sounds are synthesized in the game. Guardian models and camera paths were created for this repository.

V5 includes higher-resolution WebP variants of the credited Poly Haven surfaces. Concrete uses a 2K albedo and 1K normal on the high-detail path. Wood, soil and metal use 1K albedo. Default Low and Medium use the existing smaller variants. V5 district fixtures, wear marks and UI item symbols are original repository assets.

## V5.1 workshop models

Each model is [CC0 from Poly Haven](https://polyhaven.com/license). High and Ultra retain the source meshes and PBR channel assignments. Low and Medium use meshoptimizer derivatives with the same normal and UV seams and about 35% of the source triangles. Source files were checked against the publisher’s digest, then packaged as self-contained GLBs with 512 px maps and selected 1K albedo. The runtime asset manifest records SHA-256 and byte sizes.

- [Metal Office Desk](https://polyhaven.com/a/metal_office_desk)
- [Metal Tool Chest](https://polyhaven.com/a/metal_tool_chest)
- [Steel Frame Shelves 01](https://polyhaven.com/a/steel_frame_shelves_01)
- [Old Drill Press](https://polyhaven.com/a/old_drill_press)
- [Bench Vice 01](https://polyhaven.com/a/bench_vice_01)
- [Desk Lamp Arm 01](https://polyhaven.com/a/desk_lamp_arm_01)
- [Metal Stool 02](https://polyhaven.com/a/metal_stool_02)
- [Metal Toolbox](https://polyhaven.com/a/metal_toolbox)
- [Vintage Radio Transceiver](https://polyhaven.com/a/vintage_radio_transceiver)
- [Pipe Wrench](https://polyhaven.com/a/pipe_wrench)
- [Plastic Crate 02](https://polyhaven.com/a/plastic_crate_02)
- [Industrial Caged Sconce](https://polyhaven.com/a/industrial_caged_sconce)

## V5.2 electronics workshop

Four additional Poly Haven models are CC0. Low and Medium use reduced mesh variants where the original permits meaningful simplification. Full-resolution meshes remain available on High and Ultra. Both variants preserve the original PBR texture channels.

- [Wooden Table 02](https://polyhaven.com/a/wooden_table_02)
- [Classic Laptop](https://polyhaven.com/a/classic_laptop)
- [Painted Wooden Chair 01](https://polyhaven.com/a/painted_wooden_chair_01)
- [Potted Plant 02](https://polyhaven.com/a/potted_plant_02)

The item portraits are renders of the original meshes in `src/item-art.ts`. The bench drawer collectible uses the circuit mesh. District pictures are captures of the actual game and world saves display their own saved captures when present. V5.2 uses the credited Inter font.
