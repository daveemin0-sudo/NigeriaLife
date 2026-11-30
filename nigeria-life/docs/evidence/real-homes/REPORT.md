# Real homes — progress report

Date: 30 November 2026 (Africa/Lagos). Branch: `cursor/real-homes`. Base: `feature/airport-real`.

## Done

| Step | Status |
| --- | --- |
| 1 Loader + 12 parlour + photos | Done |
| 2 Rooms/light + five show homes | Done |
| 3 Catalogue B (must-own unique GLBs) + C (43 new pieces) | Done |
| 4 Estate outdoor pool / fountain / sets | Done |
| 5 Proof suite + full photo set | Partial — `realhomes` suite **320/320 pass**; full photo sweep and other required suites still to run |

## Numbers

- Decor GLBs in `public/models/decor`: ~89
- New catalogue kinds (`RealCatalogue`): 43
- Credits entries: 95
- `models/decor` + `textures/decor`: ~10.5 MB (cap 45 MB)
- `npx tsc --noEmit`: clean after steps 3–4

## Not done / why

1. **Hotel / presidential / bunk beds** still share `bed_gothic` / `bed_frame` as size variants — need more unique bed GLBs before claiming §7.3 uniqueness for every bed kind.
2. **`smart_mirror` and `full_length_mirror`** share `standing_mirror.glb` (size only).
3. **Full evidence photos** (every room day/night at 1280×760 and 360×780, plus every catalogue piece close-up) — partial show-home shots exist from step 2; piece-by-piece close-ups not finished.
4. **Required suites** (`furnish home homedetail … laptopperf`) not all re-run on this branch in this session.
5. **New uses** (fireplace lit, curtains open/close, piano play, bath fill, jewellery look) — models are present; interaction hooks not fully wired.

## Licence

CC0 (Poly Haven) and CC BY (Objaverse/Sketchfab) only. See `src/data/decorCredits.json` and `docs/ASSETS_DECOR.md`.

## Test output (excerpt)

```
npm run test:e2e -- realhomes
==== 320/320 passed ====
```
