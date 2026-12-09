# Sword God Online (v2) — Master Milestones & Engineering Schedule

> **Repository**: `czejeje-zeft/MMORPG-sword-God` (`main`)
> **Architecture**: Go 1.24 Authoritative Server + SQLite/PostgreSQL ACID RMT Ledger + Godot 4.3+ Realistic 3D Desktop Client (`\$0` Free Stack)
> **Rule**: Every completed Schedule MUST pass automated tests/verification and be **committed & pushed to `origin/main`** before moving to the next Schedule.

---

## High-Level Milestone Roadmap

```mermaid
flowchart LR
    M0["Milestone 0 (Schedule 0): Master Bible, Skills & v2 Repo Replacement"] --> M1["Milestone 1 (Schedule 1): Go Server Core, Spatial Grid, RMT Double-Entry Ledger, Safe Rest & Permadeath"]
    M1 --> M2["Milestone 2 (Schedule 2): 156-NPC Living Society/Economy, 24-Species Monster Ecosystem & Witness/Knight Law"]
    M2 --> M3["Milestone 3 (Schedule 3): Classless 27-Skill Focus Engine, Parry/Sword-Skill Combat & 3-Channel Opus Voice Relay"]
    M3 --> M4["Milestone 4 (Schedule 4): Godot 4.3+ Seamless 3.5km² World, Desa Pemula Buildings, 3 Dungeons & One-Time Character Creator"]
    M4 --> M5["Milestone 5 (Schedule 5): Client-Server Full Gameplay, Request-to-Talk & Combat Voice UI, Combat/Trade/Motel/Academy UX"]
    M5 --> M6["Milestone 6 (Schedule 6): 100-Bot Full-World Stress Test, Security Audit & 1-Command VPS Deployment Bundle"]
    M6 --> M7["Milestone 7 (Schedule 7-8): Live Godot Verification, 18 GLB Models, Poly Haven PBR & Animated Shaders"]
    M7 --> M8["Milestone 8 (Schedule 9): Plan Audit, Flowcharts, 12 Avatars, 24 Monster Loot Atlas & Protocol Spec"]
    M8 --> M9["Milestone 9 (Schedule 10): Full Live Server Gameplay, Loot/Artifacts/Weapons, Knight Pursuit & Skill DB"]
    M9 --> M10["Milestone 10 (Schedule 11): 12 Customizable Avatars, 9 Layers, 24 3D Monsters, Bridges, HLOD & Colliders"]
    M10 --> M11["Milestone 11 (Schedule 12): Full In-Game Trade/Loot/Skill/Journal/Duel UX & E2E Integration Verification"]
    M11 --> M12["Milestone 12 (Schedule 13): Second-Pass Audit, World Overlap Fixes, Crafting/Gathering & Weapon-Skill Flowcharts"]
    M12 --> M13["Milestone 13 (Schedule 14): Server Parity, Weapon-Class Skills & Bows, Open-World Gathering & Artisan Crafting"]
    M13 --> M14["Milestone 14 (Schedule 15): Client 60+FPS Cache Fix, Unified Anim Pivot, Dynamic FPP Weapons, Potions/Craft UX & E2E"]
```

---

## Detailed Schedule Breakdown & Verification Gates

### Milestone 0 — Architecture Lock, Skills & v2 Repository Replacement
- **Schedule 0** *(Completed & Pushed)*:
  - Save custom engineering skills: `go-mmorpg-authoritative-server` and `godot-3d-mmorpg-client`.
  - Replace legacy v1 Three.js browser prototype on `HEAD` (v1 remains preserved in Git history).
  - Commit complete 5-Volume Master Game Design Bible (`docs/01`–`05`), `docs/00_MILESTONES_AND_SCHEDULE.md`, shared wire protocol (`proto/protocol.md`), and clean v2 folder structure (`server/`, `client/`, `proto/`, `deploy/`, `scripts/`).
  - **Verification Gate**: Clean repository structure, valid protocol spec, pushed to `origin/main`.

---

### Milestone 1 — Authoritative Go Server Core, RMT Double-Entry Ledger & Hardcore Persistence
- **Schedule 1 — Server Foundation, Spatial Grid, RMT Ledger, Safe Rest & Permadeath** *(Completed & Pushed)*:
  - **Shared Deterministic World Geometry (`server/internal/world/`)**:
    - Exact `3,500 m × 3,500 m` heightmap formula (`X, Z ∈ [-1750, +1750]`), Biome & Ring classifier (`Desa Pemula`, `Ring 1 Farmlands`, `Ring 2 Frontier Forest/River/Ruins`, `Ring 3 Deep Forest`, `3 Hidden Dungeons`, `Hidden Herb Sanctuaries`), and 2D `35×35` Spatial Hash Grid (`100 m` cells, `120 m` interest radius).
    - Server-synced World Clock (`1` in-game day = `2` real hours) & Weather state machine.
  - **RMT-Ready ACID Storage & Double-Entry Ledger (`server/internal/store/` & `server/internal/economy/`)**:
    - Pure-Go SQLite WAL (zero-CGO dev/CI) + PostgreSQL production schema DDL.
    - Immutable `economy_ledger` enforcing strict Conservation of Currency (`sum(debits) == sum(credits)` except audited `MINT_EVENT` from mined Copper/Silver/Gold Ore).
    - `UUIDv7` unique `item_instances` (making item duplication structurally impossible).
    - Locked One-Time Character Creation (`immutable_appearance`, `innate_trait`, `voice_profile` — unmodifiable after birth).
  - **Hardcore Presence, Safe Rest & Atomic Permadeath**:
    - Exact state transitions: `ONLINE_ACTIVE`, `SAFE_SLEEP_MOTEL` (40 numbered physical rooms with lease & expiry eviction), `SHORT_BREAK_RESTAURANT` (`45` real-min window while seated with meal order), `DISCONNECTED_VULNERABLE` (body stays physically in world!), and atomic `DEAD_PERMANENT` (drops 100% carried loot into `world_corpse_container`, forfeits vault to Village Treasury, releases Unique Meta Skills, records tribute in `hall_of_the_fallen`).
  - **6 Biological Survival Meters**: `HP`, `Stamina`, `Energy` (caps Max Stamina & Focus XP), `Hunger`, `Thirst`, `Wounds/Bleeding`, `Body Warmth/Wetness`.
  - **Verification Gate**:
    - `go test -race ./...` passes `100%`.
    - Ledger Conservation Test proves zero phantom coins across 1,000+ trades.
    - Zero-Dupe `UUIDv7` concurrent transfer test passes.
    - Permadeath & Safe-Rest state machine tests pass.
    - **100-Bot Spatial Movement & Tick Load Test** passes with average `20 Hz` tick `< 10 ms`.
  - **GitHub Deliverable**: Commit & push Schedule 1 to `origin/main`.

---

### Milestone 2 — Living World Simulation (156 NPCs, 24 Monster Species & Village Justice)
- **Schedule 2 — 156-NPC Family Society & Economy, 24-Species Monsters & Witness/Knight Law** *(Completed & Pushed)*:
  - **156-NPC Living Society & Closed-Loop Economy (`server/internal/npc/`)**:
    - All `48` Households seeded deterministically (`156` named NPCs: Chief, Clerk, Mint Master, 24 Knights + Squires, 4 Academy Scholars, **22 Schoolchildren** walking to School `08:00–14:00`, Farmers, Ranchers, Woodcutters, Miners, Hunters, Fishermen, Butchers, Millers, Bakers, Blacksmiths, Tanners, Tailors, Alchemists, Healers, Carpenters, 14 Market Vendors, Restaurant Chef/Staff, Motel Innkeeper/Housekeepers, Cart Porters, Elders/Homemakers).
    - Real 24-hour schedules, finite NPC wallets & inventories, real supply-chain production (Farm → Mill → Bakery/Restaurant; Player Monster Corpse → Butcher → Restaurant/Market), dynamic supply/demand pricing formula, and physical freshness/spoilage decay.
  - **24-Species Monster Ecosystem (`server/internal/monster/`)**:
    - All 24 species across Ring 1 Farms, Ring 2 River/Forest/Ruins, Ring 3 Deep Forest, and 3 Hidden Dungeons (*Mossy Root-Catacomb*, *Goblin War-Warren*, *Sunken Silver Vault*) including bosses (*Root-Bound Guardian*, *War-Chief Krag*, *The Ashen Knight*).
    - Behavior Trees (`5 Hz`): pack flanking, blood-scent tracking (`2×` detection on bleeding players), nocturnal prowl, wounded retreat, physical weighted corpses (`3 kg – 190 kg`), and field-butchery extraction.
  - **Witness Perception & Knight Squad Law (`server/internal/law/`)**:
    - Vision-cone (`110°`) + building occlusion + hearing-radius (`42 m`) witness checks across all 156 NPCs & players.
    - Witness shouts → Knight horn alert → Crime Ledger escalation (`LAWFUL → ORANGE_AGGRESSOR → RED_PLAYER`).
    - Village Exile (lawful NPCs refuse service & call Knights on sight), Risk-Free Kill & 100% Loot Rights, Treasury Gold Bounties (with anti-collusion guard), and coordinated Knight Squad pursuit FSM.
  - **GitHub Deliverable**: Commit & push Schedule 2 to `origin/main`.

---

### Milestone 3 — Classless 27-Skill Progression, Combat & 3-Channel Opus Voice Relay
- **Schedule 3 — Combat Engine, Focus Skill Mastery, Training Dojo/Academy & Voice Relay** *(Completed & Pushed)*:
  - **Classless 27-Skill Focus Engine (`server/internal/skills/`)**: 5 Disciplines, 3 Core Focus slots, exponential `Lv 1 → Lv 100` mastery curve, Safe Foundation (`Lv 0–25`), and 5 World-Capped Unique Meta Skills.
  - **Realistic Anime Combat Engine (`server/internal/combat/`)**: Directional slashes, stamina/poise break, `180 ms` Active Parry + Flash Riposte, unlockable Sword Skills, wooden sparring & official 1v1 duels.
  - **3-Channel IP-Safe Voice Relay & Networking (`server/internal/voice/` & `server/internal/net/`)**: Party Voice, Open-World Request-to-Talk, and Automatic `COMBAT_HOT_MIC`.
  - **GitHub Deliverable**: Commit & push Schedule 3 to `origin/main`.

---

### Milestone 4 — Godot 4.3+ Realistic 3D Desktop Client (Seamless World & Character Creator)
- **Schedule 4 — 3.5 km² Seamless World Streaming, Desa Pemula, Wilderness, 3 Dungeons & Avatar System** *(Completed & Pushed)*:
  - Shared `WorldHeight.gd`, `14×14` chunk streamer, *Desa Pemula* architecture, 48 homes, 3 dungeons, Character Creator UI, 360° TPP + FPP camera.
  - **GitHub Deliverable**: Commit & push Schedule 4 to `origin/main`.

---

### Milestone 5–8 — Client-Server Networking, HUD, Soak Test, VPS Bundle & 3D PBR GLB Visual Overhaul
- **Schedule 5–8** *(Completed & Pushed)*: `NetworkClient.gd`, `DiegeticHUD.gd`, `VerifyTour.gd`, 100-Player soak test, VPS `setup-vps.sh`, 18 CC0 GLB 3D models, 9 Poly Haven PBR textures, animated water/grass/terrain splat shaders.

---

### Milestone 8 — Master Plan Audit, Flowcharts & Protocol Spec Expansion
- **Schedule 9** *(Completed & Pushed)*:
  - Audit Schedules 0–8 code line-by-line against user requirements (`>= 10` customizable characters, `>= 20` monsters, artifacts, weapons, mob drops, houses, forest, lake, river, smooth 3D performance, end-to-end game flow).
  - Publish `docs/06_GAME_FLOWCHARTS_AVATARS_LOOT_AND_AUDIT.md` with full Game Flowcharts, 12 Customizable Archetypes, 24 Monster 3D Visuals & Loot/Artifact Tables, and revised Village road layout (fixing Butcher/Alchemist avenue overlaps).
  - Expand `proto/protocol.md` with full gameplay opcodes (`C_AUTH_HELLO`, `C_COMBAT_ACTION`, `C_HARVEST_CORPSE`, `C_INTERACT_NPC`, `C_EQUIP_ITEM`, `C_USE_ITEM`, `C_SAFE_REST`, `C_SET_FOCUS_SKILLS`, `C_DUEL_CHALLENGE`, `C_PARTY_ACTION`, `C_TALK_END`, `S_AUTH_STATUS`, `S_ERROR`, `S_INVENTORY_SYNC`, `S_SKILLS_SYNC`, `S_CORPSE_MENU`, `S_LOOT_NOTIFY`, `S_DUEL_INVITE`).
  - **GitHub Deliverable**: Commit & push Schedule 9 to `origin/main`.

---

### Milestone 9 — Complete Server Gameplay Loop, Weapon/Artifact Drops, Knight Pursuit & Skill Persistence
- **Schedule 10** *(Completed & Pushed)*:
  - Sync `ButcherRect` & `AlchemistRect` off East/West avenues in `server/internal/world/heightmap.go`.
  - Add 15+ Weapons, 13 Artifacts & 9-Layer Armor/Outfits in `server/internal/economy/pricing.go`.
  - Add per-species Weapon/Artifact loot drop tables, ecological respawns & `Ashen Knight` Boss parry in `server/internal/monster/ecosystem.go`.
  - Persist `character_skills` in SQLite (`server/internal/skills/progression.go`) and add dynamic Knight pursuit + Orange-flag decay (`server/internal/npc/society.go`, `server/internal/law/justice.go`).
  - Wire ALL 15 `C_*` and 16 `S_*` gameplay handlers in `server/internal/net/server.go`, broadcast `EntityCorpse` drops in `S_WORLD_SNAPSHOT`, and add `--bots=12` customizable AI Adventurers in `sgo-server`.
  - **Verification Gate**: `go test -race ./...` passes `100%` including live WS combat, mob weapon/artifact drop looting, NPC trade, safe rest, login resume, and RMT conservation (`NetSystemSum == 0`).
  - **GitHub Deliverable**: Commit & push Schedule 10 to `origin/main`.

---

### Milestone 10 — Godot 4.3+ Client: 12 Customizable Characters, 24 Distinct 3D Monsters, Bridges, HLOD & Colliders
- **Schedule 11** *(Completed & Pushed)*:
  - Update `DesaPemulaBuilder.gd` (clear East/West avenues, **2 Emerald River Bridges**, Misty Lake Pier, Farmland Barns/Hay/Fences, ornate Dungeon portals & 4 Herbal Sanctuaries, single-box building & wall `StaticBody3D` colliders).
  - Upgrade `TerrainChunkStreamer.gd` with lightweight **Outer HLOD Terrain Ring** covering all `3.5 km × 3.5 km` seamlessly at `60+ FPS`.
  - Upgrade `CharacterCreatorUI.gd` & `CharacterAvatar.gd` with **12 Selectable Customizable Character Presets**, 6 faces, 8 hairstyles, 8 eye colors + heterochromia, 6 skin tones, 4 builds, 6 birthmarks, **full 9-layer equipment + Weapon + glowing Artifact rendering**, **24 species-specific 3D monster silhouettes + HP bars**, and **3D glowing Corpse/Loot Drop meshes**.
  - **Verification Gate**: `validate_godot_client.py` and `verify_heightmap_parity.py` pass with 0 errors.
  - **GitHub Deliverable**: Commit & push Schedule 11 to `origin/main`.

---

### Milestone 11 — Complete In-Game Combat/Loot/Trade/Journal/Social UX & Final Verification
- **Schedule 12** *(Completed & Pushed)*:
  - Update `NetworkClient.gd`, `PlayerCameraController.gd`, `DiegeticHUD.gd`, `MainGame.gd`, and `VerifyTour.gd`:
    - `C_AUTH_HELLO` login/resume + clean error notifications (`S_ERROR`).
    - Conflict-free ergonomic controls (`G` Interact/Loot/Trade, `T` Request-to-Talk, `U` Duel, `I/Tab` Inventory/9-Layer Outfits/Weapons/Artifacts, `K` 27-Skill Focus Journal, `Alt` peek Sword Skills).
    - Interactive modals for Corpse/Loot Drops, Restaurant/Motel/Butcher/Blacksmith/Market/Academy/Dojo, Bounty Board & Hall of the Fallen, plus floating Combat/Parry/Loot feedback.
  - **Verification Gate**: `go test -race -count=1 ./...`, `validate_godot_client.py`, `verify_heightmap_parity.py`, and full Go-Server live E2E simulation pass 100%.
  - **GitHub Deliverable**: Commit & push Schedule 12 to `origin/main`.

---

### Milestone 12 — Second-Pass Audit & Architecture Revision (World Overlap, FPS, Crafting & Weapon Skills)
- **Schedule 13**:
  - Audit Schedule 12 across `server/` and `client/` and resolve 9 concrete flaws: House #34 vs Windmill/Bakery coordinate overlap, missing server-side Bridge & Misty Lake Pier surface height parity, frozen avatar attachments (`_anim_pivot`), 20 Hz remote equipment node-rebuild FPS drain, static FPP sword viewmodel, missing `POTION` usage button in `DiegeticHUD`, premature Character Creator closing before `S_WELCOME`, hardcoded `one_handed_sword` XP on Greatsword/Spear/Dagger/Bow, and missing Open-World Gathering (`Herbal Sanctuaries`, `Misty Lake Pier Fishing`, `Foothill Quarry Mining`) + Village Artisan Crafting.
  - Update `docs/06_GAME_FLOWCHARTS_AVATARS_LOOT_AND_AUDIT.md` and `proto/protocol.md` with the Gathering/Crafting & Weapon-Skill flowcharts and opcodes (`C_GATHER_RESOURCE`, `CRAFT`).
  - **Verification Gate**: Consistent architectural spec & clean parity docs committed and pushed to `origin/main`.

---

### Milestone 13 — Server Gameplay Completeness: Surface Parity, Weapon-Class Skills, Gathering & Crafting
- **Schedule 14**:
  - Align `HouseholdPos` and relocate `MillBakeryRect` cleanly in `server/internal/world/heightmap.go` + add `MistyLakePierRect` and `SurfaceHeightAt` in `heightmap.go` and `player_sim.go`.
  - Add weapon-class skill routing (`two_handed_sword`, `dagger`, `spear`, `bow_archery`, `one_handed_sword`, `shield_guard`) and ranged bow combat reach (`18 m`) in `economy/pricing.go`, `combat/engine.go`, and `net/server.go`.
  - Add server-authoritative Open-World Gathering (`C_GATHER_RESOURCE` with `herbalism`/`fishing`/`mining` yields & cooldowns) and Artisan Crafting (`CRAFT` at Blacksmith, Alchemist, Tailor, Butcher) backed by `UUIDv7` item atomicity and double-entry RMT conservation.
  - Allow direct Dojo wooden sparring & village self-defense/bounty strikes on `ORANGE_AGGRESSOR`/`RED_PLAYER` via `LMB`, and add full test coverage.
  - **Verification Gate**: `go test -race -count=1 ./...` passes 100% with zero RMT conservation drift.
  - **GitHub Deliverable**: Commit & push Schedule 14 to `origin/main`.

---

### Milestone 14 — Godot 3D Client Polish: 60+ FPS Cache, Unified Anim Pivot, Dynamic FPP Weapons & Crafting/Gathering UX
- **Schedule 15**:
  - Sync `WorldHeight.gd`, `DesaPemulaBuilder.gd` (48 homes aligned, Windmill relocated, road splatting, tree clearance around portals/sanctuaries/bridges), and `TerrainChunkStreamer.gd`.
  - Refactor `CharacterAvatar.gd` with unified `_anim_pivot` (animating hair, 9 outfit layers, weapons, artifacts, and all 24 monster species together) and dirty-checked equipment/appearance caching to eliminate 20 Hz allocation churn.
  - Upgrade `PlayerCameraController.gd` (live FPP weapon model switching + working slash tween), `CharacterCreatorUI.gd` (`anime_06` & `short_crop` preset parity, Randomize button, error-safe submit), `DiegeticHUD.gd` (`POTION` consume buttons, Crafting buttons, all 11 gear/artifact display, Restaurant Terrace & Gathering prompts), `NetworkClient.gd`, `MainGame.gd` (remote motion & 3D combat VFX), and `VerifyTour.gd`.
  - **Verification Gate**: `go test -race -count=1 ./...`, `validate_godot_client.py`, `verify_heightmap_parity.py`, and live `sgo-server` E2E verification pass 100%.
  - **GitHub Deliverable**: Commit & push Schedule 15 to `origin/main`.

