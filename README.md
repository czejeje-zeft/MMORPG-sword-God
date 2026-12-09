# Sword God Online: Chronicles of Aethelgard (3D Open-World MMORPG)

An original **3D Open-World Action MMORPG** inspired by *Sword Art Online (SAO)* — built for smooth 60 FPS performance in modern browsers using **Three.js**, **TypeScript**, **Vite**, and an optional **Node.js WebSocket Multiplayer Server**.

> **Project Status**: **Schedules 0–8 Verified · Schedule 9 Visual & Smoothness Polish Planned**

---

## Key Features Implemented

- **3D Open-World Aincrad Realm (512m × 512m)**:
  - **Town of Beginnings (*Sword Haven*)**: Cobblestone central plaza, Monument of Life fountain, Safe Zone barrier (`r = 50m`), Blacksmith Forge, Merchant Shop, Adventurer Guild Tavern, Citizen Cottages, Watchtowers & Gates, plus an **Enterable Player House** (`-28, 22`) with Bed (heal & save), Storage Chest, and Wardrobe Mirror!
  - **Whispering Pine & Ancient Oak Forest**: Instanced pine & broadleaf/spirit trees, swaying wind grass, and Ranger Outpost.
  - **Crystal Lake & Winding River**: Analytical riverbed & basin with GPU wave shader, rotating Riverside Watermill, Walkable Fishing Pier + Rowboat, Waterfall cliff, and two **Stone Arch Bridges** plus full swimming physics.
  - **3 Floor Seals, 8 World Chests & Grand Labyrinth Citadel**: Break the 3 biome Floor Seals (*Emerald Meadows*, *Whispering Forest*, *Lake & Ruins*), discover 8 hidden chests, and challenge Floor 1 Boss **Illfang the Kobold Lord**.
  - **Dynamic Day/Night Skybox & 360° TPP / FPP POV**: Floating Aincrad Floor 2 sky island, stars at dusk/night, glowing town lanterns, and smooth scroll/key toggle between Over-the-Shoulder **TPP** and First-Person **FPP** with a 3D Weapon Viewmodel!
- **12 Playable Character Archetypes + Deep Modular 3D Customization**:
  - Pick from 12 Hero Presets (*Kuroha, Ashelia, Kaelen, Silvia, Ryuji, Lyra, Vexen, Freya, Thorne, Iris, Aegis, Sora*) and customize body build, 10 hairstyles, 4 eye expressions, hair/skin/eye colors, 8 armor sets, 3-channel RGB dyes, headgear, and back accessories in the live 3D **Avatar Studio**.
  - **14 Living AI Adventurers** patrol the world and can join your **Party (`[3]` Overdrive & Switch! combo attack)**.
- **24 Distinct 3D Monster Species + Boss Phases**:
  - Tier 1–4 monsters across Meadows, Forest, Lake, Ruins, and Highlands, plus Mini-Bosses (*Nepenthes Queen*, *Nicholas the Frost Sentinel*) and 3-Bar SAO Boss **Illfang the Kobold Lord** (draws his glowing Nodachi Katana in Phase 3!).
- **18 Weapons, 12 Equippable Artifacts, 3D Loot Drops & Blacksmith `+1..+10`**:
  - Monsters burst into SAO polygon shards and drop glowing 3D loot beams (`Col`, `Materials`, `Potions`, `Weapons`, `Artifacts`).
  - Unlock **Dual Blades (`Starburst Stream`)** at Level 10 or by owning *Elucidator* + *Dark Repulser*.
- **Story Quests, Guild Bounties, Web Audio SFX & Optional Multiplayer**:
  - 6 Main Floor Quests + Repeatable Guild Bounty, procedural Web Audio SFX (`Mute/Unmute`), World Chat (`[Enter]`), `localStorage` save persistence, and optional WebSocket server (`npm run server`).

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Run in development mode
npm run dev

# 3. Optional: Launch Multiplayer WebSocket sync server (port 3001)
npm run server

# 4. Run unit tests, production build & E2E verification
npm test
npm run build
npm run e2e
```

---

## Controls

| Action | Input |
| :--- | :--- |
| Move / Sprint / Dodge | `W` `A` `S` `D` · Hold/Tap `Shift` |
| Jump / Swim Up | `Space` |
| Look 360° | `Mouse Drag` · `Arrow Keys` · `Menu -> Mouse Look` |
| Toggle TPP ↔ FPP POV | `V` · `F5` · `Scroll Wheel In/Out` |
| Light Attack (3-Hit Combo) | `Left Click` (Click or Hold) or `J` |
| Guard / Timed Parry | `Right Click` (Hold) or `K` |
| Active Skills (1–6) | `Q` (Lunge), `E` (360° AoE), `R` (Wave), `1` (Blink), `2` (Heal/Aegis), `3` (Overdrive + Switch!) |
| SAO Ultimate Burst (100% Soul) | `X` or `4` |
| Target Lock-On | `Tab` or `T` |
| Interact / Chest / Loot Pickup | `F` |
| Healing Potion / TP Crystal | `5` / `6` |
| Panels (Gear, Map, Quests, Avatar) | `I`, `M`, `L`, `C` |
| World Chat | `Enter` |

---

## Planning Documentation (`docs/`)

| Document | Contents |
| :--- | :--- |
| [01 — Concept & Game Flow](docs/01_CONCEPT_AND_GAME_FLOW.md) | Vision, SAO design pillars, game loop, UI architecture, & Mermaid flowcharts |
| [02 — World & Environment](docs/02_WORLD_AND_ENVIRONMENT.md) | 512m² map blueprint, deterministic heightfield, river/lake math, enterable houses |
| [03 — Avatar & Customization](docs/03_AVATAR_AND_CUSTOMIZATION.md) | Modular 3D rig hierarchy, 12 character presets, dye/outfit matrix, AI players & Party Switch |
| [04 — Bestiary & Combat](docs/04_BESTIARY_AND_COMBAT.md) | Complete 24-monster table, AI state machine, Sword Skills, Parry, Boss phases |
| [05 — Weapons, Artifacts & Economy](docs/05_WEAPONS_ARTIFACTS_ECONOMY.md) | 18 weapons, 12 artifacts, drop tables, Blacksmith +1..+10, quests, player housing |
| [06 — Architecture & Performance](docs/06_ARCHITECTURE_AND_PERFORMANCE.md) | Folder structure, 60 FPS instancing/pooling budgets, spatial grid, WebSocket multiplayer |
| [07 — Plan Review & Schedule](docs/07_PLAN_REVIEW_AND_SCHEDULE.md) | Critical design self-audit, revisions applied before coding, & GitHub push schedule |
