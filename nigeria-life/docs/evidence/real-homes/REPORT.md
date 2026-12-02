# Real homes — progress report

Date: 1 December 2026 (Africa/Lagos). Branch: `cursor/honest-homes-bf8b` (from `cursor/real-homes` @ 544c258 review).

## Verdict

**Honest lighting + parlour push in progress. Not Done. Not merged. Not deployed.**

Kept: sectional, rug, lounge chairs, dining chairs, layout. Captures no longer stage lights.

## 0 / 1 — Honest sky (residence vs bank / airport / school)

`indoor-sky-proof.json` (no light staging — enter, setHour, advance 3s, sample):

| Place | Day hemi | Day exposure | indoorResidence |
| --- | ---: | ---: | --- |
| bank | 1.55 | 1.08 | false |
| airport | 1.55 | 1.08 | false |
| university (school) | 1.55 | 1.08 | false |
| residence | 0.22 | 0.56 | true |
| residence night | 0.05 | 0.34 | true |

Non-residence interiors keep the old ≥1.55 / ≥1.08 floors. Residences use their own day/night hemi/sun/exposure.

## Parlour (honest photographs)

Pieces **44** · shell meshes ~350 · parlour tris ~219k · frame draw calls ~2574 (full scene).

Target: hot% &lt;2; day mean 110–160; night mean 45–90.

| Shot | Mean | Hot % | Pass? |
| --- | ---: | ---: | --- |
| cornerA-day | 157 | 0.4 | day ✓ hot ✓ |
| cornerA-night | 85 | 0.0 | night ✓ hot ✓ |
| cornerB-day | 152 | 1.2 | day ✓ hot ✓ |
| cornerB-night | 82 | 0.0 | night ✓ hot ✓ |

Captures: walk in → setHour → hide UI → place camera → `game.advance` ~3s → shoot. No hemi/sun/exposure/toneMapping/sky.indoors edits in the script.

### Room line (parlour)

`parlour | pieces 44 | tris ~219k (shell) | draws ~2574 (full frame) | day 157/152 | night 85/82`

### Checklist vs honest photographs (not Done)

| Ask | Photo says |
| --- | --- |
| No staged capture lights | Scripts only setHour + advance; sky proof bank/airport/school unchanged |
| Residence own hemi/sun/exposure | Day hemi 0.22 / exp 0.56; night 0.05 / 0.34 |
| MeshStandard walls/floors/furniture | Shells Standard; MeshBasic only fire FX + sky dome |
| Grey contact discs gone | No MeshBasic floor discs in scene graph; Spot pools may still read as soft circles |
| TV gold veins | Visible amber veins on dark slab (corner A) |
| Dining chairs / media lifted | Dark brown leather/wood — not pure black |
| Coffee marble + brass, level | Visible in corner B; brass legs |
| Curtains with folds | Emerald + sheer in corner B; folds still coarse |
| Right wall art / mirror / console | Three landscapes + console in corner A |
| Plants 1.6 m | Placement present; often out of frame |
| Crystal/ring chandelier | Still reads traditional dark multi-tier GLB — weak |
| No hanging panel / black bars | Partition frame remains; skirting greige |

Not Done: chandelier GLB, curtain fold fidelity, plants framing, fireplace unlit in these shots.

## Master bedroom (honest)

`master | pieces 21+duvet/6 pillows | day 110/109 | night 54/51 | hot% 0`

| Shot | Mean | Hot % | Pass? |
| --- | ---: | ---: | --- |
| cornerA-day | 110 | 0 | day ✓ |
| cornerA-night | 54 | 0 | night ✓ |
| cornerB-day | 109 | 0 | day **1 under** |
| cornerB-night | 51 | 0 | night ✓ |

Photo shows king bed + duvet, herringbone wood, curtains, armchairs, plant, sconces, wardrobe wall. Pillow count still reads light in frame (code six + throw set). Not Done to parlour standard.

## Kitchen (honest)

`kitchen | pieces 18 + code cabinets/hob/hood/sink/island | day 135/136 | night 72/70 | hot% 0`

| Shot | Mean | Hot % | Pass? |
| --- | ---: | ---: | --- |
| cornerA-day | 135 | 0 | ✓ |
| cornerA-night | 72 | 0 | ✓ |
| cornerB-day | 136 | 0 | ✓ |
| cornerB-night | 70 | 0 | ✓ |

Cabinets on two walls, stone tops, hob+hood, sink+tap, island, 4 stools, 3 pendants, fridge, oven, worktop appliances. Not Done if photos miss any piece.

## Bathrooms (honest)

`bathroom | pieces 14+tiles/glass | day 151/149 | night 80/80 | hot% 0`  
`ensuite | pieces 12 + glass shower | day 159/158 | night 89/86 | hot% 0`  
`bathroom2 | pieces 14+tiles/glass | day 140/139 | night 72/69` — in band  

Ensuite + bathroom retakes in band. Glass shower (not dark slab).

## Closet / boutique (honest)

`boutique | pieces 20 + wardrobes/clothes/shoes/bags/island | day 147/146 | night 76/75 | hot% 0`

Full-height wardrobes with hanging clothes, shoe wall, bag shelves, island, mirrors, lights. Not Done if garments still read sparse.

## Study (honest)

`study | pieces 16 | day 115/116 | night 54/55 | hot% 0`

Desk, chair, bookshelves, 0.35 m mantel clock on shelf, lamp, rug, two lounges.

## Stairs (honest)

`stairs | pieces 12 | tris ~31k (group) | draws ~598 (sample frame) | day 126/129 | night 68/70 | hot% ≤0.5`

| Shot | Mean | Hot % | Pass? |
| --- | ---: | ---: | --- |
| cornerA-day | 126 | 0 | ✓ |
| cornerA-night | 68 | 0 | ✓ |
| cornerB-day | 129 | 0.5 | ✓ |
| cornerB-night | 70 | 0.3 | ✓ |

Full-height plaster walls + ceiling (no sky/void), marble-mapped treads, red runner pads, wood handrail + balusters, pendant, wall art, sconces, sideboard + vases + plant + rug at foot. Art still reads dark in frame; runner is per-tread pads not a continuous carpet. Not Done to parlour polish.

## Landing (honest)

`landing | pieces 23 | draws ~603 (sample) | day 153/150 | night 83/81 | hot% 0`

| Shot | Mean | Hot % | Pass? |
| --- | ---: | ---: | --- |
| cornerA-day | 153 | 0 | ✓ |
| cornerA-night | 83 | 0 | ✓ |
| cornerB-day | 150 | 0 | ✓ |
| cornerB-night | 81 | 0 | ✓ |

Marble floor, chandelier + pendants, 3 sideboards with vases, 2 armchairs, ottoman, rug, mirror, 3 arts, 4 sconces, 2 potted plants. Stair rail visible into enclosed well. Wall art/panels still weak. Not Done to parlour polish.

## Second bedroom (honest)

`bedroom2 | pieces 24 + duvet/6 pillows | day 119/117 | night 57/55 | hot% 0`

| Shot | Mean | Hot % | Pass? |
| --- | ---: | ---: | --- |
| cornerA-day | 119 | 0 | ✓ |
| cornerA-night | 57 | 0 | ✓ |
| cornerB-day | 117 | 0 | ✓ |
| cornerB-night | 55 | 0 | ✓ |

Sage walls + teal accents (own colours vs master beige). King bed + duvet + 6 pillows, nightstands + lamps, foot bench, rug, wardrobe wall, dresser + mirror, 2 armchairs, curtains, art, pendant, sconces, plant. Herringbone wood floor. Code pillows still read as blocks. Not Done to parlour polish.

### Checklist vs photographs

| # | Ask | Photo says |
| --- | --- | --- |
| 1 | Cut ambient/fill; contact shadows; exposure numbers | Exposure numbers pass. Contact shadows present but soft. |
| 2 | Greige #D8CFC2 + raised panels; walnut feature; tray 0.25 m | Walls read cream/off-white more than greige; walnut flanks visible; tray present but shallow in frame. |
| 3 | Floor marble veins at 5 m, 1.2 m joints, dark border | Veins/joints still faint; border weak. |
| 4 | TV wall 4 m dark marble + gold veins; 3 m media; ~20 props/side | Dark feature + lit open shelves with books visible (esp. night A). Still reads as panel + shelves more than one veined slab. Media unit present. |
| 5 | Curtains 12+ folds, cream/emerald velvet + sheer | Emerald panels present; folds still read flat. No red runner. |
| 6 | Garden/city HDRI day/night behind glass | Exterior visible (suburban/courtyard HDRI); still coarse. |
| 7 | Coffee 1.4 m marble+brass mid-rug; marble/brass sides | Side tables marble-top. Code marble+brass coffee added at z=−2.15 — **not clearly visible in corner A photos yet**. |
| 8 | Three large artworks, 1.2×2 m mirror, console, soft sconce pools | Sparse; sconces cast hot cones. |
| 9 | Plants 1.6 m in pots on floor | Not clearly visible as 1.6 m plants. |
| 10 | Remove black bars / wall speaker / black skirting | Glass frame remains; some black skirting still reads. |
| 11 | Crystal/ring chandelier 1.4 m; 10 chairs; pendant 0.8 m over table | 10 chairs visible. Chandelier still reads traditional dark, not crystal ring. Pendant present. |

### Files touched (A)

- `src/housing/real/MansionParlour.ts` — greige/walnut, dark TV slab, open shelves, velvet folds, HDRI dome, dim lights, contact shadows
- `src/housing/real/RealFurniture.ts` — keep contact shadows; coffee/pachira sizes
- `src/housing/real/RealCatalogue.ts` — crystal ring 1.4 m
- `src/housing/real/InteriorEnv.ts` — lower IBL
- `src/interiors/templates/ResidentialInterior.ts` — greige paint; night env
- `tests/e2e/capture_mansion_parlour.mjs` — exposure metrics; freeze sky update
- `public/textures/decor/suburban_garden_1k.hdr`, `courtyard_night_1k.hdr`
- Evidence PNGs + this report

## B — Rest of mansion (this push)

Date: 1 December 2026 (Africa/Lagos). Photos: `mansion-{room}-corner{A|B}-{day|night}.png` + `mansion-wing-sheet.png`.

### Verdict

**B pushed with photographs. Not Done to parlour standard. Not merged.**

Purple day-floor fault fixed (stock `interior_floor_mesh` + metalness=1 GLBs + HDRI z-fight under SwiftShader). Wing rooms exist as greige/walnut/marble shells + real GLBs. Fidelity still below the finished parlour: curtains often read as panels, some props float, stairs shots see outside void, marble baths overshoot day mean.

### Exposure (canvas, LinearToneMapping + MeshBasic night albedo dim)

Target: hot% ≤ 2; day mean 110–160; night mean 45–90. All hot% ≤ 0.7.

| Room | Day means (A/B) | Night means (A/B) | Notes |
| --- | --- | --- | --- |
| kitchen | 147 / 142 ✓ | 84 / 85 ✓ | Purple gone; island + cabinets + fridge visible |
| study | 122 / 112 ✓ | 79 / 74 ✓ | Desk/chair/shelf; clock floats in A |
| bathroom | 163 / 172 ✗ high | 93 / 95 ✗ high | Vanity/toilet/shower present; marble too bright |
| stairs | 166 / 154 | 121 / 114 ✗ high | Treads+rail visible; A looks into exterior void |
| master | 118 / 108 | 76 / 72 ✓ | Bed/sideboard/mirror; vase floats; B day slightly dim |
| ensuite | 175 / 105 | 96 / 58 | Small room; A day blown, B day dim |
| bedroom2 | 117 / 112 ✓ | 74 / 75 ✓ | Bed + wardrobe readable |
| bathroom2 | 171 / 158 | 95 / 91 ✗ | Same marble bright issue |
| boutique | 133 / 117 ✓ | 81 / 77 ✓ | Shelves + cabinet; shelves empty |
| landing | 159 / 171 | 93 / 96 ✗ | Sparse; B day high |

23 / 40 shots in both mean bands. 40 / 40 hot% pass. 0% deep-purple pixels on wing shots.

### What photographs show / do not show

| Room | Shows | Does not show / faults |
| --- | --- | --- |
| kitchen | Code marble island, walnut feature, cabinets, fridge, stool, tray ceiling line | Corner B sparse; floor veins weak; curtains flat |
| study | Desk, ergonomic chair, bookshelf, wood floor | Floating mantel clock; empty shelves; panels look like blank cards |
| bathrooms | Vanity, WC, shower glass, curtains | Bright marble; bathtub not always in frame; no filled props |
| master / bed2 | Beds, nightstands, wardrobe/closet, sconces | Floating vase; plants weak; not parlour-level dressing |
| boutique | Shelving + ornate cabinet + ottoman | Empty shelves; no boutique merchandise |
| stairs / landing | Stair flight + rail | Stairs A opens to turquoise exterior; landing almost empty |

### Files touched (B)

- `src/housing/real/MansionWing.ts` — new wing module (9 rooms + stairs)
- `src/interiors/templates/ResidentialInterior.ts` — wire wing + night
- `tests/e2e/capture_mansion_wing.mjs` — eye-height day/night evidence
- Evidence PNGs + this report

## C — Show-home palettes (this push)

Date: 1 December 2026 (Africa/Lagos). Photos: `{selfcontain|flat2|duplex4|penthouse}-corner{A|B}-{day|night}.png`.

### Verdict

**C reworked with ShowHomeDress (≥12 real pieces) + honest setHour/advance captures. Not Done. Not merged.**

### Self-contain (honest)

`selfcontain | pieces 14 (dress) + starters | day 153/149 | night 69/76 | hot% 0 | wall cream | floor terrazzo`

Dress + palette applied. Shell still reads oversized vs a tight one-room; curtains sage. Not Done to parlour polish.

### 2-bed flat (honest)

`flat2 | pieces 16 (dress) + starters | day 145/152 | night 66/67 | hot% 0 | wall sand | floor parquet`

Means in band after zeroing invisible mansion-wing lights + night-over-blackout sky. Living dress present. Not Done to parlour polish.

### 4-bed duplex (honest)

`duplex4 | pieces 18 (dress) + starters | day 144/155 | night 64/66 | hot% ≤0.6 | wall clay | floor chevron`

Means in band (shared wing-light + night-sky fix). Indigo curtains, dress present. Not Done to parlour polish.

### Penthouse (honest)

`penthouse | pieces 22 (dress) + starters | day 140/152 | night 66/74 | hot% ≤0.2 | wall cool stone | floor calacatta`

Means in band (shared wing-light + night-sky fix). Luxury dress + ring chandelier. Not Done to parlour polish.

## Room lines (honest photographs — point 6)

| Room | Pieces | Tris / draws | Day A/B | Night A/B |
| --- | ---: | --- | ---: | ---: |
| parlour | 44 | ~219k / ~2574 | 157/152 | 85/82 |
| master | 21+duvet/6pillows | — | 110/109 | 54/51 |
| kitchen | 18+cabinets | — | 135/136 | 72/70 |
| bathroom | 14+tiles | — | 151/149 | 80/80 |
| ensuite | 12+glass | — | 159/158 | 89/86 |
| bathroom2 | 14+tiles | — | 140/139 | 72/69 |
| boutique | 20+build | — | 147/146 | 76/75 |
| study | 16 | — | 115/116 | 54/55 |
| stairs | 12 | ~31k / ~598 | 126/129 | 68/70 |
| landing | 23 | ~603 draws | 153/150 | 83/81 |
| bedroom2 | 24+duvet/6pillows | — | 119/117 | 57/55 |
| selfcontain | 14+starters | — | 153/149 | 69/76 |
| flat2 | 16+starters | — | 145/152 | 66/67 |
| duplex4 | 18+starters | — | 144/155 | 64/66 |
| penthouse | 22+starters | — | 140/152 | 66/74 |

**Not accepted. Not merged. Not deployed.** Parlour kept. Several rooms still miss day/night bands or read weak in photographs.

Each non-mansion class now paints its own wall / floor / ceiling / curtain mood. Estate mansion modules gated to villa only (penthouse no longer inherits greige parlour). Camera framing for small homes still weak: some shots clip into walls; larger shared shell often fills the frame.

### Palette applied (from capture meta)

| Home | Plan | Standard | Wall hex | Floor style |
| --- | --- | --- | --- | --- |
| selfcontain | self-contain:1 | basic | `0xf1dfb8` cream | terrazzo |
| flat2 | flat:2 | basic | `0xd4c4a8` sand | parquet_wood |
| duplex4 | house:4:c:2s | comfortable | `0xe5d5c5` clay cream | chevron_oak |
| penthouse | flat:3 | luxury | `0xe7e2db` cool stone | calacatta_gold |

### Exposure (honest)

Hot% all ≤ 0.7. Show-home means now in 110–160 / 45–90 after wing-light + night-sky fixes (selfcontain / flat2 / duplex4 / penthouse).

### Photograph honesty

| Home | Shows | Faults |
| --- | --- | --- |
| selfcontain | Cream + terrazzo in meta; corner B open room with modest pieces | Corner A clipped into wall; not yet a tight modest room read |
| flat2 | Sand walls + parquet; furnished parlour | Means in band; shell still oversized |
| duplex4 | Clay cream + chevron oak | Same open-plan shell; floating pillow sofa glitch |
| penthouse | Cool stone + calacatta; luxury furniture | Over-bright; not a distinct penthouse shell yet |

### Files touched (C)

- `src/housing/real/ShowHomePalettes.ts` — four palettes + class detection
- `src/interiors/templates/ResidentialInterior.ts` — apply look; mansion gated to villa
- `tests/e2e/capture_show_palettes.mjs` — eye-height evidence
- Evidence PNGs + this report

## D — Uses, no code furniture kits, §7.2, budgets (this push)

Date: 1 December 2026 (Africa/Lagos). Photos: `d-fireplace-lit-{day,night}.png`, `d-parlour-curtains-{day,night}.png`, `d-piano-day.png`, `d-bath-filled-day.png`. Meta: `d-uses-meta.json`, `d-suites-summary.json`, `d-phone-budgets.json`, `d-code-furniture-audit.json`.

### Verdict

**D pushed with photographs and suite numbers. Not Done. Not merged.**

Code sofa/bed/tub/WC/dining kits in `ResidentialInterior` replaced with `buildFurniture` GLBs. Plan fixtures use toilet/vanity/shower/island GLBs. Fire / curtain / bath-fill / piano uses wired (`HomeLiveUses` + furnitureAction + mansion parlour cards). Non-mansion luxury no longer stripped of sofa/fridge by the estate parlour cleaner. First-plan settle no longer relays starters into storage.

### Photograph honesty

| Shot | Shows | Faults |
| --- | --- | --- |
| d-piano-day | Grand piano GLB, emerald fold curtains, tray ceiling, garden through glass | “Played” is use wiring, not a visible animation |
| d-parlour-curtains-* | Parlour shell, piano, sectional, TV wall, dining through glass | Curtains not the main subject in this angle; still somewhat flat |
| d-fireplace-lit-* | Stone surround + glowing yellow-orange firebox (lit). Mantel clock on shelf | Code surround (not a carved marble mantel); west wall still reads orange vs greige; glow is a plane, not flames |
| d-bath-filled-day | Freestanding tub with visible blue water plane; two wood vanities | Bright bathroom; water is a flat plane, not ripples |

Fire and bath are shown in photographs. Not photoreal — do not call the whole of D Done.

### §7.2 suites (one-by-one)

See `d-suites-summary.json`. Highlights: furnish 20/20, home 22/22, sitfit 3/3, seats 5/5, fridge/cookhome/duplex/enterhere pass. **home_seats 7/7** after strip-gate fix. Failures / flakes: homelayout aerial+EIO, compound Windows screenshot path, perfbudget/laptopperf nav/EIO, phonefit nav overflow (phone UI, not owned files). **realhomes 346/348** — only `parlour_rug.glb` and `sectional_hoffman.glb` over 250 KB piece budget.

### Phone budgets

`d-phone-budgets.json`: decor folder **14.01 MB** / 45 MB limit; 104 GLBs. Oversized pieces: parlour_rug ~1.7 MB, sectional_hoffman ~1.9 MB.

### Still open

- Fire/bath shown but stylized (plane glow / flat water); west wall still reads orange
- Oversized rug/sectional for phone piece budget
- Parlour architecture still uses allowed code boxes (tray, coffee marble, dining place-settings, stone fireplace surround) — not catalogue furniture kits
- Do not merge / do not deploy


## Licence

CC0 Poly Haven (incl. suburban_garden, courtyard_night) + ABO CC BY. See `decorCredits.json`.
