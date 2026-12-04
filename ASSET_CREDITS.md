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
