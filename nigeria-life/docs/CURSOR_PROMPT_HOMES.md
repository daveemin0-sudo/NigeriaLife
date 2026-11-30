# Task: real homes, with real furniture

You are building the insides of the homes in Nigeria Life (Three.js, TypeScript, Vite, folder `nigeria-life/`).

Base: `feature/airport-real` (latest). Work on a new branch, `cursor/real-homes`. Push only that branch. Do not merge, deploy, or push any other branch.

Read this whole file before writing code. Where it says MUST, work that does not do it is rejected.

## 1. The problem

Our furniture is drawn in code, out of `BoxGeometry`, `CylinderGeometry` and the building kit. It looks like boxes, however many boxes are used. The competition's houses have real furniture: veined marble, coffered ceilings, mouldings, columns, pendants, black-framed glass, a boutique dressing room, a fireplace, a TV wall, a pool deck, a fountain.

**You MUST NOT model furniture in code.** If you catch yourself writing `new THREE.BoxGeometry` for a sofa, chair, bed, table, lamp, cabinet, vase, plant, appliance, shoe, bag or bath, stop: go and get a real model (section 3). Code geometry is allowed only for the building itself (walls, floors, ceilings, mouldings, glass panes, steps, pool water, lit strips), and that must carry real materials (section 4).

"I could not find one" is not an answer. Section 3 gives five sources that were checked on 30 November 2026 and work without an account. Try every source, with at least five different search words, before you report a piece as not found. Report it by name. Never fill the gap with boxes, and never reuse another piece's shape under a new name.

## 2. What you own and what you must not touch

You own:
- `src/housing/FurnitureModels.ts`, `MoreFurniture.ts`, `FineFurniture.ts`, `CatalogueExtras.ts`, `HouseDecorationSystem.ts`, `HomePlan.ts`, `HomeStandard.ts`, `Garden.ts`
- `src/interiors/home/*`, `src/interiors/templates/ResidentialInterior.ts`
- `src/realestate/Compound.ts`, for garden, pool deck, fountain and outdoor furniture only
- New: `src/housing/real/*`, `public/models/decor/*`, `public/textures/decor/*`, `tools/decor/*`, `docs/ASSETS_DECOR.md`, `src/data/decorCredits.json`, `tests/e2e/realhomes.mjs`

You must not touch (someone else is working there now, or it is closed):
- Cars, vehicles, traffic, rides, racing, garages, showrooms, autopilot, aircraft, airports, quests and stories
- `src/assets/AssetManager.ts` (use it; do not change it)
- `src/graphics/people/*`, clothing, the Boutique app, NPC behaviour
- `src/game/EnterHere.ts`, `src/interiors/places/*`, `src/world/kit/ArchKit.ts`, `RoomCutaway.ts`
- `package.json` and the lock file (run tools with `npx`, see section 5)

Do not change prices the player has already paid, saved item ids, or the save format. A piece a player owns today must still be in their house, in the same place, with the new look.

## 3. Where the models come from

Licence rule: **CC0 or CC BY (Attribution) only.** Not NC, not ND, not SA, not "Standard", not "Editorial", not "unknown". Check each model's own licence on its own page or API record, and write it down before you download.

**Reject any model taken from another game.** Read its description and tags. Reject it if they mention a game (GTA, Forza, NFS, The Sims, Cyberpunk, Fortnite, CarX, Minecraft, "ripped", "extracted", "ported", "mod"), or if it copies another game's furniture. Do not copy the competition's rooms, names or layouts. Our homes are our own designs.

1. **Poly Haven**: CC0, 522 models, best quality, start here.
   - List: `https://api.polyhaven.com/assets?t=models`
   - Files: `https://api.polyhaven.com/files/<id>`, then `gltf["1k"].gltf.url`, plus every entry of `gltf["1k"].gltf.include`, saved at the same relative paths.
   - Known good ids: `sofa_02 sofa_03 Sofa_01 ArmChair_01 modern_arm_chair_01 mid_century_lounge_chair Ottoman_01 GreenChair_01 chinese_sofa chinese_armchair vintage_day_bed GothicBed_01 ClassicNightstand_01 ClassicConsole_01 GothicCommode_01 GothicCabinet_01 chinese_cabinet modern_wooden_cabinet drawer_cabinet vintage_cabinet_01 wooden_display_shelves_01 wooden_bookshelf_worn decorative_book_set_01 book_encyclopedia_set_01 modern_coffee_table_01 modern_coffee_table_02 CoffeeTable_01 coffee_table_round_01 side_table_01 side_table_tall_01 dining_table dining_chair_02 gallinera_table gallinera_chair bar_chair_round_01 Chandelier_01 Chandelier_02 Chandelier_03 lantern_chandelier_01 chinese_chandelier modern_ceiling_lamp_01 caged_hanging_light ceiling_fan desk_lamp_arm_01 industrial_wall_sconce ornate_mirror_01 fancy_picture_frame_01 hanging_picture_frame_01 standing_picture_frame_01 marble_bust_01 horse_statue_01 brass_vase_01 brass_vase_03 ceramic_vase_01 ceramic_vase_03 antique_ceramic_vase_01 potted_plant_01 potted_plant_02 pachira_aquatica_01 calathea_orbifolia_01 anthurium_botany_01 planter_box_01 throw_pillows_01 tea_set_01 wine_bottles_01 chess_set mantel_clock_01 wall_clock vintage_grandfather_clock_01 Television_01 television_02 electric_stove vintage_microwave vintage_electric_kettle classic_laptop outdoor_table_chair_set_01 stone_fire_pit scandinavian_masonry_heater vintage_suitcase security_camera_01`
2. **Amazon Berkeley Objects**: CC BY 4.0, about 7,950 real modern products. Use it for modern sofas, beds, lamps, rugs, stools, desks, shelves, shoes and bags.
   - Index: `https://amazon-berkeley-objects.s3.amazonaws.com/3dmodels/metadata/3dmodels.csv.gz` (id, path, faces, size)
   - Product names, types and colours: `https://amazon-berkeley-objects.s3.amazonaws.com/listings/metadata/listings_0.json.gz` (and the other `listings_*.json.gz`), joined on `3dmodel_id`
   - File: `https://amazon-berkeley-objects.s3.amazonaws.com/3dmodels/original/<path>`
   - Choose by `product_type` (SOFA, CHAIR, BED, TABLE, LAMP, LIGHT_FIXTURE, RUG, SHELF, DESK, STOOL, CABINET, OTTOMAN, MIRROR, VASE, PLANTER, SHOES, HANDBAG). Do not show the maker's brand name in the game.
3. **Objaverse on Hugging Face**: direct GLB files of Sketchfab models. For what the first two lack: bathtub, toilet, shower, fireplace, fountain, boutique shelves, jewellery case, treadmill, pool table, piano, swimming pool lounger, umbrella, kitchen island, range hood.
   - Search: `https://api.sketchfab.com/v3/search?type=models&downloadable=true&sort_by=-likeCount&count=24&q=<words>`
   - Licence, author, description, tags: `https://api.sketchfab.com/v3/models/<uid>`. Accept only `CC Attribution` or `CC0 Public Domain`.
   - Path list: `https://huggingface.co/datasets/allenai/objaverse/resolve/main/object-paths.json.gz`
   - File: `https://huggingface.co/datasets/allenai/objaverse/resolve/main/<path from that list>`
   - If the uid is not in the list, choose another model.
4. **Khronos glTF Sample Assets**: `https://github.com/KhronosGroup/glTF-Sample-Assets`. Check the licence of each model (`GlamVelvetSofa`, `SheenChair`, the lamps).
5. **Materials**: Poly Haven textures (`https://api.polyhaven.com/assets?t=textures`) and ambientCG (`https://ambientcg.com`), both CC0. Poly Haven ids to start from: `marble_01 marble_tiles marble_mosaic_tiles granite_tile terrazzo_tiles herringbone_parquet diagonal_parquet rectangular_parquet wood_floor wood_floor_deck laminate_floor velour_velvet quatrefoil_jacquard_fabric brown_leather leather_white white_plaster_02 painted_plaster_wall`. Use ambientCG `Marble*` for veined white, black and green marble.

## 4. What to build

**A. The loader.** `src/housing/real/RealFurniture.ts`: a table from each furniture kind to its GLB, real size in metres, turn, floor offset, seat height and sit spots. `buildFurniture()` keeps its signature. It returns a group at once, puts in the real model when it has loaded, and shows a plain soft shadow while loading, never a box. Models load only when a room needs them, once each, with shared geometry and materials. Every copy of a piece in one room is an instance or a clone that shares geometry. Colours in the catalogue change the fabric material only.

**B. Every piece in the catalogue gets its own real model.** Audit all kinds in `FURNITURE`, `MORE_KINDS` and `EXTRA_ITEMS`, and list them in `docs/ASSETS_DECOR.md`. These are known to borrow another piece's shape today, and each MUST get its own: `blender_toaster`, `bathroom_vanity`, `towel_rack`, `ergonomic_chair`, `crystal_chandelier`, `curtains_velvet`, `pool_lounger`, `outdoor_fountain`, `wine_wall`, `massage_chair`, `walkin_closet`, `kitchen_island`, `rain_shower`, `creator_ringlight`, `home_cinema`. Leave `private_helicopter` alone: it is being done elsewhere.

**C. New pieces, at least 40**, in the catalogue with fair naira prices: pendants and ring chandeliers, recessed downlights, LED strips, wall sconces, columns, ceiling mouldings, coffered ceiling, ceiling rose, wall panelling, arches, black-framed glass partition and glass double doors, marble floors (white, black, green, beige), herringbone floor, big rugs, curtains with folds, fireplace, TV wall with shelves and a lit edge, study desk with hutch, boutique shelves, shoe wall, bag shelf, jewellery case, hat stand, dressing island, full-length mirror, pampas and palm vases, sculptures, grand piano, bar with stools, wine cabinet, kitchen island with stools, range hood, oven tower, double basin, freestanding bath, glass shower, pool deck, loungers, umbrella, outdoor sofa set, fire pit, fountain with water that falls.

**D. Rooms, not shells.** Every home from self-contain to mansion MUST have a real ceiling when seen from inside, skirting, cornice, door frames, window frames with curtains, floor and wall materials with normal and roughness maps at real scale (tile about 0.6 to 1.2 m, plank about 0.15 m wide), and warm lights that really light the room. No flat single-colour wall or floor is left in any home. A modest home must look modest and cared for, not empty: a real bed, wardrobe, fan, plastic chair, gas cooker, water drum. A mansion must look like one.

**E. Five finished show homes**, one per class: self-contain, 2-bedroom flat, 4-bedroom duplex, penthouse, estate mansion with compound. Each room is fully furnished on first entry, in our own Nigerian taste: wide parlours with family photographs, aso-oke and adire fabrics, carved wood, big dining table, generator and inverter where a Lagos home has one.

**F. Light.** Use an environment map for reflections (Poly Haven interior HDRI, 1k, pre-filtered once and shared) so marble, glass, brass and leather read as what they are. Lamps that are on glow and light the wall near them. Night in a room must never be too dark to see.

## 5. Making it run on phones

Every model goes through this, and only the output is committed:

```
npx @gltf-transform/cli@4.5.1 optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify-error 0.002
```

This was tried on 30 November: Poly Haven `sofa_02` came out at 161 KB. Use `--texture-size 512` for small pieces. Check the result by eye, and raise the quality if it has gone lumpy. `AssetManager` already reads meshopt. Do not use Draco or KTX2.

Limits:
- One piece: 6,000 triangles and 250 KB (hero pieces such as a sectional sofa, piano or chandelier: 15,000 and 450 KB). Small things: 1,500 and 80 KB.
- A whole room in view: at most 250,000 triangles and 150 draw calls on a phone, at most 24 MB of decor textures in memory.
- All of `public/models/decor` and `public/textures/decor` together: at most 45 MB. The first load of the game must not grow by more than 50 KB.
- At most 4 real lights cast in any room. The rest are emissive or baked. Shadows from one light only.
- It must run on an Intel HD 620 laptop and on weak Android phones, from 316 px wide. Leaving a home must free what it loaded.

## 6. Use must be right

- Sitting goes through the rules in `src/graphics/people/SitFit.ts`: the body's root is at the middle of the seat, the pose height is the top of the cushion. Measure the cushion top of each model and write it in the table. Nobody floats, sinks, sits on an arm or faces the back.
- Lying down: head on the pillow, body on top of the mattress, the duvet over the body.
- What works today must work after: cook, fridge, bath, toilet, sleep, watch TV, fan, light switch, generator, wardrobe, dining for guests. The new models take the same uses. New uses to add: fireplace lit and put out, curtains opened and closed, piano played, bath filled with the player in it, lounger lain on, jewellery and shoes looked at.
- Every piece stands on the floor (no gaps, no sinking), does not go through walls or other pieces, and people cannot walk through it.
- Placing, turning, moving and selling furniture must work by touch and by mouse, with a true outline, and must say why a spot is refused.

## 7. Proof

Before you say you are done:
1. `npx tsc --noEmit` is clean, and `npm run build` passes.
2. These suites pass: `furnish home homedetail homelayout homeplans insideview ownhomes home_seats sitfit seats fridge cookhome duplex compound enterhere perfbudget phonefit laptopperf`. Run one at a time.
3. New suite `tests/e2e/realhomes.mjs` proves: every catalogue kind has its own GLB (no two kinds share one unless they differ only in colour), each loads, its size is within 5% of the table, its lowest point is within 2 cm of the floor, every sit spot's height is within 3 cm of the mesh below it, no home floor, wall or ceiling has a material without a map, and the limits in section 5 hold.
4. Photographs in `docs/evidence/real-homes/`: every room of the five show homes, by day and by night, at 1280x760 and at 360x780, plus one close photograph of every catalogue piece on a plain floor. Look at every photograph yourself. Any that still reads as boxes is not done.
5. `docs/ASSETS_DECOR.md` and `src/data/decorCredits.json`: for every model and texture, its name, author, source link, licence, and what was changed. Credits for CC BY work are shown in the game's settings under "Credits".
6. A report: what is done, what is not done and why, numbers (pieces, MB, triangles, draw calls, frame rate), and the test output as it was. Do not write "complete" over something that is not.

## 8. It is rejected if

- any furniture is made of code shapes, or one model is sold under several names;
- any model has no recorded licence, has a licence other than CC0 or CC BY, or comes from another game;
- a room has a flat plain floor or wall, or no ceiling from inside;
- somebody floats, sinks, or sits facing the wrong way;
- it breaks a save, a price, a test or the phone layout;
- it touches a file in the "must not touch" list;
- the report claims something the photographs do not show.

## 9. Order

Start now and push after each step, so the work can be reviewed as it goes.
1. Loader (A), licences file, and one finished parlour with 12 real pieces. Push, with photographs. **This first push is the test of the method: make it excellent.**
2. Rooms and light (D, F), then the five show homes (E).
3. The rest of the catalogue (B), then the new pieces (C).
4. The estate's outside: pool deck, fountain, outdoor sets.
5. Proof (section 7).

Do not stop to ask between steps. Do not add work that is not on this list.
