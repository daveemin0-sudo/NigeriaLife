# Nigeria Life: the realism build

A brief for the builder (an AI coding agent working in this repository). Read all of it before you change anything. Work through it in order, publish as you go, and finish each milestone properly before the next.

## 1. The goal

The owner wants Nigeria Life to feel real, "almost like GTA 6". In their words: "make everything real", "it's not even close", and, about the flight they loved, "it makes it look real... way more than Lagos Life. So that's what I want in everything."

What that means here:

- GTA 6 is the bar for how the world **feels**: cars with weight and sound, streets full of life, light and weather that change the whole picture, actions that have consequences, rooms that look lived in. It is not something to copy. Never use GTA's (or Lagos Life's, or any game's) names, characters, map, missions, logos, art, text or models. Everything is our own, set in Nigeria.
- This is a browser game that must run on ordinary Android phones (Samsung A16 class: Mali-G57/G68, 4 GB RAM), on iPhones, and on laptops with Intel HD 620 graphics, with more on strong devices. A phone cannot do GTA 6's ray-traced lighting, streaming from an SSD or thousands of fully simulated people. Do not pretend it can. Make it **feel** as real as possible with what a phone can afford: art direction, baked light, animation, sound, behaviour, density and consequences. Where a technique only fits strong devices, put it behind the graphics tiers, chosen at load.
- "Grab everything": when the owner names one example of realism, build the whole family around it. They named car damage, so lamps, glass, sound, smoke and repair all belong to it.
- Depth before breadth. Make one slice excellent first (Broad Street in Lagos, the starter home, the buka), then carry the same standard to Abuja and Port Harcourt. Every publish must make a difference the owner can see on their phone.

## 2. Rules you must follow

These are the owner's standing rules. Breaking one undoes the work.

1. **Nigeria only:** Lagos, Abuja and Port Harcourt, all three in every release. Cities must never leak into each other. The architecture must allow growing to all 36 states later.
2. **Licensing:** real 3D models, textures and sounds only under CC0 or CC BY.
   - Keep credits in public/models/vehicles/CREDITS.txt, src/data/decorCredits.json, public/models/characters/LICENSE.txt, docs/ASSETS_DECOR.md and docs/ASSETS_VEHICLES.md. docs/ASSETS.md is out of date and lists files that do not exist.
   - Proven sources: Objaverse on Hugging Face, Poly Haven, ambientCG.
   - Never use anything ripped from another game. Reject files whose material or bone names look like game files (the Audi Q7 and BMW 7 were rejected this way). Take nothing from the uploaders David_Holiday, ALIEEEN, temp0.crazy or anilov.
   - Run models through `npx @gltf-transform/cli@4.5.1 optimize --compress meshopt`, with `--texture-compress webp` until KTX2 (R2.10) replaces it.
   - Do not ship copyrighted music.
3. **No copying:** never copy names, art, text, layouts, stories or logos from Lagos Life, GTA or any other game. Real companies get made-up names (docs/ART-BIBLE.md). No invented claims about real people, schools or companies.
4. **All phones are the target.** The A16 is one test device. Cover screens from 316 to 430 px wide, low memory, iPhone and Safari. Never claim a device works unless it was tested.
5. **Visible actions:** every action is acted out in the world through src/interactions/ (walk to it, face it, animate, then the effect). Money and goods change hands once, at the hand-over. Never a button plus a notification. Prove each new action with a browser test that plays it start to finish, including cancel, no money and walking away. This covers the hospital bill (R1.2), the arrest (R6.2), paying another driver (R6.4), the pharmacy (R7.3) and getting in and out of cars (R7.4).
6. **Enterable everything:** every place has its own interior with its main activity acted out, and a pin on the map. Sitting goes through SitFit/fitSeat. Never offer a seat a regular is sitting in, and keep each room's door line at (0, +L) clear.
7. **Closed areas:**
   - Clothing is closed. Do not touch src/graphics/people/Posture.ts or the shared fabric shader (GarmentFabrics.ts).
   - Any change that reaches the skin or cloth shaders (a global fog chunk, a probe grid, a new crowd material) needs the owner's yes: ask in one line before publishing it, and build other items while you wait.
   - Do not shrink the homes (the homeplans test needs the self-contain at least 12 m wide with a big bathroom). Fix emptiness with layout and denser real models.
8. **Shaders and lights:**
   - Never change the number of lights, never flip renderer.shadowMap.enabled, and never add or remove a shader feature after load. Any of these recompiles every lit shader and freezes a phone for seconds.
   - Street lamps and headlights are emissive materials plus additive sprites and decals, not real lights.
   - Homes keep LightBudget's 4 fixed point lights plus a hemisphere light.
   - Anything that changes shader defines (tone mapping, fog variant, SunLight, bloom, probe grids) is chosen once, at load, per tier. It stays locked for the session even when GraphicsQuality steps the level, the way sessionShadows is.
   - No transmission materials (MeshPhysicalMaterial.transmission) at start; this overrides ART-BIBLE's transmission glass. Cracked car glass and glass partitions are texture and opacity changes.
   - Keep shadowMap.type = THREE.PCFShadowMap.
9. **Nothing too dark** at any hour (the owner's eyesight). The bar is a mean screenshot brightness of at least 60 out of 255, as tests/e2e/nepa.mjs uses.
10. **Never remove or simplify gameplay** to make a test pass or a finding go away. Nothing half done.
11. **Check what is drawn:** state-only tests are not enough.
    - For anything shown, entered or switched, check that it is visible and that a rendered frame has real colour.
    - Look yourself at a screenshot of every new place in every city before calling it verified.
    - Screenshots come through the real game loop, never from a capture script that changes lights, exposure or the camera to make the picture look better.
    - Judge each round by phone screenshots of the first ten minutes, as a Nigerian player sees them, not by test counts.
    - Audit each place as a player would, and fix small faults as well as big ones.
12. **No long manual tests for the owner.** Verify by automation (phone emulation at 360x800 and 320x607, touch input, CPU slowed 4x). Ask for the real phone only when the laptop truly cannot answer, and never send a checklist.
13. **Publish immediately:** the owner wants to see everything you build at once. Publish after every numbered item that passes its checks (section 6), not only at the end of a milestone.
14. **Plain, short, honest reports.** Report failures exactly. Never say a suite passed when only part of it ran. Keep laptop and phone results apart. Never talk about release or launch until the owner says the game feels right.
15. **Out of scope unless the owner says yes:**
    - Weapons, shooting, fighting, gangs, theft and carjacking. This is a life game; realism here means consequences, not combat.
    - Smarter NPCs, including people who feel fear, flee, or remember the player. On 21 November the owner said to discuss this first. At the start of R5, send a one-page proposal covering R5.5, and build the rest of R5 while you wait.
    - The Boutique app.
    - A physics engine (Rapier), until R9 is done and the owner asks for more on laptops.
    - Renaming cars players already know.

## 3. Where the game stands today (checked on 2026-12-22)

**Stack.** three 0.186.1 on WebGLRenderer, TypeScript, Vite 8, plain classes (no React, no ECS). Runtime dependencies are three, ws and four @fontsource font packages; **there is no physics engine** and no other library. The repo root is c:/Users/User/OneDrive/Desktop/NigeriaLife and the game is in nigeria-life/. Source files mix CRLF and LF line endings: keep each file's own style. The work branch is feature/airport-real; the live branch is stabilise-core.

**How it is wired.**

- src/main.ts creates `new Game()` (src/game/Game.ts, about 5,400 lines).
- Game wires systems through static hooks instead of imports: DrivableVehicle.solids, kerbs, ground, water, onSunk, onDriverHurt, onPersonHit, night, and many more.
- src/world/Bodies.ts is the registry of moving obstacles (people are circles, cars are rotated boxes). Buildings and walls live in src/world/plan/Solids.ts.
- The crowd and traffic are linked both ways: crowd.walkTime comes from the traffic lights, and traffic.walkers is crowd.onRoad.
- Lagos is built in src/world/World.ts. Abuja and Port Harcourt are built on first visit (src/cities/CityManager.ts, CityLife.ts).
- Interiors are hidden rooms on their own plots, entered by teleport, on RENDER_LAYERS.INTERIOR (src/interiors/InteriorManager.ts).
- Graphics tiers are in src/graphics/GraphicsQuality.ts (High, Balanced, Low, Very Low; Low keeps shadows on purpose, for HD 620 laptops). src/graphics/DeviceProfile.ts picks the starting tier, but a level saved in localStorage ('nigerialife.graphics') wins over it. GraphicsQuality.watch() already steps the whole level down below 20 fps and up above 48 fps (12 s samples, 45 s cooldown, never when the player picked a level, never under webdriver). Under webdriver DeviceProfile always picks 'strong', so tests draw the same thing every run.

**What already exists, by pillar** (do not rebuild these; improve them):

- **Driving:** a hand-tuned bicycle model (src/world/VehicleHandling.ts) with speed-limited steering, grip caps per vehicle, lane assist, pedals and a steering pad on touch, bonnet view, minimap, road arrows, auto drive, a racing app.
  - Cars never slide, pitch, drift or jump. The only body tilt is a static side tilt when half up on raised ground (settleOnGround in DrivableVehicle.ts, two ground samples); extend it in R4.1 instead of starting again.
  - Above 3 m/s (KERB_SPEED) the road edge is a wall the car scrapes along; below that the car can turn off into forecourts, driveways and lay-bys. Pavements (src/world/plan/Kerbs.ts) are walls at any speed except at vehicle entrances.
  - A square hit sets speed to 0 with no push on the other car.
- **Damage and lights:** src/world/vehicles/CarDamage.ts (dents pushed into the car's own geometry, scratch decals, lamps that break, the bonnet torn off with the engine bay showing, smoke, power loss, repair priced by damage, kept on owned cars) and CarLights.ts (brake, reverse, indicators, hazards, headlights with a painted road pool). Only the player's car can be damaged. Crash sound is a single click.
- **Traffic:** src/world/traffic/TrafficSpawner.ts runs each lane in one dimension (position and speed), with following, signals, bus stops, U-turns at road ends, pulling aside for sirens, hurrying when hooted, stopping for people.
  - Instanced bodies come from about 24 kinds: real light GLB models plus body-kit shapes (the Camry, Corolla 2020, Lexus RX, Highlander, Prado, trucks and tankers are still kit shapes).
  - Nobody turns at junctions, changes lane, overtakes or crashes. Traffic cars cannot be hit, pushed or dented, and do not react to crashes.
  - About 2,200 Lagos lane cars are stepped every frame (vehicleCount reads 2,253, which includes 54 parked cars that are only drawn).
- **People:** src/world/population/CityPopulation.ts (Lagos 476 agents, Abuja 555, Port Harcourt 838) with daily routines, errands, queues, danfo boarding and crossings.
  - The nearest few are full skinned models (SkinnedCrowd.ts). The rest are baked frames (BakedPeople.ts, 8 walk frames, so the gait steps visibly).
  - People step aside for the player and the horn. Since 3f860e9 a car can knock someone down: they fall, a crowd gathers, LASAMBUS and the police come (src/world/incidents/RoadAccidents.ts).
- **Police and the law:** src/life/Offences.ts (shared with the server) and Police.ts: real minutes in a cell, bail, bribes, a record that blocks some jobs. One checkpoint in Lagos with a coin-flip arrest. The hit-and-run "patrol van coming after you" is a timer and a teleport: no chase, no escape, no wanted level.
- **The world:** Lagos is Broad Street (240 x 14 m), its grid and districts, and one 7 km expressway with the Third Mainland Bridge, built in chunks. Abuja and Port Harcourt are grids of about 1 km.
  - Cities are switched whole, not streamed. No distant skyline beyond 300 m.
  - Most buildings are procedural vertex-coloured boxes from src/world/kit/ArchKit.ts (Builder) and src/world/FacadeKit.ts. Only vehicles, homes and some rooms use real GLB models.
  - Water is flat planes with one shared ripple material (src/graphics/Water.ts). Elegushi Beach is already an open-air place (src/interiors/places/OpenAirBeach.ts) with a wave shader, foam, sky reflection, horizon skirts and a swim zone the player can wade into. There is no swim animation or stamina.
- **Look:**
  - One shadowed sun (35 m box, no cascades), ACES tone mapping, FogExp2 (indoors kept at density 0 so city shaders do not recompile), a painted gradient for reflections.
  - SkyEnvironmentManager already has a per-hour keyframe timeline (LIGHTING_TIMELINE), with night values raised for the owner's eyesight.
  - **src/graphics/PostProcessingManager.ts is built but never draws:** the main loop calls renderer.render directly (Game.ts around line 5345). GraphicsQuality's onLevel still switches it (Game.ts line 2654).
  - Weather changes only from a button, ?weather= or a save. Rain is dots. No decals, no wind on trees.
- **Sound:** everything is synthesised (src/audio/SoundEngine.ts, StreetAmbience.ts). **SoundEngine.playEngineAccelerate exists but nothing calls it, so driving is silent.** No positional audio (no PannerNode anywhere), no tyre, crash or glass sounds.
- **Characters:** Quaternius Universal Base Characters (CC0), about 20 clips. Everyone shares one face and body per gender, with no blinking or look-at and no foot IK. Most look-editor choices (hairstyle, beard, build) only shape the old procedural rig and never show on the skinned model.
- **Interiors:** cut-away diorama rooms.
  - The buka, starter homes, hospital, police, barber and UNILAG rooms were dressed with real models in December. The supermarket floor was filled with code-built props and still needs real models.
  - The self-contain still reads as mostly empty floor.
  - The bank, club, hotel, mall, worship places, Nicon, school and most Abuja and Port Harcourt rooms are still Builder boxes.
- **Player on foot:** walk, sprint, sit, climb footbridge stairs. No jump, swim animation, fall damage or stamina.
  - **Health can reach 0 in a crash with no consequence**, because collapse only checks hunger.
  - **The collapse handler (Game.ts, `vitalsResult.collapsed`) sets the player to (0, 0, 0)** in any city, inside a room or while driving, and leaves the car behind.

**Numbers that matter.**

- **Real A16 (November):** 8.6 fps on foot in Lagos on Low, drawing 178 calls and 221k triangles (docs/A16_INVESTIGATION.md).
  - It is CPU-bound: about 12,500 objects walked twice a frame, and traffic logic 63 to 224 ms per second.
  - Stepping the quality down cut draw calls and did not raise fps.
- **perfbudget's emulated phone** (320x607 at DPR 3, CPU/4) runs at Medium, because of the webdriver rule. It draws about 360k to 398k triangles against its 220k limit. A DeviceProfile change does not change what perfbudget measures.
- **Very Low's budget:** 250 draw calls and 110k triangles at 360x800. It was set for the A16.
- **Startup:** about 43 to 55 s at CPU/4 against perfbudget's 45 s limit, so that check passes on some runs and fails on others.
  - The world build (about 25 to 38 s) is the largest stage.
  - Shader linking (about 73 to 80 programs, about 19 s in headless Chrome) comes next.
- **DeviceProfile's weakGpu()** catches Intel HD/UHD/Iris, Adreno 100 to 599, Mali-4xx, Mali-T and, among the Mali-G chips, only G50 to G52. An A16 (4 GB, 8 cores, dense screen) scores 'mid', so it starts on Low, with shadows on.

**Tests that already fail before your work** (do not count them against yourself, do not make them worse, and fix them when you are in that code):

- view (restore materials, 2 checks)
- hours (crowd, bank shut)
- homelayout (dollhouse)
- roadcraft (expressway lay-by count; supercar bend at 5.39 g)
- streetcar (horn tag overlaps a ride-hailing toast)
- bodies (horn: the bus-stop person moves 0)
- livingcity (gave-up count, crowd ms timings)
- garments45 (mini skirt, senator)
- perfbudget (the triangle budget; the 45 s startup check on slower runs)

## 4. What "done" looks like, pillar by pillar

Hold every milestone to these pictures.

- **Light and air:**
  - Every hour has its own colour: soft gold at 7 am, hard white noon, orange dusk, sodium-orange nights where lamps glow and bleed light.
  - Lagos is humid haze, Abuja is pale Harmattan dust, Port Harcourt is heavy rain on wet, glossy roads with puddles that reflect lights.
  - Weather changes on its own, and it changes how people and cars behave.
- **Streets:**
  - Dense and lived in: overhead cables, yellow umbrellas, tarpaulins, sachet-water crates, generators, bins, kiosks, potholes, oil stains, posters, church and party banners, worn road paint, trees and palms that move in the wind.
  - Buildings have grime, rust streaks and signage.
  - Far views show a skyline, not a void.
- **Rooms:**
  - Cosy and packed, warmly lit, one consistent furniture style, soft shadows in corners and under furniture, food on plates, steam from pots.
  - Every place in all three cities.
  - Homes keep their size (rule 7): fill them, never make them smaller.
- **Driving:**
  - A car has weight. It dips when braking, leans in corners, bumps over kerbs and speed bumps, squeals and leaves skid marks when pushed, and can be drifted with a handbrake.
  - It stays easy to drive on a phone: a small input never spins it.
  - The engine sound rises and falls with speed and load.
  - Crashes sound like crashes (metal, glass, a horn held down) and shake the camera. Other cars dent, spin and react.
- **Traffic:**
  - Cars turn at junctions, change lane, overtake, queue, cut in, and weave like Lagos traffic. Okadas thread between cars.
  - Drivers hoot back, stop after a crash, get out and argue. Rain slows everyone.
- **People:**
  - Smooth, varied gaits. Heads turn to look at the player.
  - People gather at an accident, shelter or open umbrellas in rain, and cover their ears at a siren. These reactions wait for the owner's yes (rule 15).
- **Consequences:**
  - Police see you and come for you in the world. You can be chased, lose them, or be caught and arrested on the spot.
  - LASTMA tickets for red lights and lane abuse.
  - A bad crash puts you in hospital in the same city, with a bill, not at the centre of the map.
- **Your body:** you can swim, get tired, get hurt and recover. Falling from a height hurts. Getting in and out of a car is acted out.
- **Characters:** the look editor's choices show on the real model; faces blink and look at things; feet stand on stairs and kerbs.

## 5. The build order

Do the milestones in this order: R1, R2, R3, R4, R5, R6, R7, R8, R9. Rooms come third because cosy, packed rooms were the owner's main ask on 12 December.

- **Publishing:** publish after every numbered item that passes its checks (rule 13). Every publish must change something the owner can see in a 360x800 phone screenshot. An item with nothing to see (KTX2, the triangle budget, device tiers, district cells) goes out in the same publish as one that has.
- **Where to start:** start every milestone on Broad Street (or the starter home for rooms). Make it pass its checks and match the section 4 picture in your own screenshot review, then carry it to Abuja and Port Harcourt within the same milestone.
- **All three cities:** every milestone's checks run in all three. Any action that moves the player or names a place (collapse to hospital, arrest to cell, swim to the bank, a chase) is tested starting from each city.
- **When a milestone ends:** when all its checks pass in all three cities and it has been reported.

### R1. Credibility fixes (small, do first)

1. **Engine sound:** a continuous engine voice for each drivable vehicle type (sedan, SUV, danfo, okada, keke, supercar).
   - Pitch and filter follow speed and throttle; it idles when stopped and goes off when the player gets out. Synthesise it in SoundEngine, or use CC0 recordings.
   - Also: an indicator tick, door open and close, crash sounds by severity (metal crunch, glass, scrape), and tyre squeal when slip is high.
2. **Collapse and death:** health 0 from any cause (hunger, crash, accident) leads to a collapse scene, then waking in the nearest hospital **in the same city**.
   - Health comes back at 50, as the hunger collapse gives today. The bill is paid at the hospital desk as a hand-over (rule 5).
   - Handle being inside a room or driving: get out first, and leave the car parked where it was.
   - Remove the (0, 0, 0) teleport.
3. **Device tiers:** Mali-G57, Mali-G68 and other 4 GB phones start on Very Low, the tier whose budget was set for the A16.
   - A saved level wins over DeviceProfile, so decide again, once, for players who never picked a level by hand (saved.chosen false), for example by versioning the 'nigerialife.graphics' key. Otherwise the owner's A16 stays on Low with shadows.
   - Shadows are decided once at load through initialShadowFlag(), and a later level change never turns them on or off.
   - Add a dynamic resolution governor as a separate factor in drawingSize(). Every 2 s take the median frame time; above 36 ms step renderScale down by 0.05, below 26 ms step it up by 0.05, within the tier's floor and ceiling. renderer.setSize changes only the buffer, so nothing recompiles.
   - The governor resets when the level changes. The existing level auto-step may act only after renderScale has sat at the floor for a full 12 s sample, so the two never fight.
   - Like watch(), the governor stays off under webdriver unless a test turns it on.
4. **Post-processing:** decide at load whether the composer runs, and never switch it during play.
   - Drawing into the composer's target compiles every material without tone mapping, so a later switch recompiles every lit shader. Remove the setEnabled(postFx) call from onLevel in Game.ts.
   - If you keep it: High only, chosen at load, built as one merged pass (for example postprocessing@6.39.6, pinned, whose peer range covers three 0.186: BloomEffect with mipmapBlur and a high luminance threshold, plus ToneMappingEffect), with renderer.toneMapping set to NoToneMapping while it runs.
   - Add a ?postfx=0 switch, because tests run on High under webdriver. Run one A/B on the HD 620 with it on and off (draw calls, programs, frame time) and keep it only if the frame rate does not fall.
   - Otherwise delete PostProcessingManager and the postFx flags.
5. **CPU first on phones:** the A16 is CPU-bound, so resolution alone cannot reach 30 fps.
   - Every frame, step only the traffic cars within the tier's traffic draw distance plus a margin; step the rest every 4th frame or less often.
   - Cut the objects that the renderer and StillMatrices walk each frame.
6. **No freeze on the first map open:** opening the map for the first time froze for about 10 s (14 November audit), and no fix is recorded. Build or warm the map behind the splash or in idle time.
7. **Fewer HUD pills:** on 12 December the owner found six pills covering the top third of the phone screen. Keep at most three pills on screen while walking at 360 px wide, and move the rest behind one tap.

Checks:

- An enginesound suite: the engine voice exists while driving, changes with speed, and stops on exit.
- A collapse suite: health 0 in each city, inside a room and while driving lands the player in that city's hospital with health 50 and the bill paid at the desk.
- A device suite: a Mali-G57 GPU string with 4 GB starts on Very Low with shadows off (call DeviceProfile directly or use ?device=, since webdriver forces 'strong'). The governor lowers renderScale with the CPU slowed 4x and raises it again, and renderer.info.programs.length does not change.
- On Broad Street at CPU/4 and 360x800, report the traffic cars stepped per frame and the objects walked per frame, before and after. Both must fall.
- At CPU/4 and 360x800, the longest frame during the first map open is under 500 ms.
- A 360x800 street screenshot shows at most three pills, all inside the top 15 percent of the screen. phonefit passes at 316, 360 and 430 px.

### R2. Broad Street at every hour (the look)

0. **Broad Street as wide as the expressway** (the owner's 20 November ask, not started): widen it first, together with its lanes, crossings, crowd and traffic, so the decals and props below are placed once, on the final road.
1. **Tone and colour:**
   - Compare AgXToneMapping and NeutralToneMapping against ACES across all hours with screenshots. Pick one and set it once at startup (changing tone mapping recompiles every material).
   - Then retune the existing LIGHTING_TIMELINE keyframes for it, instead of adding a second palette system. Keep the night values at least as bright as now.
2. **Height fog with sun glow:** extend the fog chunks (before materials compile) for height falloff and in-scatter toward the sun. Harmattan haze in Abuja, lagoon haze in Lagos.
   - Keep scene.fog a FogExp2 at all times (indoors density 0, as today). Drive density, height falloff and sun glow only through uniforms, so nothing recompiles when the hour, city or weather changes.
   - The new chunk also reaches the skin and cloth programs, so ask the owner in one line before publishing it (rule 7), and build R2.3 onwards while you wait.
3. **Glow without bloom on phones:** one InstancedMesh of camera-facing additive sprites at every lamp, headlight, sign and window light, faded by distance.
   - Reuse the set-up of the brake glows in TrafficSpawner (an InstancedMesh of planes, additive MeshBasicMaterial, depthWrite and toneMapped off, count set each frame).
   - Those glows face along the car and stop at a fixed 90 m reach, so turning to the camera and fading with distance are new work.
4. **Baked shading:** write ambient occlusion into the vertex colour of code-built buildings (corners, under eaves, ground contact). Add contact-shadow decals under cars, stalls and people.
5. **Decals and grime:** a shared atlas of grime, rust, water stains, posters, banners, cracks, oil stains, potholes and worn paint, placed at build time and merged into each district's batch.
6. **Street props as real models:** bins, poles and cables, generators, kiosks, umbrellas, sachet-water crates and signage frames, from CC0 or CC BY packs, drawn with BatchedMesh or InstancedMesh per district.
7. **Trees and palms** with wind sway in the vertex shader, and billboards far off.
8. **Weather that runs itself:** a weather clock per city (Lagos showers, Abuja Harmattan from November to February by the in-game date, Port Harcourt downpours).
   - Wet roads by shader: darker asphalt, glossy puddles with scrolling ripple normals, light streaks under lamps and headlights.
   - Wetness, puddles and ripples are uniforms on shaders compiled at load, never a define switched when rain starts.
   - Rain streaks as one InstancedMesh near the camera, splashes on the ground, rain sound on tin roofs.
   - ?weather= and a saved weather still pin the weather. Under webdriver the weather clock stays off unless a suite turns it on.
9. **Bring perfbudget's Lagos view under 220k triangles** while doing all this: merge, instance, batch, cull, and simplify far meshes.
10. **Texture compression:** a KTX2 pipeline for every asset texture: KTX2Loader next to the MeshoptDecoder already in src/assets/AssetManager.ts, and the basis transcoder copied from three's examples/jsm/libs/basis/ to public/basis/. This needs KTX-Software (see the traps in section 6).

Checks:

- **Screenshots:**
  - The same Broad Street spots at 07:00, 12:00, 18:30 and 22:00, in sun, rain and haze, at 360x800 on Very Low (the A16 tier) and on High.
  - One Abuja and one Port Harcourt street at 12:00 and 22:00 (Harmattan haze, downpour).
  - The starter home, the buka and one Abuja and one Port Harcourt room at 12:00 and 22:00, because indoor exposure was tuned for ACES.
- Every frame has real colour and a mean brightness of at least 60 out of 255.
- perfbudget passes for the first time.
- Report renderer.info.programs.length after load before and after R2, naming each new program.
- Startup stays within 45 s at CPU/4 in an A/B run against the previous build.

### R3. Rooms that look real

**Rules for every room in R3:**

- Follow the cut-away pattern: tall things only on the back wall; side walls cut to dado height; ceiling fixtures such as chandeliers and fans hidden from the overhead camera; each wall or tall part in its own top-level group.
- Add no real lights. Public rooms use emissive materials, baked light and vertex AO; homes keep LightBudget's 4 fixed lights.
- The church and the mosque stay within 650k triangles.

1. **Finish the rooms:**
   - First, the self-contain layout pass the owner asked for on 12 December: a bed corner, a parlour corner, a kitchen and a study, with denser real models, at the current size.
   - Then the supermarket (real models), bank, club, hotel, mall, worship places, Nicon, school, and the markets (stalls of pepper, rice, tomatoes, spices, meat and fish to walk round and buy from).
   - Then every Abuja and Port Harcourt room.
   - All in the cosy, packed style of the buka and starter homes, with real models.
2. **Life details:**
   - Real food on plates, steam from pots, the fridge serving real dishes, people working in offices and hotels.
   - Home staff keep hours: the gateman stays in the gatehouse, the driver arrives about 7 am and leaves after the owner is home, and the cook and cleaner come and go on their hours.
   - Repair visits: call an electrician, AC or appliance repairer, who arrives, visibly works for at least 20 s of play, says it is fixed and leaves.
3. **The catalogue:** bigger, bolder, dearer pieces in one style (luxury beds, chairs, chandeliers, fans), with good pictures.
4. **Baked light:** lightmaps and ambient occlusion baked in Blender for the GLB rooms (second UV set, Cycles bake, UASTC KTX2). This needs Blender (see the traps in section 6). Until then, use vertex AO and contact shadows.
5. **Irradiance probes (only if this check can be met):** LightProbeGridWebGL (three/addons/lighting/LightProbeGridWebGL.js, new in 0.186).
   - Its presence is a shader define: adding, removing or hiding a grid recompiles every lit material, and while one grid is in the scene every lit object, street included, samples it. So never add or remove a grid during play.
   - Either keep one grid in the scene from load on the tiers that use it (and check with screenshots that the street looks unchanged), or compile both variants of every material at load in warmShaders.
   - On entry, re-bake only its contents a few probes per frame (bake with start and count).
   - It reaches the skin and cloth programs, so ask the owner in one line before publishing (rule 7).
   - Check: renderer.info.programs.length is the same after the second room entry as after the first, and no frame on entry is longer than the door warm-up already allows. If that cannot be met, keep rooms on LightBudget and the hemisphere fill.

Checks:

- interiors, insides, insideview, homeplans, homedetail, furnish and realhomes pass.
- A screenshot of every room touched, in every city, from the player's camera on a phone.
- In the phone room camera, from both the normal and the overhead view, there is no grey void round the walls and no tiny-box-on-grey look.
- The player cannot walk through any furniture, bench, counter or container in a room you touched.
- New actions (repair visits, buying at a market stall) have their start-to-finish tests (rule 5).

### R4. Driving that feels like a car

1. **Body motion without a library:**
   - Sprung body pitch from acceleration, and roll from cornering, with critically damped springs.
   - Wheel spin from speed.
   - Per-wheel ground checks for kerbs and speed bumps, extending settleOnGround.
2. **Slip:**
   - Oversteer only from the handbrake or a hard, sustained input at speed.
   - A handbrake that starts a drift, grip that falls on wet roads, skid marks as a ring-buffer InstancedMesh, tyre squeal.
   - The owner's driving rules still hold: a small steering input never spins the car, steering never over-corrects, supercars stay easy to keep straight, and the touch lane assist keeps working.
   - The handbrake needs a touch button (section 6).
3. **Collisions with give:**
   - A hit pushes the other car and bounces your own, by mass, instead of stopping dead.
   - Traffic cars can be dented and spun. Move a hit traffic car out of its lane simulation into a simple free body until it settles, then let it rejoin, or leave it as a wreck for a while.
4. **Camera:** a speed FOV kick, shake on bumps and impacts, and a slight lag in turns. All of it stays smooth: no camera jerk on the phone.
5. **More damage:** glass that cracks and breaks (texture and opacity, no transmission), a bumper that hangs and falls, a burst tyre that pulls the car, steam from the radiator. All of it is kept on owned cars and repaired at the mechanic.
6. Fix the roadcraft supercar bend failure while you are in this code.

Checks:

- roadcraft, steering, drivetouch and crashsave pass.
- A new suite runs for the sedan, SUV, danfo and supercar, and checks five things:
  1. Under full braking from 50 km/h the nose dips 1 to 4 degrees, and settles within 1 s of stopping.
  2. In a steady bend at about 0.5 g the body rolls 1 to 5 degrees.
  3. A 10 percent steering input held for 2 s at top speed, without the handbrake, turns the car by less than 90 degrees.
  4. The handbrake at 60 km/h on full lock gives a slip angle above 15 degrees and leaves skid marks.
  5. A traffic car you hit moves at least 1 m and turns.
- In steady driving, the chase camera's yaw never changes by more than 3 degrees between two frames.
- Drive with the steering pad and pedals at 360x800 and 320x607 using touch input: turns at speed, braking to a stop, lane changes, hitting a wall.

### R5. Traffic and people that react

1. **Traffic:**
   - Turning at junctions (left, right or straight, by lane), lane changes and overtaking, okadas weaving, cars pulling in and out of parking, side streets with light traffic.
   - Density is kept near the player and thinned far off, building on R1.5.
2. **Traffic reactions:** hooting back when cut up, stopping after a crash, a driver getting out to argue, swerving round an obstacle, slowing in rain.
3. **Crowd animation:**
   - Replace the 8 baked walk frames with vertex animation textures (positions per frame in a DataTexture, sampled by gl_VertexID in the shader), each person at their own phase and speed, so gaits are smooth.
   - Give the animated crowd its own material, with its own customProgramCacheKey, compiled in warmShaders. Copy BakedPeople's tint code into it unchanged.
   - Leave the shared 'baked-people' material, which baked statues and congregations still use, as it is.
   - This colours skin and clothes far off, so ask the owner in one line before publishing (rule 7).
4. **Near characters:**
   - Speed-matched walk and run blending; starts, stops and turning on the spot.
   - Head look-at toward the player and toward noise; foot IK for the player on stairs and kerbs.
   - Apply look-at and foot IK in SkinnedCharacter after posture.apply(currentState), and undo them before posture.restore(). Never edit Posture.ts. The same applies to swim poses (R7.1) and build (R9.1).
5. **Reactions to danger (only after the owner's yes on the proposal, rule 15):** people jump clear of a car on the pavement, run from a crash and then come back to look, cover their ears at a siren, shelter or open umbrellas in rain, and complain when barged on foot.
6. **Hit reactions:** a knocked-down person falls away from the direction of the hit, with the root following a short arc from the impact speed, clamped to the ground. Add CC0 fall clips for forward and sideways falls if you can find them. No ragdoll.
7. **Real car models:**
   - CC0 or CC BY models, through the licensing checks in rule 2, for the traffic cars still drawn as kit shapes (Camry, Corolla 2020, Lexus RX, Highlander, Prado, trucks, tankers).
   - Also for the drivable cars with no safe model yet (Huracán, Urus, Panamera, Cayenne, BMW 7).
   - Keep the names players already know.

Checks:

- A traffic suite with turns, lane changes and no overlaps, in all three cities.
- vehicletraffic, livingcity, bodies, knockdown and peoplepresence pass at least as well as before.
- Screenshots of a junction mid-turn and of the smooth crowd at 360x800.

### R6. Consequences: the police and the law

1. **Witnesses and heat:** an offence counts only if someone saw it (line of sight from police or bystanders). A heat level shows on the HUD and rises with what was seen.
2. **Police in the world:** patrol cars in traffic. With heat, a patrol car pursues the player with its siren, follows the roads, and tries to block.
   - Lose them by breaking line of sight and staying hidden until the heat falls.
   - Get caught and the arrest is acted out where you stop: out of the car, cuffs, into the van, to the cell.
   - Replace the timer-and-teleport arrest in RoadAccidents.ts and the checkpoint coin flip.
3. **LASTMA and road offences:** red lights, driving against traffic, and speeding past cameras, with tickets paid in the phone. LASTMA officers stand at busy junctions.
4. **Crashing into property:** damage to traffic cars and street props has a cost: pay the other driver (acted out, rule 5), or it is reported.
5. **The server:**
   - Every new offence goes into src/life/Offences.ts, which the server imports, so keep it plain TypeScript.
   - Before publishing, run the server suites (server, online_api, accountsave and online, with GAME_STATIC=<scratch folder>).

Checks:

- A police suite in all three cities: an offence with no witness brings no heat, a witnessed one does, a chase starts, the player escapes once and is caught once.
- The police and knockdown suites pass.

### R7. Your body

1. **Swimming:**
   - Build on OpenAirBeach's swim zone and the lagoon: wade, then swim in open water, with a stamina limit, and climb out at the bank. Use a CC0 swim clip, or bones posed by code after posture.apply.
   - A car in water: get out and swim. This replaces the toast and teleport in onSunk.
2. **Stamina** for sprinting and swimming.
3. **Injury:** hard crashes and falls hurt; a limp when badly hurt; healed by rest, the pharmacy or the hospital.
4. **Getting in and out of cars** acted out at the door.
5. **Jump and climb** only where the world allows it (low walls, footbridges).

Every new control gets a touch button and a key (section 6).

Checks: suites for swimming out of a sunk car, stamina, injury and healing, and getting in and out of a car, starting from each city.

### R8. A bigger, seamless world

1. **Skyline (first, because it can be seen):** a merged low-poly shell per district with a lit-window atlas for nights, cross-faded when the real district streams in.
2. **District cells:** each district is a chunk, loaded when near and disposed when far, with a per-tier texture budget enforced in AssetManager, so a 4 GB phone never loses its WebGL context.
3. **More Lagos and two real cities:**
   - Real street grids for Yaba, Surulere and Lekki, linked by road, with no house on a road and no road ending in a house.
   - Real building outsides for the places still left on the 29 November list (Oshodi, Marina Towers, Afrika Shrine, Faith Arena, Shopwell, Freedom Park and the rest): real massing, glass, signs, palms, and big car parks full of real car models, by the airport's GrandTerminal method. Use the game's own names where they are companies (ART-BIBLE).
   - Abuja: wide, well-built boulevards, the government district, estates, and Aso Rock standing on its own.
   - Port Harcourt: oil and gas, the waterfront and creek, markets, and a look of its own.
   - Both grow to at least twice today's 1 km grids, with their real places, and the wrong directions reported on 27 November are fixed.
4. **Water and the waterfront:**
   - Build on Water.ts and OpenAirBeach.ts: waves, shoreline foam, sky reflections and boats you can see moving, on all water in the three cities.
   - Elegushi Beach stays an open place, never a building shell: the sea reads as endless from the shore, with sand, horses, beach activities acted out, and swimming limited to a safe zone. Freedom Park and the other open places get the same treatment.
   - Ships are solid (entered only where allowed) and use real models.
   - The port works: cranes lift and set down many-coloured containers with no drops in mid-air, trucks come and go, workers wear work clothes, the gate works, and the crane, tractor and containers are real models.
5. **The private jet journey:** boarding, cabin, take-off, flight and landing at the standard of the airliner flight the owner loved, from wherever the jet is parked, instead of a 3-second jump.

Checks:

- Startup within 45 s at CPU/4.
- GPU texture memory (summed in AssetManager) under 256 MB on Very Low and Low during a 10-minute drive across Lagos, with no lost WebGL context.
- No blank ground or grey void anywhere.
- cities, crosscity, access and expressway pass.

### R9. Characters

1. The look editor's hairstyle, beard and build show on the skinned model, applied after posture.apply and without touching the closed clothing files.
2. Blinking and eye look-at, if it can be done without touching the closed shaders.
3. More clips: phone call, eating, carrying, stairs, turning on the spot (CC0 only).

Checks:

- A new suite, registered in run.mjs, sets hairstyle, beard and build in the look editor on a frozen build. It checks that the skinned player model changed (bone scales, hair and beard meshes visible, a rendered frame with real colour).
- onboarding and firstfive pass.
- characterrealism and humanproportions import /src/ files and test the old procedural rig. Run them only on a dev server you start yourself on your own port (never 5173 or 5193), and do not count them as proof for the skinned model.
- Screenshots of five different players side by side.

### Every week, whatever milestone you are in

The same message from the owner (12 December) asked for something new every week and a beautiful catalogue. Ship one new event or challenge every 7 days:

- Next is our own timed challenge: a Balogun market wheelbarrow cash run (push cash through gates; bumps drop money) with a leaderboard.
- Then a year-in-review card.

Keep each one to a few days so it does not stall the realism work.

## 6. How to work each round

1. **Read first:** docs/LAGOS_LIFE_GAP_REPORT.md, the files named in the item, and the tests that cover them.
2. **Build** on feature/airport-real in this checkout.
   - If you are Cursor, work only in your own worktree at C:/Users/User/NigeriaLife-cursor, never in the main checkout, and leave review and publishing to Claude.
   - Type-check with `node_modules/.bin/tsc --noEmit -p .`. Allow up to 10 minutes and check the exit code.
3. **Test against a frozen build, never the dev server:**
   - Build: `npx vite build --outDir <scratch folder>`.
   - Serve: `npx vite preview --port <port> --strictPort --outDir <scratch folder>`.
   - Run: `GAME_URL=http://localhost:<port>/ node tests/e2e/run.mjs <suites>`.
   - Online suites also need `GAME_STATIC=<scratch folder>`.
   - Run at most one or two suites at a time on this 8 GB laptop, and never build while suites run.
   - Write a new suite for every new feature and register it in tests/e2e/run.mjs.
   - Compare any failure against the previous build before calling it yours.
   - Before publishing anything that loads new files (the basis transcoder, new GLBs, sounds), also build with `npx vite build --base=/NigeriaLife/ --outDir <scratch folder>`, serve it, and run one suite at `http://localhost:<port>/NigeriaLife/`. Pages serves the game under /NigeriaLife/, and a path that works at / can break there.
4. **Look:**
   - Take phone-size screenshots (360x800) of what you built, at the hours and weathers that matter, and look at them yourself.
   - Measure work, not time, on this laptop: draw calls, triangles, programs, texture memory (renderer.info).
   - A/B against the previous build, one after the other.
   - Every new control (handbrake, jump, climb, swim, getting out at the door) gets a touch button that fits the phone layout from 316 to 430 px without covering other buttons, and a key on PC.
   - Test touch and PC separately with real input events: the joystick first, then taps, and elementFromPoint over each new button.
5. **Commit** with a message that says what a player will see, ending with the attribution line the session requires.
6. **Publish:**
   - `git push origin HEAD:refs/heads/feature/airport-real`, then `git push origin HEAD:refs/heads/stabilise-core`. The second push publishes the game to GitHub Pages and redeploys the world server on Render.
   - Every push to stabilise-core redeploys the server, whatever changed, and takes it down for about a minute; that is accepted.
   - Before a push that changes server/ or a src/ file the server imports (for example src/life/Offences.ts), run the server, online_api, accountsave and online suites first.
   - Never force-push. Do not merge to main.
   - When any file under public/models, or any .glb, .webp, .png or .jpg, changes, bump CACHE in public/sw.js (now 'nigeria-life-v2'). Models are served cache-first, so without the bump the owner's phone keeps the old files.
   - Confirm that https://daveemin0-sudo.github.io/NigeriaLife/version.json shows the new commit and that https://nigerialife-server.onrender.com/health answers.
7. **Report** to the owner (section 7). Update docs/LAGOS_LIFE_GAP_REPORT.md: check the Lagos Life fan trackers for their latest updates and say which gap this round closed.
8. **Keep notes:** record decisions and new asks from the owner in the project's memory notes.

Traps on this machine:

- Blender and KTX-Software (the ktx and toktx tools that gltf-transform's etc1s and uastc commands call) are not installed. Before R2.10 and R3.4, ask the owner once, in one line, whether you may install them. Until they say yes, skip those two and use vertex AO and contact shadows instead.
- `sed -i` with the wrong letter case renames files.
- `git stash` fails under OneDrive locks. To A/B an older build, use `git archive <commit> | tar -x -C <scratch folder>`.
- Before removing a git worktree, remove its node_modules junction first: `git worktree remove --force` on a worktree with the junction deletes the real node_modules.
- Never stop the owner's own browser, editor or dev servers (ports 5173, 5193). Stop only processes you started.
- If you are Claude Code: keep 5% of the weekly usage for the owner, and stop at a clean, committed, published point when near the limit.

## 7. How to report

Plain and short, in everyday English, no jargon. For each publish:

- What changed that the owner can see, and where to look for it in the game.
- The live link, and whether it is live.
- Tests: the new ones and what passed; any failure, said exactly, and whether it also failed before.
- What is next.

Never claim a phone, a browser or a test result you did not see. Never talk about release or launch until the owner says the game feels right.

## 8. Technique notes (what fits a phone)

| Technique | Phones | Strong devices |
|---|---|---|
| WebGLRenderer (stay on it; WebGPURenderer costs about 2x the CPU and has no phone benefit yet) | yes | yes |
| MSAA on the canvas, render scale, dynamic resolution governor | yes | yes |
| Sun shadows | one tight map on Low and up, updated every 2 to 3 frames; none on Very Low | SunLight (two cascades, new in three 0.186), chosen at load |
| Baked lightmaps and AO, vertex AO on code-built buildings | yes | yes |
| LightProbeGridWebGL for rooms | only in the scene from load, never toggled (R3.5) | same |
| Tone mapping and per-hour keyframes | yes, set once at load | plus a LUT grade in one merged pass |
| Height fog with sun glow (fog chunk, uniforms only) | yes | yes |
| Bloom | fake glow sprites only | real mip bloom at a high threshold, chosen at load |
| SSAO / GTAO | avoid | N8AO at half resolution, chosen at load |
| SSR and planar mirrors | avoid; cubemap and Fresnel | one planar reflection for the lagoon |
| Wet roads, puddles, ripples, rain streaks, splashes (uniforms) | yes | denser rain, car spray |
| KTX2 textures, meshopt geometry, simplified LODs | yes | yes |
| InstancedMesh, BatchedMesh, merged statics | yes | yes |
| District skyline shells and billboard trees | yes | longer draw distance |
| Vertex animation textures for the crowd | yes | yes |
| Animation blending, look-at, foot IK | player and nearest few | more people |
| Hand-made car pitch, roll, slip, skid marks | yes | yes |
| Rapier physics and ragdolls | avoid | not now (rule 15) |
| Positional audio | equalpower panners, a voice pool of 8 | HRTF on the nearest one or two |
| Draco geometry compression, raymarched volumetrics, ray tracing | avoid | avoid |

Targets:

- A steady 30 fps on A16-class phones. An even pace matters more than a high average: a shader compile or texture upload spike mid-play is worse than a lower frame rate.
- 60 fps on laptops where possible.
- Very Low stays within 250 draw calls and 110k triangles at 360x800.
- Startup stays within 45 s at CPU/4.
