# The real Broad Street

`public/models/street/` is built here: Broad Street from the bank to the barber's (z -47 to 43), as real as a phone can carry. The game code is `src/world/street/real/`.

- **What it is made of:** photographs of paving, plaster, concrete, roofing and shutters, and scans of chairs, tyres, a gate and tree leaves, all CC0 (`public/models/street/CREDITS.txt`, `sources.tsv`). The buildings are ours: `broad.mjs` puts them where the game's doors, stairs, stalls and lamps already stand, so nothing anybody does there changes.
- **Why it is cheap:** the whole street is 9 meshes and about 130,000 triangles. Every wall, roof and road shares one material; which photo a corner wears, the colour it is painted and how open it is to the sky are written on the corners. A phone draws it in about 10 calls where the old street took hundreds.
- **Light:** how open each corner is to the sky is worked out beforehand (`make.mjs`). The sun's shade is one depth picture drawn from the sun, and again only when the sun has moved about a degree.

To build again:

```
npm init -y && npm pkg set type=module
npm install three@0.186.1 three-mesh-bvh meshoptimizer sharp @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4
bash fetch.sh
node layers.mjs && node atlas.mjs && node leaves.mjs && node things.mjs && node sky.mjs k2
node make.mjs            # into ./out
cp out/{broad.glb,colour.webp,surface.webp,mask.webp,signs.webp,things.webp,sky.webp} ../../public/models/street/
cp out/solid.json ../../src/world/street/real/
```

Then raise `CACHE` in `public/sw.js`. If something is moved, run the `realstreet` suite: it checks that the doors are clear and that people can still walk the pavements.

The layer numbers in `StreetSurfaces.ts` (`GLASS`, `GLASS_WALL`) follow the order of `LAYERS` in `layers.mjs`.
