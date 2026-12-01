# Real homes — progress report

Date: 1 December 2026 (Africa/Lagos). Branch: `cursor/real-homes`.

## Verdict

**A + B + C + D pushed with photographs. Method kept. Not Done. Not merged.**

Kept: sectional, rug, lounge chairs, dining chairs, layout, honesty.

## A — Mansion parlour (this push)

### Exposure (measured on canvas)

Target: &lt;2% pixels above 245; day mean 110–160; night mean 45–90.

| Shot | Mean | Hot % | Pass? |
| --- | ---: | ---: | --- |
| cornerA-day | 116 | 0.0 | day mean ✓ hot ✓ |
| cornerA-night | 80 | 0.0 | night mean ✓ hot ✓ |
| cornerB-day | 120 | 0.3 | day mean ✓ hot ✓ |
| cornerB-night | 77 | 0.0 | night mean ✓ hot ✓ |

Root cause of prior blowout: `SkyEnvironmentManager` with `indoors=true` forced hemi ≥ 1.55 and exposure ≥ 1.08 every frame. Evidence capture now freezes sky update and keeps modest hemi/sun/ACES.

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

**C pushed with photographs. Palettes distinct in metadata. Not Done. Not merged.**

Each non-mansion class now paints its own wall / floor / ceiling / curtain mood. Estate mansion modules gated to villa only (penthouse no longer inherits greige parlour). Camera framing for small homes still weak: some shots clip into walls; larger shared shell often fills the frame.

### Palette applied (from capture meta)

| Home | Plan | Standard | Wall hex | Floor style |
| --- | --- | --- | --- | --- |
| selfcontain | self-contain:1 | basic | `0xf1dfb8` cream | terrazzo |
| flat2 | flat:2 | basic | `0xe8dcc8` sand | parquet_wood |
| duplex4 | house:4:c:2s | comfortable | `0xe5d5c5` clay cream | chevron_oak |
| penthouse | flat:3 | luxury | `0xe7e2db` cool stone | calacatta_gold |

### Exposure (honest)

Hot% all ≤ 0.7. Means often outside 110–160 / 45–90 (shared shell + day sky still bright; selfcontain A day mean 47 = camera in wall).

### Photograph honesty

| Home | Shows | Faults |
| --- | --- | --- |
| selfcontain | Cream + terrazzo in meta; corner B open room with modest pieces | Corner A clipped into wall; not yet a tight modest room read |
| flat2 | Sand walls + parquet; furnished parlour | Still reads oversized; day over-bright |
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
