# Decor assets (real furniture)

Licence rule: **CC0 or CC BY only.** Every model is listed in `src/data/decorCredits.json` with author, source, licence, and what was changed.

Optimise with:

```
npx @gltf-transform/cli@4.5.1 optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify-error 0.002
```

Use `--texture-size 512` (or 256) for small pieces. Do not commit Draco or KTX2.

## Step 1 — parlour twelve (shipped)

| Kind | File | Source | Licence | Notes |
| --- | --- | --- | --- | --- |
| `sofa_emerald` / `sectional_sofa` | `sofa_02.glb` | [Poly Haven sofa_02](https://polyhaven.com/a/sofa_02) | CC0 | Shared GLB; colour via fabric tint |
| `armchair` | `armchair_01.glb` | [ArmChair_01](https://polyhaven.com/a/ArmChair_01) | CC0 | |
| `coffee_table` | `coffee_table_01.glb` | [modern_coffee_table_01](https://polyhaven.com/a/modern_coffee_table_01) | CC0 | |
| `tv_75` | `television_01.glb` | [Television_01](https://polyhaven.com/a/Television_01) | CC0 | |
| `potted_plant` | `potted_plant_01.glb` | [potted_plant_01](https://polyhaven.com/a/potted_plant_01) | CC0 | Heavy simplify for phone tris |
| `bookshelf` | `bookshelf_worn.glb` | [wooden_bookshelf_worn](https://polyhaven.com/a/wooden_bookshelf_worn) | CC0 | |
| `wall_mirror` | `ornate_mirror_01.glb` | [ornate_mirror_01](https://polyhaven.com/a/ornate_mirror_01) | CC0 | Wall |
| `wall_clock` | `wall_clock.glb` | [wall_clock](https://polyhaven.com/a/wall_clock) | CC0 | Wall |
| `crystal_chandelier` | `chandelier_01.glb` | [Chandelier_01](https://polyhaven.com/a/Chandelier_01) | CC0 | Ceiling |
| `ottoman` | `ottoman_01.glb` | [Ottoman_01](https://polyhaven.com/a/Ottoman_01) | CC0 | |
| `floor_lamp` | `desk_lamp_arm_01.glb` | [desk_lamp_arm_01](https://polyhaven.com/a/desk_lamp_arm_01) | CC0 | Scaled as floor lamp |
| `wall_art` | `picture_frame_01.glb` | [fancy_picture_frame_01](https://polyhaven.com/a/fancy_picture_frame_01) | CC0 | Wall |

Fetch script: `tools/decor/fetch-parlour12.mjs`.

## Step 2 — room materials (in progress)

| Surface | Files | Source | Licence |
| --- | --- | --- | --- |
| Wood floor | `wood_floor_{diff,nor,rough}.webp` | [wood_floor](https://polyhaven.com/a/wood_floor) | CC0 |
| Herringbone | `herringbone_{diff,nor,rough}.webp` | [herringbone_parquet](https://polyhaven.com/a/herringbone_parquet) | CC0 |
| Marble | `marble_{diff,nor,rough}.webp` | [marble_01](https://polyhaven.com/a/marble_01) | CC0 |
| Wall plaster | `plaster_{diff,nor,rough}.webp` | [painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall) | CC0 |

Loader: `src/housing/real/RoomMaterials.ts` (shared TextureLoader, applied from `ResidentialInterior.dressFloor` / `dressWalls`).

| Env | File | Source | Licence |
| --- | --- | --- | --- |
| Interior HDRI | `anniversary_lounge_1k.hdr` | [anniversary_lounge](https://polyhaven.com/a/anniversary_lounge) | CC0 |

Loader: `src/housing/real/InteriorEnv.ts` (RGBE → PMREM once on first home entry).

## Still to do

Lamp wall-glow polish (F), fuller catalogue audit (B), 40+ new pieces (C), outdoor compound, proof suites — see `docs/CURSOR_PROMPT_HOMES.md`.
