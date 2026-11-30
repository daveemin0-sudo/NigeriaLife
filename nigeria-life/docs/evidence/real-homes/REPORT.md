# Real homes — progress report

Date: 30 November 2026 (Africa/Lagos). Branch: `cursor/real-homes`. Base: `feature/airport-real`.

## Done

| Step | Status |
| --- | --- |
| 1 Loader + 12 parlour + photos | Done |
| 2 Rooms/light + five show homes | Done |
| 3 Catalogue B (unique GLBs) + C (40+ new pieces) | Done |
| 4 Estate outdoor pool / fountain / sets | Done |
| 5 Proof suite + photos | Mostly done — see open items |

## Numbers

- Decor GLBs: ~98
- Credits entries: 103
- `models/decor` + `textures/decor`: ~11 MB (cap 45 MB)
- `npx tsc --noEmit`: clean
- `furnish` e2e: **20/20** (TV screen sync before GLB load)
- `realhomes` e2e: **332+** checks
- Piece close-ups: re-captured with world-bbox framing
- Show homes: day/night × desk/phone for five classes

## Modest essentials (this push)

| Kind | GLB | Licence |
| --- | --- | --- |
| `standing_fan` / Lontor | `standing_fan.glb` (Pedestal Fan, Ahmed Emara) | CC BY |
| `drum_bucket` / water drum | `water_drum.glb` (Plastic barrel, BlackMike) | CC BY |
| `double_door_fridge` | `fridge.glb` (Retro Fridge, dylanheyes) | CC BY |
| `kitchen_island` | replaced with Kitchen isle with pan | CC BY |
| `rain_shower` | replaced with Shower Cabin | CC BY |

`fitModel` now uses mesh-only bounds and height-match when Sketchfab AABBs are absurdly long.

## Suites

| Suite | Result |
| --- | --- |
| furnish | 20/20 pass |
| realhomes | pass |
| home / sitfit / ownhomes / fridge / cookhome / duplex / enterhere | pass (prior run) |
| compound | fail on Linux: suite writes screenshots to a Windows path — env issue |

## Not done / why

1. Some legacy built-ins in `ResidentialInterior` (code tub/WC/mattresses for cutaway) still exist beside catalogue starters — show-home photos use real starters + show parlour; full purge of every code prop is incomplete.
2. New uses (fireplace light, curtains open/close, piano play, bath fill) not fully wired.
3. Full §7.2 suite list not every name re-run in one go this session.
4. Kitchen island source mesh is elongated; height-fit keeps it visible but proportions are long.

## Licence

CC0 (Poly Haven) and CC BY (Objaverse/Sketchfab) only. See `src/data/decorCredits.json`.
