# 06 — Technical Architecture, 60 FPS Performance & Multiplayer Protocol

## 1. Technology Stack

- **Frontend 3D Engine**: **Three.js** (`three`) + **TypeScript** + **Vite**
- **UI Layer**: Lightweight vanilla TypeScript DOM/CSS translucent HUD & modal panels layered cleanly over the `<canvas>` (zero heavy React re-render overhead during 60 FPS frame ticks!).
- **Audio Engine**: Procedural **Web Audio API Synthesizer** (sword whooshes, metallic clangs, parry rings, UI SAO clicks, footstep/water splashes, level-up fanfares, peaceful town flute/chords & intense boss synth pulse — zero bloated MP3 downloads!).
- **Optional Multiplayer Server**: **Node.js + `ws` (WebSocket)** lightweight room sync server (`server/index.js`), with seamless auto-fallback to **Offline / AI-Populated MMORPG Mode** when running standalone.
- **Testing & Verification**: **Vitest** (unit tests for math, loot, combat, terrain, save serialization) + **Playwright + Headless Chrome** (real WebGL 3D render, FPS check, UI flows, zero console errors).

---

## 2. Project Directory Architecture

```
MMORPG-sword-God/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── docs/                                # Master planning & audit documentation (01..07)
├── server/
│   └── index.js                         # Optional Node WebSocket MP sync server
├── src/
│   ├── main.ts                          # Entry point, Title -> Game loop, Save/Load & Hotkeys
│   ├── core/
│   │   ├── Engine.ts                    # Three.js Renderer, Camera, Resize, Quality Tiers
│   │   ├── AudioSystem.ts               # Procedural Web Audio SFX (Slash, Parry, Loot, LevelUp)
│   │   ├── SpatialGrid.ts               # 20m Spatial Hash Grid & Circle/AABB Slide Colliders
│   │   └── ObjectPool.ts                # Zero-GC fixed-capacity pool utility
│   ├── data/
│   │   ├── characters.ts                # 12 Playable Base Archetypes + Customization palettes
│   │   ├── monsters.ts                  # 24 Monster Species + Boss phase definitions
│   │   ├── weapons.ts                   # 18 Weapons + 7-Slot Weapon-Adaptive Sword Skills
│   │   ├── artifacts.ts                 # 12 Artifacts & passive/triggered relic powers
│   │   └── quests.ts                    # 6 Story Quests + Repeatable Guild Bounty
│   ├── world/
│   │   ├── terrainMath.ts               # Deterministic height, river curve, lake, safe zone, interiors
│   │   ├── ProceduralTextures.ts        # Cached procedural 128x128 CanvasTextures & materials
│   │   ├── WorldBuilder.ts              # Terrain vertex colors, GPU water shader, skybox/Floor 2
│   │   ├── Buildings.ts                 # 12 Houses/Structures, Enterable Interiors, Waystones, Bridges, NPCs
│   │   ├── FoliageInstancer.ts          # InstancedMesh trees, 3-blade GPU-sway grass, rocks, lanterns
│   │   └── WorldObjectives.ts           # 3 Biome Floor Seals + 8 World Treasure Chests
│   ├── entities/
│   │   ├── AvatarRig.ts                 # Modular articulated 3D character mesh builder (8 armors, 4 eyes)
│   │   ├── AvatarAnimator.ts            # Walk, run, swim, attack, parry, roll animations
│   │   ├── PlayerController.ts          # 360° Eye-aligned TPP/FPP movement, Viewmodel, Swim, Collisions
│   │   ├── MonsterEntity.ts             # 24 procedural 3D monster rigs & AI state machine
│   │   ├── AIAdventurer.ts              # 14 Roaming AI MMORPG players & Party Switch allies
│   │   └── LootDrop.ts                  # 3D glowing dropped weapons/artifacts + Polygon Shatter
│   ├── systems/
│   │   ├── CombatSystem.ts              # Hitboxes, 7 Skills, Parry, Projectiles, Artifacts, Boss phases
│   │   ├── InventorySystem.ts           # Bag, Equipment, Blacksmith +1..+10, House Chest stash
│   │   ├── QuestSystem.ts               # Objective tracking, rewards, save/load hydration
│   │   └── MultiplayerClient.ts         # WebSocket sync client (optional graceful fallback)
│   ├── styles/
│   │   └── main.css                     # Translucent SAO HUD, Studio & Modal styling
│   └── ui/
│       ├── HudManager.ts                # Minimalist HUD, Minimap, Collapsible Drawer, Target/Boss bars
│       ├── AvatarStudioUI.ts            # Live 3D preview & full character customization UI
│       ├── PanelsUI.ts                  # Inventory, Forge, Shop, Quests, House Chest, Map, Bestiary
│       └── TitleScreenUI.ts             # Live background camera, Continue / New Character
└── tests/
    ├── terrainAndWorld.test.ts          # Terrain, bridges, pier, interiors, spawn & chest safety tests
    ├── avatarsAndRig.test.ts            # 12 Presets, 18 Weapons, 12 Artifacts, 7-Skill tests
    ├── combatAndDrops.test.ts           # Bestiary, Forge +1..+10, Dual Blades & Relic tests
    ├── questsAndAudio.test.ts           # Quest tracking & repeatable bounty tests
    └── e2e/verify_all.mjs               # Playwright Headless Chrome WebGL E2E suite
```

---

## 3. 60 FPS Performance Engineering Budgets

To deliver the user's strict priority (*"i prefered it's game can run smoothly"*):

| Subsystem | Budget / Constraint | Optimization Technique |
| :--- | :--- | :--- |
| **Draw Calls** | `< 140` draw calls total in view | `InstancedMesh` for 360 pines, 210 oaks, 1,600 3-blade grass tufts, 220 rocks, 16 lanterns; shared `MaterialBank` cache |
| **Water & Grass Motion** | `0 ms` CPU vertex loops per frame | GPU `onBeforeCompile` vertex shaders drive both grass wind sway and Crystal Lake / River waves! |
| **HUD Compositing** | Zero per-frame blur pass overhead | Live gameplay HUD panels use crisp alpha steel-glass without continuous `backdrop-filter: blur` over WebGL; blur reserved for paused modal screens |
| **Modal / Studio Rendering** | Zero background waste | Suspends main world `engine.render()` while fullscreen Avatar Studio or Modal panels cover viewport |
| **Textures & Assets** | `< 15 MB` total memory; `< 1.5s` boot | Procedural 128×128 `CanvasTexture` generators (cobble, stone, wood, plaster, roof) cached once |
| **Collision & Queries** | `< 0.5 ms` per frame | `SpatialGrid(cellSize=20m)` — Player, AI, & Monsters only test obstacles in adjacent cells |
| **GC & GPU Memory** | Zero material/vector churn | Shared `LootDrop` shatter materials, scratch `Vector3` reuse in `CombatSystem` / `AIAdventurer` / `MonsterEntity`, full disposal on despawn |
| **AI & Animations** | `< 1.5 ms` per frame | Distance LOD: Mobs `> 95m` and non-party AI `> 110m` cull visibility and reset gracefully |
| **Graphics Presets** | User-selectable **Low / Medium / High** | Adjusts `pixelRatio` (1.0 / 1.5 / 2.0), shadow map (`off / 1024 / 2048`), grass count (`25% / 65% / 100%`), fog radius |

---

## 4. Optional WebSocket Multiplayer Protocol (`server/index.js`)

When `npm run server` is running alongside `npm run dev`, clients connect via `ws://localhost:3001`:
- **`join`**: Sends `{ playerId, name, avatarConfig, level, weaponId }`.
- **`state`** (15 Hz throttled): Sends `{ x, y, z, yaw, animState, hpRatio, weaponId }`.
- **`attack`**: Broadcasts swing / Sword Skill VFX cues to nearby players.
- **`chat`**: Global & proximity Town/World chat messages.
- If no server is reachable, `MultiplayerClient` cleanly switches to `OFFLINE_AI_MMO` mode in `< 400ms` with zero error spam, letting the 14+ AI Adventurers keep the world populated!
