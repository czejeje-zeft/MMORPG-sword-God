# 06 — Technical Architecture, 60 FPS Performance & Multiplayer Protocol

## 1. Technology Stack

- **Frontend 3D Engine**: **Three.js** (`three`) + **TypeScript** + **Vite**
- **UI Layer**: Lightweight vanilla TypeScript DOM/CSS translucent HUD & modal panels layered cleanly over the `<canvas>` (zero heavy React re-render overhead during 60 FPS frame ticks!).
- **Audio Engine**: Procedural **Web Audio API Synthesizer** (sword whooshes, metallic clangs, parry rings, UI SAO clicks, footstep/water splashes, level-up fanfares, peaceful town flute/chords & intense boss synth pulse — zero bloated MP3 downloads!).
- **Optional Multiplayer Server**: **Node.js + `ws` (WebSocket)** lightweight room sync server (`server/index.ts`), with seamless auto-fallback to **Offline / AI-Populated MMORPG Mode** when running standalone.
- **Testing & Verification**: **Vitest** (unit tests for math, loot, combat, terrain, save serialization) + **Playwright + Headless Chrome** (real WebGL 3D render, FPS check, UI flows, zero console errors).

---

## 2. Project Directory Architecture

```
MMORPG-sword-God/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── docs/                                # Schedule 0 planning docs
├── server/
│   └── index.js                         # Optional Node WebSocket MP sync server
├── src/
│   ├── main.ts                          # Entry point & Title -> Game bootstrap
│   ├── core/
│   │   ├── Engine.ts                    # Three.js Renderer, Camera, Resize, Quality Tiers
│   │   ├── Loop.ts                      # Clamped delta loop, FPS monitor, subsystem ticks
│   │   ├── InputManager.ts              # Keyboard, Mouse, Pointer-Lock / Drag Camera
│   │   ├── AudioSystem.ts               # Procedural Web Audio SFX & Ambient BGM
│   │   ├── SpatialGrid.ts               # 32m x 32m Spatial Hash for O(1) queries
│   │   ├── ObjectPool.ts                # Pre-allocated particles, slash arcs, dmg text
│   │   └── SaveSystem.ts                # LocalStorage save/load + JSON validation
│   ├── data/
│   │   ├── characters.ts                # 12 Playable Base Archetypes + Customization enums
│   │   ├── monsters.ts                  # 24 Monster Species + Boss phase definitions
│   │   ├── weapons.ts                   # 18 Weapon specs & Sword Skill mappings
│   │   ├── artifacts.ts                 # 12 Artifacts & passive/trigger handlers
│   │   └── quests.ts                    # 6 Story Quests + Repeatable Guild Bounties
│   ├── world/
│   │   ├── terrainMath.ts               # Deterministic height, river curve, lake, safe zone
│   │   ├── WorldBuilder.ts              # Terrain vertex colors, water shader, skybox/castle
│   │   ├── Buildings.ts                 # 12 Houses/Structures + Enterable Interior Zones
│   │   ├── FoliageInstancer.ts          # InstancedMesh trees, grass, rocks, lanterns
│   │   └── Waystones.ts                 # Fast-travel Waystones & World Chests
│   ├── entities/
│   │   ├── AvatarRig.ts                 # Modular articulated 3D character mesh builder
│   │   ├── AvatarAnimator.ts            # Walk, run, swim, attack, parry, roll animations
│   │   ├── PlayerController.ts          # Movement, slide collision, swim, camera clamp
│   │   ├── MonsterEntity.ts             # 24 procedural 3D monster rigs & AI state machine
│   │   ├── AIAdventurer.ts              # Roaming AI MMORPG players & Party Switch ally
│   │   └── LootDrop.ts                  # 3D glowing dropped weapons/artifacts/chests
│   ├── systems/
│   │   ├── CombatSystem.ts              # Hitboxes, Sword Skills, Parry, Artifacts, Boss phases
│   │   ├── InventorySystem.ts           # Bag, Equipment, Blacksmith +1..+10, Chest stash
│   │   ├── QuestSystem.ts               # Objective tracking, rewards, NPC interaction
│   │   └── MultiplayerClient.ts         # WebSocket sync client (optional graceful fallback)
│   └── ui/
│       ├── HudManager.ts                # SAO HP/SP/Stamina, Boss multi-bar, Minimap, Hotbar
│       ├── AvatarStudioUI.ts            # Live 3D preview & full character customization UI
│       ├── PanelsUI.ts                  # Inventory, Forge, Shop, Quests, House Chest, Map
│       └── TitleScreenUI.ts             # Live background camera, New/Continue/Settings
└── tests/
    ├── terrainAndWorld.test.ts
    ├── combatAndDrops.test.ts
    └── e2e/browser.spec.mjs
```

---

## 3. 60 FPS Performance Engineering Budgets

To deliver the user's strict priority (*"i prefered it's game can run smoothly"*):

| Subsystem | Budget / Constraint | Optimization Technique |
| :--- | :--- | :--- |
| **Draw Calls** | `< 140` draw calls total in view | `InstancedMesh` for 350 pines, 200 oaks, 1,800 grass tufts, 220 rocks, 80 lanterns; shared `MeshStandardMaterial` cache |
| **Textures & Assets** | `< 15 MB` total memory; `< 1.5s` boot | Procedural 128×128 / 256×256 `CanvasTexture` generators (cobble, wood, grass, water normals) cached once |
| **Collision & Queries** | `< 0.5 ms` per frame | `SpatialGrid(cellSize=24m)` — Player & AI only test obstacles/mobs in 3×3 adjacent cells |
| **GC Allocations** | `0` dynamic mesh/vector churn per frame | Pre-allocated scratch `Vector3/Matrix4/Quaternion` + `ObjectPool` for particles, slash ribbons, and damage numbers |
| **AI & Animations** | `< 1.5 ms` per frame | Distance LOD: Mobs `< 65m` animate every frame; `65m–120m` update at 15Hz; `> 120m` sleep/cull mesh visibility |
| **Graphics Presets** | User-selectable **Low / Medium / High** | Adjusts `pixelRatio` (1.0 / 1.5 / 2.0), shadow map (`off / 1024 / 2048`), grass count (`25% / 60% / 100%`), fog radius |

---

## 4. Optional WebSocket Multiplayer Protocol (`server/index.js`)

When `npm run server` is running alongside `npm run dev`, clients connect via `ws://localhost:3001`:
- **`join`**: Sends `{ playerId, name, avatarConfig, level, weaponId }`.
- **`state`** (15 Hz throttled): Sends `{ x, y, z, yaw, animState, hpRatio, weaponId }`.
- **`attack`**: Broadcasts swing / Sword Skill VFX cues to nearby players.
- **`chat`**: Global & proximity Town/World chat messages.
- If no server is reachable, `MultiplayerClient` cleanly switches to `OFFLINE_AI_MMO` mode in `< 400ms` with zero error spam, letting the 14+ AI Adventurers keep the world populated!
