# 07 — Critical Plan Self-Review, Revisions & Execution Schedule

> *"Plan first, look again the plan you make, revise if something not makesense... then code. push to the github repo i provide in this project every schedule you make."*

This document records our **deliberate second-pass review** of Documents `01`–`06` before writing any production code, catching edge cases, contradictions, and gameplay friction early.

---

## 1. Critical Audit & Revisions Applied

### Issue 1 — Enterable Houses vs Bounding-Box Colliders & Terrain Height
- **Initial Flaw**: Standard building colliders use a single rectangle covering the building footprint, which would block the player from walking *inside* the Player House or Adventurer Guild Tavern. Also, walking onto the interior wooden floor could clip with terrain or camera orbit!
- **Revision**:
  1. All enterable buildings (`Player House`, `Guild Tavern`, `Blacksmith Pavilion`) are defined as **4 segmented perimeter wall colliders with an explicit 2.6m doorway gap**, plus small interior furniture colliders (bed, hearth, counter) instead of a solid building box.
  2. Inside the building footprint, `PlayerController` clamps `groundY` to the interior wooden floor (`4.22m`) and smoothly adjusts **Camera Spring-Arm Distance** (`5.5m -> 3.2m`) when stepping indoors so the camera never clips outside the house walls!

### Issue 2 — River & Crystal Lake Crossing vs Getting Trapped
- **Initial Flaw**: The River cuts North-to-South right past Town (`X ≈ 59`). Without deliberate crossing geometry or smooth water exit slopes, players or AI Adventurers chasing mobs could get stuck on steep riverbed banks.
- **Revision**:
  1. Ensure riverbed and lake banks use a gentle `smoothstep` slope (`max slope < 35°`) so players can swim out seamlessly at any point along the bank!
  2. Add **2 Stone Arch Bridges** (`East Bridge at (59, 0)` and `South Ruins Bridge at (-19, 72)`) aligned perpendicular to the river centerline whose elevated deck colliders override `getTerrainHeight` cleanly, allowing dry fast traversal across the river!

### Issue 3 — Monster Count, Overlap & Safe-Zone Exploitation
- **Initial Flaw**: If aggressive mobs spawn too close to Town gates, players entering or leaving Town could get hit right inside Town or kite a Boss into the Safe Zone to cheese it!
- **Revision**:
  1. Enforce a strict **68m Monster Spawn Exclusion Buffer** around `(0, 0)` (Town Safe Zone radius is `50m`, flat plateau `45m`, leaving a calm road & East Bridge perimeter outside every gate).
  2. Any monster whose target steps inside `r <= 50m` (Town Safe Zone) **immediately breaks aggro and enters `LeashReturn`**, regenerating HP back to its home spawn.
  3. **Boss Citadel Arena (`(0, -205)`)** uses a visible energy barrier only once *Illfang* is engaged—if player dies, the barrier unlocks immediately and Illfang resets cleanly so you can never soft-lock!

### Issue 4 — Camera Controls Accessibility (Trackpad vs Mouse vs Action)
- **Initial Flaw**: Requiring `PointerLock` immediately makes clicking inventory, Sword Skill buttons, or testing on laptops/trackpads frustrating. Requiring constant `RMB` drag clashes with `RMB = Guard/Parry`.
- **Revision**:
  1. **Clean Dual Input Mode**:
     - **Action Mode (`V` toggle or click "Lock Camera")**: Full mouse-look camera + `LMB` Attack + `RMB` Guard/Parry.
     - **Free Cursor Mode (Default safe fallback when UI open or `V` untoggled)**: Move with `WASD`, orbit camera effortlessly with `Q/E` OR `Middle/Left-Drag` on empty sky/ground OR `Arrow Keys`, and trigger skills via `1-4` or clicking HUD buttons (`J` Attack, `K` Parry)!
     - Auto-Lock Target (`Tab`) keeps combat effortless even without mouse movement!

### Issue 5 — Performance Budget for 24 Monster Types + 16 AI Players + 1,800 Grass Tufts
- **Initial Flaw**: Calling `new THREE.Mesh(...)` inside monster spawn or grass loops, or allocating `THREE.Vector3` inside `update(dt)` at 60 FPS across 40+ active actors, will cause frame drops and GC pauses.
- **Revision**:
  1. **Shared Geometry & Material Registry (`AssetRegistry`)**: Every cube/cylinder/cone/icosahedron used by character rigs, monster parts, and loot crystals is created **once** and reused by reference.
  2. **Grass & Trees Strictly Instanced**: 1 `InstancedMesh` per tree archetype, 1 `InstancedMesh` for grass (using vertex sway in `onBeforeCompile` shader so zero CPU matrix updates per frame!).
  3. **Strict Scratch Vector Discipline**: `CombatSystem`, `SpatialGrid`, and `AIController` use module-level `_tmpVecA`, `_tmpVecB`, `_tmpVecC` scratch vectors.

### Issue 6 — Dual-Wield Balance & Clear Progression
- **Initial Flaw**: Letting anyone equip two Legendary swords from Lv 1 breaks progression and makes Shields/Spears pointless.
- **Revision**:
  1. Dual-Wielding (`Offhand 1H Sword`) is locked behind **Level 10 Mastery OR owning both Elucidator & Dark Repulser** (iconic SAO moment!).
  2. Shields grant substantial **+DEF, +Max HP, and enhanced Guard stability** (100% block vs heavy Boss slams without stamina break), keeping Paladin/Tank builds uniquely valuable alongside Dual-Blades DPS!

## 2. Second-Pass Implementation & Visual Audit (Schedule 6 Revisions)

After building and visually inspecting Schedules 0–5 in headless WebGL Chromium, we audited the running application and identified 7 concrete issues that do not make sense or degrade smoothness/immersion, revising the plan prior to Schedule 7 coding:

### Issue 7 — Avatar Studio Dual-WebGL Stall, Clipping & Listener Leak
- **Flaw Found**: Opening Avatar Studio kept the main 512m world `engine.render()` running behind the modal, stalling SwiftShader/laptop GPUs for >500ms so the initial hero preview appeared blank on frame 1; the canvas height (`539px`) also exceeded its flex container (`472px`), clipping the pedestal ring, and `window` pointer listeners leaked on every Studio reopen.
- **Revision**: Pause main world rendering while `activeStudio` or `PanelsUI` covers the screen; add a `ResizeObserver` + pulled-back pedestal camera `(0, 1.32, 4.35)`; clean up `window` listeners in `destroy()`.

### Issue 8 — Waystone Fast-Travel Spawns Player Inside Crystal Pillars
- **Flaw Found**: Fast-travel coordinates in `PanelsUI.ts` matched exact Waystone crystal coordinates `(x, z)`, placing the player directly inside the giant rotating cyan Waystone octahedron and obstructing the third-person camera!
- **Revision**: Offset every Waystone arrival coordinate `+3.6m` south (facing North) so the player spawns cleanly beside the Waystone with an unobstructed hero view.

### Issue 9 — Ranger Hood Mesh Occluding Character Eyes (`Silvia`) & Flat Weapon Upgrades
- **Flaw Found**: `headgear: 'hood'` rendered as a solid `BoxGeometry` covering `Z = +0.17`, burying the character's eyes inside the hood mesh; meanwhile `+5..+10` forged weapons showed no visual sheen difference, and Player House's Trophy Wall was a static gold bar rather than the player's actual best weapon.
- **Revision**: Rebuild `hood` as open-front side/top/back hood panels; pass `upgradeLevel` to `buildWeaponMesh` for luminous `+5/+10` glow; render the player's actual `getBestCollectedWeapon()` 3D mesh on the Player House hearth wall; animate both arms during Dual-Wield combos.

### Issue 10 — CPU Water Vertex Loop (`5,329` vertices/frame) & Material Leaks
- **Flaw Found**: `WorldBuilder.ts` mutated `waterPosAttr` on CPU every frame and flagged `needsUpdate = true`; `LootDrop.ts` allocated undisposed `MeshBasicMaterial` on shatter bursts and expired loot drops.
- **Revision**: Move Crystal Lake & River water waves to a GPU `onBeforeCompile` vertex shader (`0 ms` CPU loop); share shatter materials and cleanly dispose expired drop materials.

### Issue 11 — Aquatic Monsters Sinking Underwater & Passive Party Allies
- **Flaw Found**: `river_turtle`, `azure_slime`, and `lake_serpent` used raw `getTerrainHeight`, submerging completely beneath `-2.75m` Crystal Lake water; AI Party Allies followed passively unless skill `[3]` was pressed, and House Chest omitted Artifacts.
- **Revision**: Buoy aquatic mobs near `WATER_LEVEL - 0.55` when over deep water; auto-reset distant chased mobs (`> 95m`) on fast travel; give Party AI Allies active auto-combat strikes against engaged enemies; support both Weapons and Artifacts in the Player House Storage Chest, and add solid interior furniture colliders.

### Issue 12 — Documentation Drift & E2E Shutdown Hang
- **Flaw Found**: `README.md` and `docs/01, 04, 06` still referenced pre-Schedule 5 controls (`1–4` / `R`), and `verify_all.mjs` hung on Chromium GPU process shutdown.
- **Revision**: Synchronize all docs with Schedules 0–7, ensure clean E2E teardown, and expand automated tests to verify Studio rendering, interior house collisions, Forge, Lake swimming, and chest looting.

---

## 3. Third-Pass Visual, Gameplay & Smoothness Audit (Schedule 8 Revisions)

After capturing and visually inspecting live headless WebGL screenshots across Title Screen, Avatar Studio, Sword Haven Plaza, Player House Interior, Crystal Lake, FPP Combat in Emerald Meadows, and the Grand Boss Citadel, we caught 7 subtle visual, physics, and performance flaws to refine before Schedule 9 implementation:

### Issue 13 — Live HUD `backdrop-filter` Blur Bottleneck & Per-Frame Vector Allocation
- **Flaw Found**: Applying `backdrop-filter: blur(12px)` on 6 always-visible HUD strips forces browser compositors to run multi-pass Gaussian blurs over the live 3D WebGL canvas every frame (slowing laptops and software rendering), while `CombatSystem.update` allocated `new THREE.Vector3()` every tick.
- **Revision**: Remove `backdrop-filter` from persistent live HUD panels (retaining crisp high-contrast dark steel glass shading and reserving blur for paused fullscreen overlays), and hoist a reusable `_projVec` in `CombatSystem`.

### Issue 14 — Avatar Hair/Hood Clipping, Scarf/Scabbard Pivot, & Missing Eye/Armor Distinction
- **Flaw Found**: In live renders of *Silvia*, her ponytail cone poked straight through the back of `Ranger Hood`; `Traveler Scarf` neck rings tilted off the neck while running because they pivoted inside `joints.cape`; rigid `Dual Scabbards` and `Wings` flapped 46° like cloth; several of the 8 `armorStyle` options shared identical geometry, and `eyeStyle` from Doc `03` was unimplemented. Meanwhile `metalness: 0.55` without an environment map darkened belts and metallic trims.
- **Revision**: Tuck protruding hair inside `hood`, mount scarf neck ring directly to `torso` while fluttering only the scarf tail, reduce rigid back gear sway, sculpt distinct 3D armor details for all 8 sets, add 4 Eye Expressions (`determined`, `sharp`, `gentle`, `stoic`) + Studio Pose/Weapon preview controls, and balance material metalness/sheen for crisp RPG highlights.

### Issue 15 — Southern Crystal Lake Water Mesh Clip, Unwalkable Fishing Pier & Watermill Bank
- **Flaw Found**: `waterGeo` (`340×340` centered at `(-10, 0)`) ended at `Z = 170`, clipping off the southern shore of Crystal Lake (`Z ≈ 184`). Walking onto the Lake Fishing Pier (`(-52, 112)`) dropped the player into the water because `getWalkableHeight` omitted the pier deck, and the Watermill rested above a sloped riverbank without a stone foundation plinth.
- **Revision**: Expand `waterMesh` to `410×410` at `(-20, 15)` covering `Z ∈ [-190, 220]`, register the Fishing Pier deck in `getWalkableHeight`, and ground the Watermill with a solid riverbank stone plinth.

### Issue 16 — Waystone Camera Obstruction, Tree Overlap on Objectives & Sky/Citadel Silhouettes
- **Flaw Found**: Spawning `+3.6m` directly south of Waystones placed the giant floating crystal dead-center in front of the camera on arrival, and warping to Player House faced North away from the front door; `FoliageInstancer` could spawn oak trees/rocks next to Waystones/Chests; floating `skyRocks` appeared as clipped gray triangles at screen corners, Citadel masonry appeared near-black from the south approach, and `citadelBeacon` bisected the throne tower.
- **Revision**: Offset Waystone arrivals cleanly beside the crystal + pass arrival `yaw` (so Player House warp faces the cottage door!), exclude Waystones/Chests/Seals/Lake Shrine from `canPlaceNature`, sculpt proper flat-topped grassy floating Aincrad sky islands further out (`r = 340`), lift `citadelStone` contrast + spire proportions, place the red Citadel beacon cleanly above the spire, and upgrade instanced grass to 3-blade clusters.

### Issue 17 — FPP-to-TPP Ghost Slash Arc, Lunge/Blink Wall Clip & Sloped Projectiles
- **Flaw Found**: `PlayerController` skipped `animator.update()` while in FPP, freezing `slashTimer` until switching back to TPP and flashing a phantom slash arc; `Q`/`E`/`1`/`X` skill lunges/blinks shifted `player.pos` without resolving `CollisionWorld` or world bounds; horizontal `[R]` Sword Wave projectiles ignored hill slopes.
- **Revision**: Always tick `animator.decayTimers(dt)` (or update cleanly) in FPP, resolve collisions + `getWalkableHeight` + bounds clamp after every lunge/blink, keep `[R]` projectiles tracking `getWalkableHeight + 1.1`, and cancel guard cleanly on attack/skill.

### Issue 18 — Underwater Aquatic Telegraphs & Missing Static Town Service NPCs
- **Flaw Found**: Aquatic monsters (`river_turtle`, `azure_slime`, `lake_serpent`) placed their red telegraph ring below `WATER_LEVEL`, hiding timed parry cues; Town service landmarks (Blacksmith, Merchant, Tavern) lacked visible static NPCs.
- **Revision**: Project aquatic telegraph rings at `Math.max(WATER_LEVEL + 0.06, pos.y + 0.08)`, add Safe Zone + collision checks to monster leash return, and place 4 named static Town Service NPCs (*Guild Commander*, *Lisbeth*, *Agil*, *Argo*).

### Issue 19 — Inventory Unequip, Duplicate Artifact Stash & Quest Claim Sync
- **Flaw Found**: Players could not unequip Offhand gear or Artifact slots, duplicate artifacts were over-filtered when stashing to the House Chest, and claiming quest rewards that leveled up or granted better weapons did not refresh the Trophy Wall or refill HP/SP.
- **Revision**: Add `Unequip` controls for Offhand and Artifacts, count equipped occurrences accurately in House Chest stash, and sync `rebuildPlayerGear()` + level-up restore on quest claims.

---

## 4. Finalized GitHub Milestone Push Schedule

Every schedule is verified (TypeScript check, build, automated tests) and **pushed to `origin` (`czejeje-zeft/MMORPG-sword-God`)** upon completion:

| Schedule | Milestone Name | Deliverables | Verification Gate |
| :---: | :--- | :--- | :--- |
| **Schedule 0** | **Planning & Architecture** | `README.md` + `docs/01` through `07` (Concept, Flowcharts, World, 12 Avatars, 24 Monsters, 18 Weapons, 12 Artifacts, Review) | Spec completeness & consistency review -> Push |
| **Schedule 1** | **3D Engine & Open World** | Vite + TS + Three.js setup, Performance Core (`SpatialGrid`, `ObjectPool`), Analytical Terrain, River & Crystal Lake, 12 Buildings, Instanced Foliage | `tsc` + `vite build` + Terrain Math Unit Tests -> Push |
| **Schedule 2** | **Avatars, Customization & AI World** | Modular 3D Rig, **12 Playable Presets**, **Avatar Studio UI**, Swimming, Interior Camera, **14 Roaming AI Adventurers** + **Party Switch** | `tsc` + `vite build` + Avatar tests -> Push |
| **Schedule 3** | **Bestiary (24 Mobs), Combat & Drops** | **24 Monster Species** + **Illfang Boss (3 Phases)**, Combat System, **18 Weapons + 12 Artifacts**, **3D Loot Drops**, Blacksmith `+1..+10` | `tsc` + `vite build` + Combat & Loot tests -> Push |
| **Schedule 4** | **Quests, Audio, Housing, MP & Polish** | 6 Story Quests + Guild Bounties, Web Audio SFX, World Chat, Optional WebSocket Server, Save/Load, E2E Suite | Full Unit + Headless Chrome E2E -> Push |
| **Schedule 5** | **POV, Ergonomic Combat & Objectives** | 360° Eye-Aligned TPP & FPP Viewmodel, Minimalist HUD Drawer, 7 Ergonomic Skills (`Q,E,R,1,2,3,X`), 3 Floor Seals & 8 World Chests | `tsc` + `vite build` + E2E POV/Skill check -> Push |
| **Schedule 6** | **Plan Audit & Doc Synchronization** | Revise `README.md` & `docs/01, 04, 06, 07` to resolve control/architecture drift & document Schedule 7 audit fixes | Full doc consistency & link verification -> Push |
| **Schedule 7** | **Performance, Visual Polish & Full Verification** | Fix Studio 3D framing/render pause, Waystone offset, Hood/Weapon sheen, Trophy Wall, GPU Water Shader, Aquatic mobs, Combat Party AI, Artifact Chest | `tsc` + `vite build` + 16 Unit Tests + Clean E2E -> Push |
| **Schedule 8** | **Third-Pass Visual & Code Plan Audit** | Audit live screenshots + code; sync `docs/02`–`07` (`server/index.js`, `[3]` Switch, `+12%` Forge, Issues 13–19 plan) | Doc consistency & audit sign-off -> Push |
| **Schedule 9** | **Deep Visual, World, Avatar & Smoothness Polish** | Implement Issues 13–19 (HUD blur optimization, 4 Eye Styles, 8 distinct Armors, Hair/Hood & Scarf fixes, Studio Pose/Weapon preview, Lake bounds & walkable Pier, Sky Islands, Citadel contrast, 4 Town NPCs, Lunge collision & FPP slash fix, Unequip & Quest sync) | `tsc` + `vite build` + Expanded Unit Tests + Clean E2E + Visual Screenshot Audit -> Final Push |
