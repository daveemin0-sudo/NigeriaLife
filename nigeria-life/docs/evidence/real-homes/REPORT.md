# Real homes — progress report

Date: 30 November 2026 (Africa/Lagos). Branch: `cursor/real-homes`.

## This push — mansion parlour only (stop for review)

| Item | Status |
| --- | --- |
| Luxury mansion parlour module (`MansionParlour.ts`) | Built — architecture shell + **52** real GLB placements |
| Wire luxury homes to mansion parlour; hide code living kits | Wired |
| Modern flat TV (`television_02.glb`, `uniform: false`) | Wired |
| Revert forbidden `World.ts` / `InteriorManager.ts` | Reverted (HDRI via `Game.renderer` in ResidentialInterior instead) |
| Evidence photos (banana island villa, eye height, HUD off) | Written — see below |
| Other homes / rooms | **Not done** — stop after parlour as requested |

## Forbidden files

- `src/world/World.ts` — removed the temporary `renderer` field that was added only for interior HDRI.
- `src/interiors/InteriorManager.ts` — removed InteriorEnv hooks and night ambient bump that were not owned by this task.
- HDRI still applies from `ResidentialInterior.tryApplyInteriorHdri()` using `window.game.renderer`.

## What the photographs show (honest)

Shot inside `prop_banana_island_villa`, cutaway frozen, camera frozen at **1.6 m**, HUD/`#place-card` hidden, canvas pixels only:

| File | What is visible |
| --- | --- |
| `mansion-parlour-cornerA-day.png` | Seating → TV feature wall, glass dining partition, shelves, chandelier |
| `mansion-parlour-cornerA-night.png` | Same corner, night sky hour |
| `mansion-parlour-cornerB-day.png` | Opposite corner through glass → sofa / windows / curtains |
| `mansion-parlour-cornerB-night.png` | Same, night |
| `mansion-parlour-sheet.png` | 2×2 of the four |

**Seen and improved vs rejected review:** eye-height (not dollhouse), HUD off, modern flat TV (not CRT), cream walls (not the shared amber orange), glass partition + dining chairs, curtains at south windows, many real GLBs.

**Still short of the review bar (do not call Done):**
- Tray / coffered ceiling reads weakly (flat white still dominates).
- Feature wall reads as stone tiles more than veined marble.
- Media console under TV is too small for a 1.9 m panel.
- Shelves not densely filled; layout still sparse in places.
- Some non-parlour dressing (teal window panels / balcony) can still appear at the edges of the frame.
- Fireplace lit / curtains interactive / piano / bath fill — **not** wired.
- Other rooms of the mansion, and all other homes — **not** started.

## Numbers

- Parlour GLB placements: **52**
- `npx tsc --noEmit`: clean
- TV asset: `public/models/decor/television_02.glb` (Poly Haven CC0)

## Licence

CC0 (Poly Haven) and CC BY (Objaverse/Sketchfab) only. See `src/data/decorCredits.json`.
