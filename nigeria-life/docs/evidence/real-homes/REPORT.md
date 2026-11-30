# Real homes — progress report

Date: 30 November 2026 (Africa/Lagos). Branch: `cursor/mansion-parlour-0f99` (off `cursor/real-homes`).

## This push — mansion parlour only

| Item | Status |
| --- | --- |
| Luxury mansion parlour module (`MansionParlour.ts`) | Done — architecture shell + **52** real GLB placements |
| Wire luxury homes to show mansion parlour (hide code living kits) | Done |
| Modern flat TV (`television_02.glb`, non-uniform scale) | Done |
| Revert forbidden `World.ts` / `InteriorManager.ts` | Done (restored to `feature/airport-real`) |
| HDRI via `Game.renderer` from ResidentialInterior | Done (World.ts untouched) |
| Evidence photos (banana island villa) | Written — see paths |

## What the photos show

Shot from **inside** `prop_banana_island_villa` with cutaway detached and eye-height lock (~1.6 m):

| File | Content |
| --- | --- |
| `mansion-parlour-cornerA-day.png` | Corner A, 14:00 — seating facing TV feature wall |
| `mansion-parlour-cornerA-night.png` | Corner A, 21:30 |
| `mansion-parlour-cornerB-day.png` | Corner B (opposite), day — dining / glass / windows |
| `mansion-parlour-cornerB-night.png` | Corner B, night |
| `mansion-parlour-sheet.png` | 2×2 composite of the four |

Visible in shots: glass dining partition, marble-ish feature wall behind TV, modern flat panel on media unit, bookshelves / wine wall with bottles & bust, sectional + chairs + pillows, dining chairs, curtains at openings, chandelier, red seating rug. Residential plan walls / exterior still frame the module (warm-white paint applied; some exterior colour may still read through window openings).

## Not done (honest)

- Other home classes (self-contain, room & parlour, flat, duplex, penthouse) — **not** rebuilt
- New furniture uses (fireplace light, curtains open/close, piano, bath fill) — **not** wired
- Full §7.2 proof suite for every home class — **not** claimed
- Rooms/light “D” for every show home — **not** Done; only luxury parlour showcase
- Perfect isolation from all residential plan dressing / exterior colour through openings — incomplete
- HUD fully gone in every evidence frame — capture removes `#hud-overlay`; re-check if a frame still shows chrome

## Numbers (this module)

- Mansion parlour GLB placements: **52** (`mansionParlourPieceCount()`)
- `npx tsc --noEmit`: clean
- Forbidden files restored: `World.ts`, `InteriorManager.ts`

## Licence

CC0 (Poly Haven) and CC BY (Objaverse/Sketchfab) only. TV: Poly Haven `television_02` (CC0). See `src/data/decorCredits.json`.
