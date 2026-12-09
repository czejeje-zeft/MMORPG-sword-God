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
    M2 --> M3["Milestone 3 (Schedule 3): Classless 24-Skill Focus Engine, Parry/Sword-Skill Combat & 3-Channel Opus Voice Relay"]
    M3 --> M4["Milestone 4 (Schedule 4): Godot 4.3+ Seamless 3.5km² World, Desa Pemula Buildings, 3 Dungeons & One-Time Character Creator"]
    M4 --> M5["Milestone 5 (Schedule 5): Client-Server Full Gameplay, Request-to-Talk & Combat Voice UI, Combat/Trade/Motel/Academy UX"]
    M5 --> M6["Milestone 6 (Schedule 6): 100-Bot Full-World Stress Test, Security Audit & 1-Command VPS Deployment Bundle"]
```

---

## Detailed Schedule Breakdown & Verification Gates

### Milestone 0 — Architecture Lock, Skills & v2 Repository Replacement
- **Schedule 0** *(Completed & Pushed First)*:
  - Save custom engineering skills: `go-mmorpg-authoritative-server` and `godot-3d-mmorpg-client`.
  - Replace legacy v1 Three.js browser prototype on `HEAD` (v1 remains preserved in Git history).
  - Commit complete 5-Volume Master Game Design Bible (`docs/01`–`05`), `docs/00_MILESTONES_AND_SCHEDULE.md`, shared wire protocol (`proto/protocol.md`), and clean v2 folder structure (`server/`, `client/`, `proto/`, `deploy/`, `scripts/`).
  - **Verification Gate**: Clean repository structure, valid protocol spec, pushed to `origin/main`.

---

### Milestone 1 — Authoritative Go Server Core, RMT Double-Entry Ledger & Hardcore Persistence
- **Schedule 1 — Server Foundation, Spatial Grid, RMT Ledger, Safe Rest & Permadeath**:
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
- **Schedule 2 — 156-NPC Family Society & Economy, 24-Species Monsters & Witness/Knight Law**:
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
  - **Verification Gate**:
    - `go test -race ./...` passes `100%`.
    - Simulated 24-hour full-village economic soak test verifies zero negative wallets, real food/corpse circulation, children attending school, and Knight shift rotation.
    - Witness/Red-Player/Bounty anti-collusion tests pass.
    - Monster pack-flank, blood-scent, corpse-weight & spoilage tests pass.
  - **GitHub Deliverable**: Commit & push Schedule 2 to `origin/main`.

---

### Milestone 3 — Classless 24-Skill Progression, Combat & 3-Channel Opus Voice Relay
- **Schedule 3 — Combat Engine, Focus Skill Mastery, Training Dojo/Academy & Voice Relay**:
  - **Classless 24-Skill Focus Engine (`server/internal/skills/`)**:
    - 5 Disciplines (Martial, Wilderness, Craft, Social/Knowledge, Shadow) with exponential `Lv 1 → Lv 100` mastery curve, 3 Core Focus slots (`1.0×` vs `0.35×` unfocused), Daily Focus Pool tied to Energy/Rest, ChallengeFactor anti-rabbit-grind math.
    - **Safe Foundation (`Lv 0–25`)**: Knight Training Center drills & non-lethal wooden-weapon sparring (`HP floors at 1`) + Village Academy paid seminars (Anatomy, Botany, Appraisal, Trade Law, Cartography).
    - **World-Capped Permadeath-Bound Unique Meta Skills**: *Dual Blades*, *Blade Saint's Parry*, *Shadow Step*, *Apex Bloodhound*, *Grandmaster Forge-Soul* (released back to global pool on holder permadeath).
  - **Realistic Anime Combat Engine (`server/internal/combat/`)**:
    - Directional slashes, stamina/poise break, `180 ms` Active Parry + Flash Riposte, unlockable Sword Skills (*Slant*, *Horizontal Arc*, *Sonic Leap*, *Vorpal Strike*, *Starburst Flurry*), bleed/wound infliction, and Official 1v1 Duel challenges (Yield vs. Lethal).
  - **3-Channel IP-Safe Voice Relay & Networking (`server/internal/voice/` & `server/internal/net/`)**:
    - WebSocket control plane + UDP/WebSocket Opus packet relay (`SFU` forwarding — zero P2P IP leaks!).
    - Channel 1: Party Voice.
    - Channel 2: Universal Open-World **"Request to Talk"** state machine (approach within `3.5 m` → server push popup → Accept assigns Restaurant table chair if applicable & opens live voice; Decline starts `60 s` anti-spam cooldown; auto-closes `> 15 m`).
    - Channel 3: **Automatic `COMBAT_HOT_MIC` Override** on PvP attack or 1v1 Duel start (no popup delay, persists `15 s` post-combat).
  - **Verification Gate**:
    - `go test -race ./...` passes `100%`.
    - Combat parry/poise/wooden-sparring/permadeath tests pass.
    - Voice consent state machine, Restaurant seat assignment, 60s anti-spam cooldown, and automatic PvP `COMBAT_HOT_MIC` routing tests pass.
    - Live server binary builds cleanly (`go build ./cmd/sgo-server`).
  - **GitHub Deliverable**: Commit & push Schedule 3 to `origin/main`.

---

### Milestone 4 — Godot 4.3+ Realistic 3D Desktop Client (Seamless World & Character Creator)
- **Schedule 4 — 3.5 km² Seamless World Streaming, Desa Pemula, Wilderness, 3 Dungeons & Avatar System**:
  - **Shared Deterministic World & Chunk Streamer (`client/scripts/world/`)**:
    - Exact GDScript port of `WorldHeight.gd` matching Go server heightmap to the centimeter.
    - `14 × 14` (`250 m × 250 m`) terrain chunk streamer (`3×3` high-detail active chunks + outer HLODs), PBR terrain shaders, dynamic sun/moon sky & weather fog/rain controller.
  - **1 km × 1 km *Desa Pemula* Modular 3D Architecture**:
    - Palisade walls, 4 fortified gates & 8 watchtowers, Central Plaza with Fountain, **Hall of the Fallen Memorial**, Bounty Board, Chief's Manor & Mint, **Knight Garrison & Open-Air Dojo/Sparring Ring**, **Village Schoolhouse & Academy**, **Grand Market (24 stalls)**, **Golden Hearth Restaurant (tables/chairs/hearth)**, **Traveler's Rest Motel (40 numbered rooms)**, Craftsmen Quarter, and 48 Residential Family Houses.
  - **2.5 km × 2.5 km Concentric Wilderness**:
    - Ring 1 Outer Farmlands (wheat fields, windmills, barns, fences) → Ring 2 Emerald River, Misty Lake, Boar Meadows, Whispering Pine Woods, Foothill Ruins → Ring 3 Deep Ancient Forest, Hidden Herbal Sanctuaries, and physical cave/ruin entrances for the **3 Hidden Dungeons**.
  - **One-Time Character Creator & 9-Layer Modular Avatar (`client/scripts/avatar/`)**:
    - Sculpted anime-proportioned PBR character rig with locked permanent face/hair/height/birthmark/innate-trait studio + 9 visible equipment/outfit/weapon layers.
    - **360° Eye-Aligned TPP + True FPP Camera (`V` toggle)** with 3D FPP sword/arms viewmodel.
  - **Verification Gate**:
    - Godot 4 headless script & scene syntax check (`godot --headless --check-only` if installed, plus automated GDScript/TSCN structural validator) passes with `0` errors.
    - Heightmap parity test confirms `client/WorldHeight.gd` matches `server/internal/world/heightmap.go` within `< 0.001 m`.
  - **GitHub Deliverable**: Commit & push Schedule 4 to `origin/main`.

---

### Milestone 5 — Client-Server Integration, Combat/Social/Voice UX & Diegetic HUD
- **Schedule 5 — Live Multiplayer Sync, Voice/Social UI, Economy UI & Combat Feel**:
  - **Live Client-Server Networking (`client/scripts/net/NetworkClient.gd`)**:
    - Connects to Go Authoritative Server via WebSocket + Opus Voice Relay, interpolates 100 players, 156 living NPCs (with visual family/child/Knight/artisan attire), 24 monster species, and physical corpses.
  - **Minimalist Diegetic HUD & Controls (`client/scripts/ui/`)**:
    - Auto-fading HP/Stamina/Energy/Hunger/Bleeding indicators (zero cluttering shortcut walls; `Alt` peeks tooltips).
    - **Request-to-Talk Toast Popup** (`[Y] Accept` / `[N] Decline`) triggering **Restaurant Chair-Seating Animation** & live voice indicator.
    - **Live Combat Mic (`COMBAT_HOT_MIC`)** pulsing red-amber badge during PvP & 1v1 Duels + audio capture/playback bridge.
    - Interactive UIs: **Live Restaurant Menu** (shows real stock & Energy recovery + Short-Break button), **Motel Room Lease Desk** (40 rooms + Deep Rest bed prompt), **Dynamic Butcher/Market/Blacksmith Trade Window**, **Academy & Knight Dojo Enrollment**, **Focus-Based 24-Skill Journal**, **Wanted Board & Hall of the Fallen**, and **Permadeath Epitaph Screen**.
  - **Verification Gate**:
    - Full client-server protocol handshake test (Go server + simulated client flows) + GDScript validation passes cleanly.
  - **GitHub Deliverable**: Commit & push Schedule 5 to `origin/main`.

---

### Milestone 6 — 100-Player Full-World Stress Test & Production VPS Deployment
- **Schedule 6 — Full-World Soak Benchmark, Security/RMT Audit & VPS One-Command Deploy**:
  - **Full-World 100-Player + 156-NPC + 220-Monster Integration Benchmark (`server/cmd/loadtest/`)**:
    - Spawns 100 concurrent simulated players eating at the Restaurant, requesting to talk, sparring at the Knight Dojo, hunting Boars/Wolves, selling corpses to the Butcher, fighting in PvP (triggering Witnesses, Red Player flags, Knight pursuit, auto Combat Voice, and Permadeath).
    - Verifies: `0` race conditions (`-race`), `20 Hz` tick `< 15 ms` P99, exact RMT Double-Entry Ledger conservation (`Δ == 0`), `0` duplicated `UUIDv7` items, RAM `< 400 MB`.
  - **VPS Deployment Bundle (`deploy/`)**:
    - Multi-stage `Dockerfile`, `docker-compose.yml` (Go Server + PostgreSQL 16 tuned for 2 GB RAM VPS), `systemd` service unit, UFW firewall rules, and `deploy/setup-vps.sh` tested cleanly for **Oracle Cloud SG (Free) / Biznet Gio NEO Lite (Rp 109k/mo) / Vultr SG (Hourly)**.
  - **Verification Gate**: All unit, race, soak, and client-validation suites pass with exit code `0`.
  - **GitHub Deliverable**: Final v2 Milestone Commit & Push to `origin/main`.
