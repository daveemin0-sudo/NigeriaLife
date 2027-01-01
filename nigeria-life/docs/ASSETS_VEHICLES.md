# Vehicle models

The list, with authors, links and licences, ships with the game: `public/models/vehicles/CREDITS.txt`.
All were downloaded on 30 November 2026 from the Objaverse copies on Hugging Face, with licences read
from each model's Sketchfab record. Models stating they came from another game were turned down.

`tools/vehicles/build_cars.mjs` makes the game's files from the downloads; `tools/vehicles/cars.mjs` holds
the settings. `src/world/vehicles/RealCars.ts` puts a model on a car in place of the body kit's shape.

Provenance not stated by the author (licence stated, how it was made is not): Lamborghini Aventador (Hackpur).

The keke and the okada are made for the game: `tools/vehicles/keke.mjs`, `tools/vehicles/okada.mjs`. The tool also
makes light `.far.glb` models for traffic and car parks, which need a cleaner reduction before use.

## The ambulance and its stretcher (December 2026)

`tools/vehicles/ambulance.mjs` makes `ambulance.glb` and `stretcher.glb`. Both sources are CC BY 4.0 and
were taken from public GitHub copies that carry the Sketchfab licence record beside the model:

- "russian ambulance" by REM_Yankee, https://sketchfab.com/3d-models/russian-ambulance-3f2709a3d0be486fb809289122786090
  (copy: ClydeMondero/grab-rescue). Changed: LASAMBUS colours and markings, back doors hung on hinges, a fitted inside, fewer triangles.
- "Hospital Stretcher Trolley" by UsmanAzhar2256, https://sketchfab.com/3d-models/hospital-stretcher-trolley-edfeb93b201b4c8da2c7a4fb5dea090c
  (copy: simnova/OpenClinXR). Changed: legs that fold, wheels on their own, fewer triangles.

## Apapa Port (December 2026)

The container ship, the harbour tug, the reach stacker, the forklift and the old lorry in `public/models/port/` are
made for the game: `tools/port/port.mjs`. Nothing in them comes from elsewhere; the shipping lines' names are invented.

## Ladipo auto parts market (January 2027)

The lockup shops, stripped cars, hoist, tyre heaps and lattice gate in `public/models/ladipo/` are made for the game:
`tools/ladipo/ladipo.mjs`. Nothing in them comes from elsewhere.

## Lekki's roadside (January 2027)

The market stalls, kiosks, yards, bus shelter, beach huts, sunbeds and rough grass in `public/models/roadside/` are made for
the game: `tools/roadside/roadside.mjs`. Nothing in them comes from elsewhere.
