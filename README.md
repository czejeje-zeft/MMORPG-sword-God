# Sword God Online: Chronicles of Aethelgard (3D Open-World MMORPG)

An original **3D Open-World Action MMORPG** inspired by *Sword Art Online (SAO)* — built for smooth 60 FPS performance in modern browsers using **Three.js**, **TypeScript**, **Vite**, and an optional **Node.js WebSocket Multiplayer Server**.

> **Project Status**: **Schedule 0 — Master Planning & Architecture Complete**
> Follow the development milestones across the `docs/` specifications.

---

## Core Highlights

- **3D Open-World Aincrad-Inspired Realm (512m × 512m)**:
  - **Town of Beginnings (*Sword Haven*)**: Cobblestone central plaza, Monument of Life fountain, Safe Zone barrier, Blacksmith Forge, Guild Tavern, Potion Shop, and **enterable 3D Houses** including an upgradable **Player Home**.
  - **Whispering Pine & Ancient Oak Forest**: Dense instanced foliage, spirit shrine, fallen logs, kobold camps, and forest clearings.
  - **Crystal Lake & Winding River**: Animated water shaders, stone bridges, waterfall cliffs, wooden docks, and swimming mechanics.
  - **Obsidian Highlands & Grand Boss Citadel**: Towering spire housing Floor 1 Boss *Illfang the Kobold Lord*.
  - **Dynamic Day/Night Skybox**: Floating Aincrad-inspired sky castle silhouette, sunrise/sunset lighting, and glowing town lanterns at dusk.
- **12 Playable Character Archetypes + Deep Modular 3D Customization**:
  - Exceeds 10 base presets (*Black Swordsman, Lightning Rapier, Crimson Paladin, Emerald Ranger, Katana Ronin, Dawn Cleric, Shadow Assassin, Valkyrie Lancer, Berserker Axe, Crystal Spellblade, Golden Commander, Sky Wanderer*).
  - Full modular 3D avatar studio: body build, 10 hairstyles, face/eye styles, 8 armor sets, cloaks/headgear, custom RGB/HSL armor dyes, and visible equipped weapons/shields/artifacts.
  - Live AI MMORPG adventurers roam the open world, battle monsters, gather in town, and join your **Party ("Switch!" combo system)**.
- **24 Distinct 3D Monster Species + Field Mini-Bosses + Floor 1 Boss**:
  - Exceeds 20 unique monsters across 5 difficulty tiers with custom 3D rigs, attack telegraphs, aggro leashing, and biome spawns.
- **18 Weapons, 12 Equippable Artifacts, Real 3D Mob Loot Drops**:
  - Monsters shatter into SAO-style polygon shards and drop physical glowing loot crystals/chests in the world.
  - Artifacts grant passive/active relic effects (e.g., *Phoenix Tear Auto-Revive*, *Thunderclap Signet*, *Vampiric Fang*, *Windstrider Feather*) and render floating orbital/talisman VFX.
- **Smooth Performance Architecture**:
  - `InstancedMesh` rendering for trees, grass, rocks, and props; spatial grid $O(1)$ lookups; pre-allocated object pools (zero GC stutter); LOD AI throttling; and configurable Low/Medium/High quality presets.

---

## Planning Documentation Index

| Document | Contents |
| :--- | :--- |
| [01 — Concept & Game Flow](docs/01_CONCEPT_AND_GAME_FLOW.md) | Vision, SAO design pillars, game loop, UI architecture, & Mermaid flowcharts |
| [02 — World & Environment](docs/02_WORLD_AND_ENVIRONMENT.md) | 512m² map blueprint, deterministic heightfield, river/lake math, enterable houses |
| [03 — Avatar & Customization](docs/03_AVATAR_AND_CUSTOMIZATION.md) | Modular 3D rig hierarchy, 12 character presets, dye/outfit matrix, AI players & Party Switch |
| [04 — Bestiary & Combat](docs/04_BESTIARY_AND_COMBAT.md) | Complete 24-monster table, AI state machine, Sword Skills, Parry, Boss phases |
| [05 — Weapons, Artifacts & Economy](docs/05_WEAPONS_ARTIFACTS_ECONOMY.md) | 18 weapons, 12 artifacts, drop tables, Blacksmith +1..+10, quests, player housing |
| [06 — Architecture & Performance](docs/06_ARCHITECTURE_AND_PERFORMANCE.md) | Folder structure, 60 FPS instancing/pooling budgets, spatial grid, WebSocket multiplayer |
| [07 — Plan Review & Schedule](docs/07_PLAN_REVIEW_AND_SCHEDULE.md) | Critical design self-audit, revisions applied before coding, & GitHub push schedule |

---

## Milestone Schedule

1. **Schedule 0 (Current)**: Complete Game Plan, Flowcharts, World/Avatar/Bestiary Specs, Self-Review & Revision -> GitHub Push
2. **Schedule 1**: Core Engine, Deterministic 3D World (Terrain, River, Lake, Forest, Town, Enterable Houses), Water/Skybox & FPS Pipeline -> GitHub Push
3. **Schedule 2**: Modular 3D Avatar Rig, 12 Base Characters, Full Customization Studio, Swimming/Interiors, AI MMORPG Players & Party System -> GitHub Push
4. **Schedule 3**: 24 Monsters + Floor Boss, Spatial Combat, Sword Skills & Parry, 18 Weapons, 12 Artifacts, 3D Loot Drops & Upgrade Forge -> GitHub Push
5. **Schedule 4**: Quests, Economy, Player House Gameplay, Web Audio SFX/BGM, Optional WebSocket Multiplayer, Save System & Automated Tests -> GitHub Push
