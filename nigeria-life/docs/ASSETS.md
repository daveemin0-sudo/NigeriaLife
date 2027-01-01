# Nigeria Life V2 — Asset Registry & Licensing Directory

All 3D models, textures, animations, and audio used in Nigeria Life must be tracked here with their origin, author, and license.

## 1. Directory Structure

```
nigeria-life/
└── public/
    └── models/
        ├── characters/     # Skinned human GLBs (rigged, modular variants)
        ├── vehicles/       # Danfo, Keke, Okada, sedans, SUVs, buses
        ├── aircraft/       # Narrow-body jets, turboprops, helicopters
        ├── props/          # Generators, umbrellas, market stalls, street furniture
        └── buildings/      # Landmarks, bank facades, hospital exterior, modular shops
```

---

## 2. Asset Register & Provenance

| Asset Name | Target Path | Source / Creator | License | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Broad Street and the rest of Lagos** | `public/models/street/*` | Poly Haven and ambientCG photographs and scans; buildings built by `tools/street` | CC0 1.0 Universal | Every file and where it came from: `tools/street/sources.tsv`; names in `public/models/street/CREDITS.txt` |
| **Rooms: shops, buka, bank, hospital, police, market, gym, salons, club, lounge, fashion house, pharmacy** | `public/models/rooms/*` | Made for this game: furniture shaped by `tools/rooms/rooms.mjs`, `places.mjs` and `venues.mjs`, the film crew's things by `film.mjs`, product labels drawn by `tools/rooms/labels.mjs` | Ours | Every brand on the labels is made up. `public/textures/street/outside.webp` and `roof-day`, `roof-dusk` and `roof-night.webp` are pictures of the game's own streets; coloured glass and paintings are drawn in `src/interiors/real/HallPictures.ts` |
| **Rooms with their light worked out beforehand: churches, mosque, hotel lobby, rooftop** | `public/models/rooms/lit/*`, `public/textures/rooms/*` | Shapes ours (`tools/rooms/halls.mjs`, `tools/rooms/baked`); surfaces by Poly Haven and ambientCG; some models by Poly Haven and Amazon Berkeley Objects | Ours, CC0, CC BY 4.0 (Amazon) | Names in `public/models/rooms/lit/CREDITS.txt` must stay; files in `tools/rooms/baked/sources.tsv` |
| **Animals of the street** | `public/models/animals/*` | jackysywk (Barry the dog), Quaternius (farm dog), maxliebscher (cat, birds), xr843 (butterflies, dragonfly), made over by `tools/animals` | CC BY 4.0 (Barry), CC0, MIT | Names and notices in `public/models/animals/CREDITS.txt` must stay; sources in `tools/animals/sources.tsv` |
| **People** | `public/models/people/*` | Microsoft Rocketbox avatars, made over by `tools/people` | MIT | Notice in `public/models/people/LICENSE.txt` must stay |
| **Okada and keke riders and passengers (traffic)** | `public/models/vehicles/riders.far.glb` | Rocketbox people sat on the okada and in the keke, by `tools/vehicles/rider` | MIT | One light shape each |
| **Human Male (player)** | `public/models/characters/human_male.glb` | Quaternius Characters_Matt | CC0 1.0 Universal | Idle / Walk / Run — see `docs/CHARACTER-PIPELINE.md` |
| **Human Female (player)** | `public/models/characters/human_female.glb` | Quaternius Casual_Female | CC0 1.0 Universal | Idle / Walk / Run / SitDown |
| **Human Male alt** | `public/models/characters/human_male_alt_soldier.glb` | Quaternius Soldier_Male | CC0 1.0 Universal | Optional; not default player |
| **Danfo Minibus 3D Model** | `public/models/vehicles/danfo_minibus.glb` | NigeriaLife 3D Production Pipeline | Original Project Asset (MIT) | Separated nodes for body, 4 wheels, sliding door, headlights |
| **Keke Tricycle 3D Model** | `public/models/vehicles/keke_napep.glb` | NigeriaLife 3D Production Pipeline | Original Project Asset (MIT) | Canopy, handlebars, 3 wheels, open cabin bench |
| **Okada Motorcycle** | `public/models/vehicles/okada_bike.glb` | NigeriaLife 3D Production Pipeline | Original Project Asset (MIT) | Frame, 2 wheels, turning fork, exhaust |
| **Commercial Jet (Wazobia Air)** | `public/models/aircraft/wazobia_jet737.glb` | NigeriaLife 3D Production Pipeline | Original Project Asset (MIT) | Animated landing gear, flaps, spinning jet turbine fans |
| **Tiger 1.5KVA Generator** | `public/models/props/tiger_generator.glb` | NigeriaLife 3D Production Pipeline | Original Project Asset (MIT) | Red frame, recoil pull handle, fuel tank cap |
| **Market Hawker Tray & Wares** | `public/models/props/hawker_tray.glb` | NigeriaLife 3D Production Pipeline | Original Project Asset (MIT) | Plastic basin with bottled drinks & pure water sachets |
| **Procedural Character 2.0 Fallback**| `src/graphics/HumanMeshBuilder.ts` | Built-in Project Engine | Original Project Asset (MIT) | Zero-latency fallback when GLBs are streaming or offline |

---

## 3. License Guidelines
- **Permitted Licenses**: CC0 1.0, MIT, Apache 2.0, Public Domain, Original in-house generated assets.
- **Strictly Prohibited**: CC-BY-NC (Non-Commercial), All Rights Reserved proprietary rips from other commercial games, copyrighted real brand logos without written authorization.
