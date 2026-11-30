# Real homes — progress report

Date: 30 November 2026 (Africa/Lagos). Branch: `cursor/real-homes`. Rebased on `origin/feature/airport-real`.

## Verdict

**Better than `79d66de`. Not accepted yet.** Same room only. Stop for review.

Kept (as requested): eye-height photos, cream walls, glass partition, chandelier, flat TV, leather dining chairs.

## Checklist vs photographs

| # | Ask | Status |
| --- | --- | --- |
| 1 | Big modern L-sectional ≥2.8 m (ABO Hoffman, name has sectional) | **Done** — `sectional_hoffman.glb` ~3.0×3.1 m. Wooden daybed gone. |
| 2 | Remove (not hide): teal shutters, bars, cream window card, grey cylinder, fan, black wall/skirting boxes, orange desk lamps, wine rack + pale wardrobe by TV, floating teacups | **Mostly done** — HomeDress skipped for luxury; burglar windows not built; scene-graph strip by world position; tea_set GLB removed (code place settings instead); fan/drum left = 0 in capture. |
| 3 | TV wall 4 m: veined marble, TV 1.9 m, media 3 m, lit shelves, LED | **Partial** — unit exists (slab + shelves + LED + 3 m console + flat TV). Veins read faintly; shelves still look like two dark cabinets more than one built marble unit. |
| 4 | Tray ceiling 0.8 m / 0.25 m, cove, crown, 12 downlights; chandelier 1.4 m over rug | **Partial** — tray + cove + 12 spots present; chandelier is `chandelier_02` at 1.4 m spec but still reads as a traditional brass shade ring, a bit small in frame. |
| 5 | Polished white marble 1.2 m tiles, roughness 0.12, dark border | **Partial** — polished reflections + dark border present; tile grid / bold veins still weak under bright fill. |
| 6 | Patterned rug 3×4 m with pile, under seat fronts | **Done** — ABO `parlour_rug.glb` at 4×3 m, non-uniform scale (thin-rug explode bug fixed). Chevron pattern; marble shows around it. |
| 7 | Face TV; sofa 3.2 m; coffee 1.4 m marble/brass; matching armchairs; side tables + real lamps; console/mirror/flowers; two pachira; art; bar; no mismatched chairs | **Mostly done** — layout faces TV; matching `modern_lounge` pair; coffee `coffee_table_01` at 1.4 m; ABO table lamps; pachira; bar on dining wall (not by TV). |
| 8 | Dining 3 m table, laid, pendant, chairs pushed in | **Mostly done** — 3 m table, 6 chairs tight, code place settings, pendant. Table still partly hidden by glass/chairs from corner A. |
| 9 | F2C curtains both sides of each window; sky + garden outside | **Partial** — procedural full-height red panels + sky/garden cards. Curtains can still read narrow from some angles; garden is simplified. |
| 10 | Clean warm white panels + mouldings; two sconces a wall | **Partial** — cream walls, plaster maps cleared on shell; sconces cast pools; panel mouldings still thin. |
| 11 | Night = warm lamps, dim room, dark windows | **Partial** — windows go dark, lamp pool warms, HDRI dimmed. Corner A night still looks too bright (no window in frame; fill/spots wash). |

## What the photographs show

| File | Notes |
| --- | --- |
| `mansion-parlour-cornerA-day.png` | Sectional → TV wall, matching lounges, glass dining, tray/cove, marble floor reflections |
| `mansion-parlour-cornerA-night.png` | Same corner; exterior not in frame — interior still too bright for “night” |
| `mansion-parlour-cornerB-day.png` | Through glass → sofa, curtains, sky/garden |
| `mansion-parlour-cornerB-night.png` | Dark outside; interior still high-key |
| `mansion-parlour-sheet.png` | 2×2 |

## Numbers

- Parlour GLB placements: **47** (+ code curtains / dining setting / tray / TV slab)
- Sofa: ABO Stone & Beam Hoffman sectional (CC BY 4.0)
- TV: `television_02.glb` 1.9 m (`uniform: false`)
- `npx tsc --noEmit`: clean
- Decor size: under 45 MB cap

## Still short of “would live there”

- TV marble unit must read as one 4 m veined slab, not white wall + two cabinets
- Night must feel dim and warm when windows are in frame *and* when they are not
- Tray / mouldings / sconces need more presence
- Curtains need fuller drape at both sides of each opening

## Licence

CC0 (Poly Haven) and CC BY (ABO / Objaverse) only. See `src/data/decorCredits.json`.
