# Decor assets (real furniture)

Licence rule: **CC0 or CC BY only.** Every model is listed in `src/data/decorCredits.json` with author, source, licence, and what was changed.

Optimise with:

```
npx @gltf-transform/cli@4.5.1 optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify-error 0.002
```

Use `--texture-size 512` (or 256) for small pieces. Do not commit Draco or KTX2.

## Step 1 — parlour twelve (shipped)

| Kind | File | Source | Licence |
| --- | --- | --- | --- |
| `sofa_emerald` / colour sofas | `sofa_02.glb` | [sofa_02](https://polyhaven.com/a/sofa_02) | CC0 |
| `armchair` | `armchair_01.glb` | [ArmChair_01](https://polyhaven.com/a/ArmChair_01) | CC0 |
| `coffee_table` | `coffee_table_01.glb` | [modern_coffee_table_01](https://polyhaven.com/a/modern_coffee_table_01) | CC0 |
| `tv_*` | `television_01.glb` | [Television_01](https://polyhaven.com/a/Television_01) | CC0 |
| `potted_plant` | `potted_plant_01.glb` | [potted_plant_01](https://polyhaven.com/a/potted_plant_01) | CC0 |
| `bookshelf` | `bookshelf_worn.glb` | [wooden_bookshelf_worn](https://polyhaven.com/a/wooden_bookshelf_worn) | CC0 |
| `wall_mirror` | `ornate_mirror_01.glb` | [ornate_mirror_01](https://polyhaven.com/a/ornate_mirror_01) | CC0 |
| `wall_clock` | `wall_clock.glb` | [wall_clock](https://polyhaven.com/a/wall_clock) | CC0 |
| `crystal_chandelier` | `chandelier_01.glb` | [Chandelier_01](https://polyhaven.com/a/Chandelier_01) | CC0 |
| `ottoman` | `ottoman_01.glb` | [Ottoman_01](https://polyhaven.com/a/Ottoman_01) | CC0 |
| `floor_lamp` | `desk_lamp_arm_01.glb` | [desk_lamp_arm_01](https://polyhaven.com/a/desk_lamp_arm_01) | CC0 |
| `wall_art` | `picture_frame_01.glb` | [fancy_picture_frame_01](https://polyhaven.com/a/fancy_picture_frame_01) | CC0 |

## Step 2 — room materials

| Surface | Files | Source | Licence |
| --- | --- | --- | --- |
| Wood / herringbone / marble / plaster / floor tiles (interior_tiles, Charlotte Baglioni) | `textures/decor/*` | Poly Haven | CC0 |
| Interior HDRI | `anniversary_lounge_1k.hdr` | [anniversary_lounge](https://polyhaven.com/a/anniversary_lounge) | CC0 |

## Step 3 — catalogue (B) must-own unique GLBs

| Kind | File | Licence |
| --- | --- | --- |
| `blender_toaster` | `toaster.glb` | CC BY (Objaverse) |
| `bathroom_vanity` | `bathroom_vanity.glb` | CC BY |
| `towel_rack` | `towel_rack.glb` | CC BY |
| `ergonomic_chair` | `ergonomic_chair.glb` | CC BY |
| `crystal_chandelier` | `chandelier_01.glb` | CC0 |
| `curtains_velvet` | `curtains.glb` | CC BY |
| `pool_lounger` | `pool_lounger.glb` | CC BY |
| `outdoor_fountain` | `fountain.glb` | CC BY |
| `wine_wall` | `display_shelves.glb` | CC0 |
| `massage_chair` | `massage_chair.glb` | CC BY |
| `walkin_closet` | `chinese_cabinet.glb` | CC0 |
| `kitchen_island` | `kitchen_island.glb` | CC BY |
| `rain_shower` | `rain_shower.glb` | CC BY (CAD/tiles stripped) |
| `creator_ringlight` | `ring_light.glb` | CC BY |
| `home_cinema` | `tv_console.glb` | CC0 |

Plus beds, dining, cooker, toilet, bathtub, piano, generator, and **40+ new catalogue kinds** in `src/housing/real/RealCatalogue.ts`. Full list: `src/data/decorCredits.json`.

Fetch scripts: `tools/decor/fetch-parlour12.mjs`, `tools/decor/fetch-catalogue-batch.mjs`.

## Limits (section 5)

`public/models/decor` + `public/textures/decor` together stay under 45 MB (currently ~10.5 MB).

## Modest essentials (step 5)

| Kind | GLB | Licence |
| --- | --- | --- |
| `standing_fan` | `standing_fan.glb` | CC BY (Pedestal Fan) |
| `drum_bucket` | `water_drum.glb` | CC BY (Plastic barrel) |
| `double_door_fridge` | `fridge.glb` | CC BY (Retro Fridge) |
| `kitchen_island` | `kitchen_island.glb` | CC BY (replaced) |
| `rain_shower` | `rain_shower.glb` | CC BY (Shower Cabin) |

Unique beds/mirrors: hotel/presidential/super king/bunk and full-length/smart mirrors each have their own GLB.

## Still open

- Fire/bath photos now show lit hearth + filled tub (stylized glow/plane water); west wall still reads orange
- `parlour_rug.glb` / `sectional_hoffman.glb` above 250 KB phone piece budget
- Phone UI `phonefit` overflows (outside homes file ownership)
