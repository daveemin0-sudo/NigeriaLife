# Vehicle models

The list, with authors, links and licences, ships with the game: `public/models/vehicles/CREDITS.txt`.
All were downloaded on 30 November 2026 from the Objaverse copies on Hugging Face, with licences read
from each model's Sketchfab record. Models stating they came from another game were turned down.

`tools/vehicles/build_cars.mjs` makes the game's files from the downloads; `tools/vehicles/cars.mjs` holds
the settings. `src/world/vehicles/RealCars.ts` puts a model on a car in place of the body kit's shape.

Provenance not stated by the author (licence stated, how it was made is not): Lamborghini Aventador (Hackpur).

Made ready but not used yet: a sports bike (3DHorse, 57b48aa4e3e441868123f47a7145fe87) and a cafe racer
(milinam2002, c02dec85ac0541b8ab6dd56098706b50). The rider's seat has to be fitted first. The tool also
makes light `.far.glb` models for traffic and car parks, which need a cleaner reduction before use.

## The ambulance and its stretcher (December 2026)

`tools/vehicles/ambulance.mjs` makes `ambulance.glb` and `stretcher.glb`. Both sources are CC BY 4.0 and
were taken from public GitHub copies that carry the Sketchfab licence record beside the model:

- "russian ambulance" by REM_Yankee, https://sketchfab.com/3d-models/russian-ambulance-3f2709a3d0be486fb809289122786090
  (copy: ClydeMondero/grab-rescue). Changed: LASAMBUS colours and markings, back doors hung on hinges, a fitted inside, fewer triangles.
- "Hospital Stretcher Trolley" by UsmanAzhar2256, https://sketchfab.com/3d-models/hospital-stretcher-trolley-edfeb93b201b4c8da2c7a4fb5dea090c
  (copy: simnova/OpenClinXR). Changed: legs that fold, wheels on their own, fewer triangles.
