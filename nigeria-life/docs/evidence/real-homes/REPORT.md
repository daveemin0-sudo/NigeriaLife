# Real homes — progress report

Date: 1 December 2026 (Africa/Lagos). Branch: `cursor/real-homes`.

## Verdict

**A pushed. Method kept. Not Done. Not merged.**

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

## B / C / D

Not started in this push. Next: B (rest of mansion rooms).

## Licence

CC0 Poly Haven (incl. suburban_garden, courtyard_night) + ABO CC BY. See `decorCredits.json`.
