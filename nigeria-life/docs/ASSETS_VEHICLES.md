# Vehicle models

The list, with authors, links and licences, ships with the game: `public/models/vehicles/CREDITS.txt`.
All were downloaded on 30 November 2026 from the Objaverse copies on Hugging Face, with licences read
from each model's Sketchfab record. Models stating they came from another game were turned down.

`tools/vehicles/build_cars.mjs` makes the game's files from the downloads; `tools/vehicles/cars.mjs` holds
the settings. `src/world/vehicles/RealCars.ts` puts a model on a car in place of the body kit's shape.

Provenance not stated by the author (licence stated, how it was made is not): Lamborghini Aventador (Hackpur).

The keke and the okada are made for the game: `tools/vehicles/keke.mjs`, `tools/vehicles/okada.mjs`. The tool also
makes light `.far.glb` models for traffic and car parks, which need a cleaner reduction before use.
