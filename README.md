# Sword God Online (v2) — Realistic 3D Anime-Fantasy Desktop MMORPG

A hardcore, living-world **3D Anime-Fantasy Desktop MMORPG** built on a **100% free/open-source stack** (**Go 1.24 Authoritative Server + SQLite/PostgreSQL ACID RMT Ledger + Godot 4.3+ Vulkan Desktop Client**), engineered from Version 1 for `100` concurrent real players, bank-grade real-world economics, living NPC families, contextual voice chat, and true permadeath.

> **Note**: The legacy v1 browser prototype has been replaced on `main` (preserved cleanly in earlier Git history).

---

## Core Design Pillars

1. **Seamless `3.5 km × 3.5 km` Anime-Fantasy World**:
   - **`1 km × 1 km` Starter Village (*Desa Pemula*)**: Walled settlement with 4 gates, Central Plaza & Hall of the Fallen Memorial, Village Chief's Manor & Mint, **Knight Garrison & Training Center** (non-lethal wooden-weapon sparring), **Village School & Academy** (children attend daily; players take seminars), **Grand Market (*Pasar*)**, **Golden Hearth Restaurant**, **40-Room Traveler's Rest Motel**, Craftsmen Quarter, and **48 NPC Family Houses**.
   - **`2.5 km × 2.5 km` Concentric Wilderness**: Outer Farmlands → Frontier Forest, Emerald River & Misty Lake → Deep Ancient Forest with unmapped **Hidden Herbal Sanctuaries** and **3 Open-World Hidden Dungeons**.
2. **Future RMT-Ready Closed-Loop Economy (`156 Living NPCs`)**:
   - **Double-Entry Immutable Ledger** (`sum(debits) == sum(credits)`), **`UUIDv7` Unique Item Serialization** (structurally anti-dupe), **Zero Magic Coin Faucets** (currency enters strictly via mined Copper/Silver/Gold Ore minted at the Village Mint), finite NPC wallets & inventories, real supply chains (players haul physical monster corpses to the Butcher → Restaurant cooks real meals!), dynamic pricing, and spoilage.
3. **One-Time Character Uniqueness & Classless Focus Progression**:
   - Appearance & Innate Trait are locked permanently at creation (only 9 visible outfit/armor/weapon layers change in-world).
   - **Zero locked classes**: 27 skills across 5 disciplines progress by doing (`Lv 1 → Lv 100`), with deep specialization driven by your 3 Core Focus slots, safe Dojo/Academy foundations (`Lv 0–25`), and **World-Capped Permadeath-Bound Unique Meta Skills**.
4. **3-Channel Contextual Live Voice (IP-Safe Go Opus Relay)**:
   - **Party Voice**: Active for 2–6 player parties.
   - **Universal Open-World *"Request to Talk"***: Approaching any player (e.g., eating at the Restaurant to restore Energy) pops up an accept/decline toast; accepting seats them at your table and opens live voice — works everywhere in the world.
   - **Automatic PvP & 1v1 Duel Voice (`COMBAT_HOT_MIC`)**: Automatically opens live proximity voice between active combatants with zero popup delay.
5. **Hardcore Law, Safe Rest & True Permadeath**:
   - **No Magic Logout**: Rent a locked **Motel Room** (`SAFE_SLEEP_MOTEL`) or sit at the **Restaurant** (`SHORT_BREAK_RESTAURANT`); disconnecting anywhere else leaves your physical body vulnerable in the world!
   - **Village Witness & Red Player (PK) Justice**: Real line-of-sight/hearing checks across `156` NPCs & players flag attackers Orange/Red, trigger Knight Squad pursuit, exile Red Players, and open 100% risk-free loot + Treasury bounties.
   - **True Permadeath**: Reaching `0 HP` permanently erases the character, drops all carried items on a physical lootable corpse, and inscribes their name onto the **Hall of the Fallen** monument.

---

## Documentation & Milestones

| Document | Contents |
| :--- | :--- |
| [`docs/00_MILESTONES_AND_SCHEDULE.md`](docs/00_MILESTONES_AND_SCHEDULE.md) | Master Milestone Roadmap & Schedules 0–15 with verification gates |
| [`docs/01_World_Geography_Dungeons.md`](docs/01_World_Geography_Dungeons.md) | Volume 1: World Map, Village Districts, Outer Farms, Deep Forest & 3 Dungeons |
| [`docs/02_RMT_Economy_Ledger_NPC_Society.md`](docs/02_RMT_Economy_Ledger_NPC_Society.md) | Volume 2: RMT Double-Entry Economy, Minting, Pricing Math & 156-NPC Society |
| [`docs/03_Character_Skills_Combat_Progression.md`](docs/03_Character_Skills_Combat_Progression.md) | Volume 3: Uniqueness, Survival/Energy, Classless Focus Progression & Combat |
| [`docs/04_Social_Voice_Law_Rest_Permadeath.md`](docs/04_Social_Voice_Law_Rest_Permadeath.md) | Volume 4: 3-Channel Voice, Witness/Knight Law, Safe Rest & Permadeath |
| [`docs/05_Monsters_Ecosystem_Engine_Architecture.md`](docs/05_Monsters_Ecosystem_Engine_Architecture.md) | Volume 5: 24-Species Monster Ecology, Go Engine, Postgres Schema, Godot 4 & VPS |
| [`docs/06_GAME_FLOWCHARTS_AVATARS_LOOT_AND_AUDIT.md`](docs/06_GAME_FLOWCHARTS_AVATARS_LOOT_AND_AUDIT.md) | Plan Audits, Master Game Flowcharts, 12 Customizable Avatars & 24 Monster Loot Atlas |
| [`proto/protocol.md`](proto/protocol.md) | Shared Client-Server Wire Protocol & Opus Voice Relay Spec |

---

## Repository Structure

```text
├── docs/          # 5-Volume Master Design Bible + Milestones & Schedule
├── proto/         # Shared Client-Server Wire Protocol Specification
├── server/        # Go 1.24 Authoritative MMORPG Server & 100-Bot Load Tester
├── client/        # Godot 4.3+ Realistic 3D Desktop MMORPG Client
├── deploy/        # Docker, PostgreSQL 2GB Tuning & VPS Setup Scripts
└── scripts/       # Automated Validation & Verification Utilities
```

---

## Quick Start

### 1. Run the Go Authoritative Server Locally
```bash
cd server
go test -race ./...          # Verify RMT Ledger, 156 NPCs, 24 Monsters, Law, Combat, Voice & 100-Player Soak
go run ./cmd/sgo-server      # Starts :7777 WebSocket + IP-Safe Opus Voice Relay + /metrics
```
Check live server telemetry & RMT ledger audit:
```bash
curl http://127.0.0.1:7777/metrics
```

### 2. Launch the Godot 4.3+ Desktop Client
1. Open [Godot 4.3+](https://godotengine.org/) (free & open-source).
2. Import `client/project.godot` and press **F5** to launch `scenes/Main.tscn`.
3. Create your permanent one-time character, toggle **360° Eye-Aligned TPP / True FPP** with `V`, attack/parry with `LMB / RMB`, cast Sword Skills with `Q / E / R / F`, and accept/decline open-world talk popups with `Y / N`.

### 3. One-Command VPS Deployment (`< Rp 200.000` / 2 GB RAM)
Designed for **Oracle Cloud SG (Always Free ARM)**, **Biznet Gio NEO Lite `SS 2.2`**, or **Vultr SG Hourly**:
```bash
bash deploy/setup-vps.sh
```
