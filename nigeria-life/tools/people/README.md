# The lifelike people

`public/models/people/` is built here from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT licence, Copyright (c) 2020 Microsoft; the notice is in `public/models/people/LICENSE.txt` and must stay there). It is a library of scanned-looking people and motion-captured movements, free to use and change.

All the library's men share one skeleton and all its women another, so any head fits any body. The build cuts each person into a **head** (`m1`, `f3`, ...) and a **body in its clothes** (`m_kaftan`, `f_blouse`, ...), and the game puts them together (`src/graphics/people/real/Cast.ts` says who wears what).

What the build does:

- **Pictures:** skin is repainted to one middle Nigerian brown (the game tints it to each person's tone), everyone's eyes are brown, and cloth that takes a colour is made a light grey with its folds kept (the game tints it, and lays Ankara, stripes or check over it).
- **Shapes:** `near` is the full shape (3,000 to 6,000 triangles a piece), `far` about 1,200 for the whole person. Each point says which part it is: 0 as painted, 1 skin, 2 top, 3 bottom. Weapons are left out.
- **Ours, added here:** the gele, the full-length gown and wrapper skirts, the neck carried down inside the collar, and a few outfits made of one person's top and another's shorts or skirt.
- **Movements** (`moves_m.glb`, `moves_f.glb`): a loop cut from each recording with its seam blended. Driving, reaching, picking up, repairing, falling and creeping are the older Quaternius clips (CC0) turned onto this skeleton.

To build again:

```
npm init -y && npm pkg set type=module
npm install @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp three@0.186.1
bash fetch.sh
node pieces.mjs && node moves.mjs      # into ./out
cp out/*.glb ../../public/models/people/
```

If a walk changes, copy its stride from `out/strides_*.json` to `STRIDE` in `PeopleLibrary.ts`.
