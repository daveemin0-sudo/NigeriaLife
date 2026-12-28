# The real Broad Street

`public/models/street/` is built here: Broad Street from the bank to the barber's (z -47 to 43), as real as a phone can carry. The game code is `src/world/street/real/`.

- **What it is made of:** photographs of paving, plaster, concrete, roofing and shutters, and scans of chairs, tyres, a gate and tree leaves, all CC0 (`public/models/street/CREDITS.txt`, `sources.tsv`). The buildings are ours: `broad.mjs` puts them where the game's doors, stairs, stalls and lamps already stand, so nothing anybody does there changes.
- **Why it is cheap:** the whole street is 9 meshes and about 130,000 triangles. Every wall, roof and road shares one material; which photo a corner wears, the colour it is painted and how open it is to the sky are written on the corners. A phone draws it in about 10 calls where the old street took hundreds.
- **Light:** how open each corner is to the sky is worked out beforehand (`make.mjs`). The sun's shade is one depth picture drawn from the sun, and again only when the sun has moved about a degree.

## The rest of Lagos

- **Buildings:** `blocks.mjs` makes seventeen of them (houses, shops and offices, towers) at the plot sizes the game lays out, from the same parts and photographs. `RealBlocks.ts` stands them where `CityFabric` put its plain ones: the full shape within 42 m on a phone (85 m otherwise), a simple one beyond, two draws in all.
- **Ikoyi, Banana Island, Victoria Island, Eko Atlantic:** `smart.mjs` names twelve offices and flats with every side finished (glass, balconies, rounded corners, roof gardens), built by `fine.mjs`; `villas.mjs` has the six big houses behind the walls. `World` says where they are wanted (`smart`), and an office with a name over its door (`Body.named`) gets one anywhere, with no shop boards on it.
- **Ground:** `RealGround.ts` lays roads, kerbs and pavements over what `CityFabric` and `Roads` measured out, as one mesh.
- **Everything built by hand** (banks, shops, landmarks, stalls) keeps its shape: `Wear.ts` puts the photographs on its materials, chosen by the way a surface faces, its colour and how shiny it is.
- **Trees:** a coconut palm, and a shade tree from the scan, take the place of the drawn ones (`userData.trees` on the group says where).
- **The long road** (`LongRoad.ts`, `world/expressway/`): tarmac, kerbs and pavements are laid a hundred metres at a time as the road is built. Its ordinary buildings and the streets behind it (`BackLand.ts`) stand with the city's in `RealBlocks`. A place that is an ordinary building says so with `Builder.body` (`Facades.block`) and a real one stands there; the rest are shaped in `PlaceParts.ts` and wear the photographs. All of it follows `layout.ts`: move a place there and its building, ground and neighbours go along.
- **Shade:** the depth picture goes along with the player (`StreetSun.widen`).

To build again:

```
npm init -y && npm pkg set type=module
npm install three@0.186.1 three-mesh-bvh meshoptimizer sharp @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4
bash fetch.sh
node layers.mjs && node atlas.mjs && node leaves.mjs && node things.mjs && node sky.mjs k2
node make.mjs            # into ./out
node blocks.mjs && node make-blocks.mjs   # the rest of Lagos
node far-trees.mjs out/blocks.glb out/blocks.glb   # light tree shapes for far off
cp out/{broad.glb,blocks.glb,colour.webp,surface.webp,mask.webp,signs.webp,things.webp,sky.webp} ../../public/models/street/
cp out/{solid,blocks}.json ../../src/world/street/real/
```

Then raise `CACHE` in `public/sw.js`. If something is moved, run the `realstreet` suite: it checks that the doors are clear and that people can still walk the pavements.

The layer numbers in `StreetSurfaces.ts` (`GLASS`, `GLASS_WALL`) follow the order of `LAYERS` in `layers.mjs`.

`shops.mjs` draws the shops' boards, hanging signs and painted walls of the long road (made-up names, no real company's), stained from the ambientCG photograph `Leaking005` (CC0): run it where `fetch.sh` put the photographs, `node shops.mjs <folder>`, then `shops.webp` goes to `public/textures/street/` and `shops.json` (where each one is on the sheet) to `src/world/street/real/`, hung by `ShopBoards.ts`.

`skyline.mjs` photographs the game's own Lagos from the side for the city on the horizon (`public/textures/street/skyline.webp`, drawn by `src/world/expressway/Skyline.ts`): serve a build, then `CHROME_PATH=... SHARP_FROM=<folder with sharp>/x.js node tools/street/skyline.mjs <url> public/textures/street/skyline.webp`. Run it again when the buildings change.
