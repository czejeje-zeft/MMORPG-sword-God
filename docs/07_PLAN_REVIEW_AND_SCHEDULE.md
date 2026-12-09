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

---

## 2. Finalized GitHub Milestone Push Schedule

Every schedule will be verified (TypeScript check, build, automated tests) and **pushed to `origin` (`czejeje-zeft/MMORPG-sword-God`)** upon completion:

| Schedule | Milestone Name | Deliverables | Verification Gate |
| :---: | :--- | :--- | :--- |
| **Schedule 0** | **Planning & Architecture** *(Now)* | `README.md` + `docs/01` through `07` (Concept, Flowcharts, World, 12 Avatars, 24 Monsters, 18 Weapons, 12 Artifacts, Review) | Spec completeness & consistency review -> Push to GitHub |
| **Schedule 1** | **3D Engine & Open World** | Vite + TS + Three.js setup, Performance Core (`SpatialGrid`, `ObjectPool`, `Loop`), Analytical Terrain, Animated River & Crystal Lake, 12 Buildings (Enterable Houses + Bridges), Instanced Forest/Meadows/Rocks, Skybox & Day/Night | `tsc` + `vite build` + Terrain Math Unit Tests + Playwright WebGL render check -> Push to GitHub |
| **Schedule 2** | **Avatars, Customization & AI World** | Modular 3D Rig, **12 Playable Character Presets**, Full **Avatar Studio UI** (Body/Hair/Face/Outfit/Dyes/Accessories), Player Movement/Swim/Interiors/Camera, **14+ Roaming AI Adventurers** + **Party Switch** | `tsc` + `vite build` + Avatar Studio & Interior Collision browser check -> Push to GitHub |
| **Schedule 3** | **Bestiary (24 Mobs), Combat & Drops** | **24 Monster Species** + **Illfang Boss (3 Phases)**, Combat System (`LMB`, `1-4 Sword Skills`, `Parry`, `Dodge`, `Switch`), **18 Weapons + 12 Artifacts**, **3D Ground Loot Drops**, Blacksmith Upgrade `+1..+10`, Inventory/HUD | `tsc` + `vite build` + Combat & Loot Unit Tests + Playwright Boss/Mob check -> Push to GitHub |
| **Schedule 4** | **Quests, Audio, Housing, MP & Polish** | 6 Story Quests + Guild Bounties, NPC Shops & Tavern, Player House Bed/Chest/Mirror/Trophy, Procedural Web Audio SFX/BGM, Optional WebSocket Server, Save/Load, Quality Presets & Final E2E Suite | Full Unit + Headless Chrome 60fps & End-to-End Verification -> Final Push to GitHub |
