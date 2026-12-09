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

## 3. Finalized GitHub Milestone Push Schedule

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
| **Schedule 7** | **Performance, Visual Polish & Full Verification** *(Complete)* | Fix Studio 3D framing/render pause, Waystone offset, Hood/Weapon sheen, Trophy Wall, GPU Water Shader, Aquatic mobs, Combat Party AI, Artifact Chest, Expanded E2E + Visual Inspection | `tsc` + `vite build` + 16 Unit Tests + Clean E2E + Visual Screenshot Audit -> Final Push |
