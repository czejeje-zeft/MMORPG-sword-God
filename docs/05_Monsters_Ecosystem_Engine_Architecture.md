# Sword God Online (v2) — Master Bible, Volume 5
## Monster Ecosystem, Custom Game Engines, Server/DB Architecture & Hosting

> **Scope of Volume 5**: Complete ecological monster roster (24 species across all 3 wilderness rings and 3 hidden dungeons), Behavior Tree AI, physical corpse harvesting/carrying economics, full Go authoritative server architecture, PostgreSQL ACID database schema (RMT double-entry ready), Godot 4 desktop client architecture, performance budgets for `100` concurrent real players, and VPS hosting under `Rp 200.000`.

---

## 1. Monster Ecosystem & 24-Species Taxonomy

Monsters are **not** static loot-pinatas standing in circles waiting to be clicked. They belong to a simulated **ecological food chain**: herbivores graze and flee predators, wolf packs hunt wild boars and stags, nocturnal predators expand their territory after sunset, and every slain beast leaves a **physical weighted corpse** that players carry or field-butcher to fuel the village economy.

### 1.1 Complete Launch Monster Roster (24 Species)

| Zone / Ring | # | Monster Species | Behavior & Pack AI | Corpse Weight | Economic Harvest (Sold to Butcher/Tanner/Alchemist/Blacksmith) |
| :--- | :---: | :--- | :--- | :---: | :--- |
| **Ring 1: Outer Farmlands** | 1 | **Horned Field Rabbit** | Skittish grazer; nibbles wheat; flees on sight | `3 kg` | Tender Rabbit Meat, Soft Fur, Small Horn |
| | 2 | **Crop Fox** | Solitary dusk raider; steals chicken eggs; flees Knights | `7 kg` | Fox Pelt (Tailor trim), Lean Meat |
| | 3 | **Meadow Slime** | Slow nocturnal absorber near irrigation ditches | `5 kg` (gel) | Slime Gel (Alchemist binder & leather waterproofing) |
| | 4 | **Stray Young Boar** | Territorial when cornered; charges straight line | `24 kg` | Pork Cuts, Tough Bristles |
| **Ring 2: Boar Meadows & Riverlands** | 5 | **Adult Wild Boar** | Aggressive charge + tusk gore; defends piglets | `58 kg` | **Prime Boar Meat (Restaurant staple!)**, Boar Hide, Ivory Tusks |
| | 6 | **River Slime** | Semi-transparent ambush in shallow reeds | `8 kg` | Pure Aqua-Gel (Alchemist salve base) |
| | 7 | **Dire Swamp Frog** | Tongue-pull ambush + leaping slam near Misty Lake | `22 kg` | Frog Legs (tavern delicacy), Poison Sac (Alchemist/Outlaw) |
| | 8 | **Forest Stag** | Fast herd grazer; fierce antler counter if cornered | `75 kg` | Prime Venison, Velvet Antlers (high-value Alchemist tonic), Buckskin |
| | 9 | **Giant Pike (Aquatic)** | Deep lake predator; snap-bite on swimmers | `14 kg` | Prime River Fish (Restaurant fish stew) |
| **Ring 2: Pine Woods & Foothill Ruins** | 10 | **Gray Forest Wolf** | **Pack Flanker (3–5)** — surrounds prey, targets bleeding/low-stamina targets! | `36 kg` | Wolf Meat, **Intact Gray Wolf Pelt (Cloaks!)**, Wolf Fangs |
| | 11 | **Goblin Scavenger** | Cowardly ambusher (`3–6` group); flees if leader falls; carries stolen tools | `32 kg` | Scrap Iron, Stolen Village Copper/Rations, Goblin Ears (minor bounty) |
| | 12 | **Goblin Slinger** | Ranged stone-harasser from ruined ledges | `28 kg` | Leather Sling, Flint Stones, Pilfered Herbs |
| | 13 | **Woodland Hornet Swarm** | Nest guardian near ancient oaks; inflicts venom sting | `N/A` | Royal Wild Honey & Venom Gland (high-value Restaurant & Alchemist item) |
| **Ring 3: Deep Ancient Forest** | 14 | **Alpha Dire Wolf** | Leads 4–6 Gray Wolves; coordinates pack howl & throat lunge | `68 kg` | **Alpha Pelt (Elite Armor)**, Razor Fangs (Blacksmith blade inlay), Prime Meat |
| | 15 | **Timber Bear** | Massive territorial powerhouse; devastating guard-breaking paw swipe | `190 kg` (must field-butcher!) | Thick Bear Fur, Bear Fat (high-grade salve/lantern oil), Bear Claws, Dense Meat |
| | 16 | **Shadow Panther** | Silent nocturnal tree/brush stalker; leaps from darkness; inflicts severe bleed | `54 kg` | **Midnight Shadow Pelt (Stealth Cloaks!)**, Sharp Claws, Night-Eye Gland |
| | 17 | **Blood-Tusk Razorback** | Armored giant boar; charges through brush; breaks shields | `135 kg` | Thick Armored Hide, **Blood-Tusks (Spear/Sword craft)**, Rich Roast Meat |
| | 18 | **Hobgoblin Raider** | Disciplined steel-armed brute leading Goblin patrols | `72 kg` | Forged Iron Weapons, Raw Ore Pouches, Heavy Leather |
| | 19 | **Ancient Moss Treant** | Disguised as massive gnarled oak near Herbal Sanctuaries; slow crushing sweep | `N/A` (timber) | **Heartwood Timber (Master Bows/Handles)**, Rare Amber Sap |
| **Hidden Dungeons (3 Lairs & Bosses)** | 20 | **Skeleton Sentinel** *(Root-Catacomb)* | Silent ruin patrol; relentless shield-and-blade discipline; immune to bleed | `N/A` | Ancient Rusted Steel, Bone Marrow Essence, Forgotten Silver Coins |
| | 21 | **Giant Tunnel Centipede** *(Root-Catacomb)* | Ceiling/wall ambusher; acidic bite; armored carapace | `48 kg` | **Chitin Plates (Lightweight Armor)**, Acid Gland |
| | 22 | **BOSS: Root-Bound Guardian** *(Root-Catacomb)* | Multi-phase ancient construct; root snare + slam; guards underground shrine | `Boss Cache` | Ancient Silver Cache, **Heart-Root Core**, Masterwork Blueprint Fragment |
| | 23 | **BOSS: War-Chief Krag** *(Goblin War-Warren)* | Heavy cleaver berserker + summons warhorn guards; defends pure ore vault | `Boss Cache` | **Pure Silver & Iron Ore Vault Access**, War-Chief Cleaver, Stolen Trade Chests |
| | 24 | **BOSS: The Ashen Knight** *(Sunken Silver Vault)* | Duelist-grade undead knight (`Parries player attacks!` + Sword Skills!); guards Gold/Silver veins | `Boss Cache` | **Raw Gold & Silver Ore**, Ashen Blade Core, **Unique Meta Skill Trial Catalyst** |

### 1.2 Monster Behavior Tree Architecture (5–10 Hz Server Tick)

```mermaid
flowchart TD
    ROOT["Monster Behavior Tree Tick (5-10 Hz)"] --> ALIVE{"HP > 0?"}
    ALIVE -->|"No"| CORPSE["Spawn Physical Weighted Corpse + Spoilage Timer"]
    ALIVE -->|"Yes"| FLEE{"Wounded < 20% HP & Not Boss/Berserk?"}
    FLEE -->|"Yes"| RETREAT["Flee Toward Den / Break Sightline"]
    FLEE -->|"No"| THREAT{"Hostile / Prey Detected (Sight, Sound, Blood Scent)?"}
    THREAT -->|"Yes"| PACK{"Pack Animal (Wolf / Goblin)?"}
    PACK -->|"Yes"| FLANK["Signal Pack -> Tank Front + Flank Rear + Target Bleeding"]
    PACK -->|"No"| ENGAGE["Execute Species Combat Pattern (Charge / Leap / Parry / Ambush)"]
    THREAT -->|"No"| NIGHT{"Nighttime & Nocturnal Predator?"}
    NIGHT -->|"Yes"| PROWL["Expand Hunt Radius Toward Ring 2 Trails"]
    NIGHT -->|"No"| ECO["Graze / Patrol Territory / Hunt Natural Prey (Wolf -> Boar/Rabbit)"]
```

- **Blood Scent Mechanic**: A bleeding player in the Forest leaves scent nodes every `3 seconds` — Wolves and Shadow Panthers detect bleeding players from **`2×` normal range**, making bandages & *First Aid* literally life-saving!
- **Physical Corpse Hauling**:
  - Small/Medium corpses (`≤ 60 kg`, like Rabbits, Wolves, Adult Boars) can be slung over your shoulder (slowing walk speed by `25–45%` and preventing two-handed combat until dropped!) and carried whole to the **Village Butcher** for maximum price.
  - Huge corpses (`> 90 kg`, like Timber Bears or Blood-Tusks) **must be field-butchered on site** (risking smell attracting wolves while you kneel and carve!) to extract high-value meat cuts, pelts, and fangs into your backpack!

---

## 2. Custom Authoritative Server Architecture (Go + PostgreSQL)

All game truth lives strictly on the **Go Authoritative Server**. The Godot 4 desktop client is a **dumb renderer + input sender + local predictor** — it can NEVER tell the server "I dealt 999 damage," "I spawned 50 Gold," or "I safely logged out."

### 2.1 Concurrency & Sub-Engine Loop Design

| Sub-Engine | Tick Rate | Core Responsibility | Target CPU Time (`100` Players + `156` NPCs + `220` Monsters) |
| :--- | :---: | :--- | :---: |
| **1. Network Gateway & Voice Relay** | Event / `20 Hz` | UDP/QUIC movement & combat packets (Protobuf) + IP-safe Opus VoIP packet forwarding | `< 2.0 ms` |
| **2. Spatial Interest Grid (`35×35` cells)** | `20 Hz` | `100 m × 100 m` grid filtering — each client only receives snapshots of entities within `~120 m` | `< 0.5 ms` |
| **3. Combat, Stamina & Physics Validator** | `20 Hz` | Server-side hitbox arc checks, `180 ms` parry window verification, poise break, stamina/energy deduction, bleed ticks | `< 1.5 ms` |
| **4. Monster Behavior Tree & Ecosystem** | `5 Hz` | 220 active wilderness/dungeon monsters, pack flanking, blood-scent tracking, corpse decay timers | `< 1.0 ms` |
| **5. Witness Perception & Knight Squad FSM** | Event + `5 Hz` | Vision cone + raycast occlusion + sound radius checks, witness reporting, Knight squad pursuit & bounty ledger | `< 0.5 ms` |
| **6. 156-NPC Living Economy & Daily Life** | `1 Hz` | 24-hour family/school/artisan/farm schedules, Utility AI buying/selling, dynamic supply/demand pricing, spoilage ticks | `< 0.8 ms` |
| **7. Persistence & ACID Transaction Worker** | Async Queue / ACID | Atomic PostgreSQL writes for Double-Entry Economy Ledger, Item `UUIDv7` transfers, Motel leases, Safe Rest & Permadeath | Asynchronous (`< 5 ms` DB commit) |
| **TOTAL SERVER FRAME BUDGET** | **`50 ms` per `20 Hz` tick** | **Uses `< 6.5 ms` out of `50 ms` (`~13%` of 1 vCPU core!)** | **Huge headroom on a 2 vCPU / 2–4 GB VPS!** |

### 2.2 Server RAM & Network Bandwidth Budget (`100` Concurrent Real Players)
- **Go Server RAM**: `~180–300 MB` (100 players + 156 NPCs + 220 monsters + spatial grid + preloaded heightmap/building colliders).
- **PostgreSQL RAM**: `~400–600 MB` tuned for 2–4 GB VPS.
- **Network Bandwidth (100 Players)**:
  - Gameplay snapshots (`20 Hz` delta-compressed Protobuf, interest-filtered): `~6–10 KB/s` per player → **`~8 Mbps`** total outbound at peak 100-player load.
  - Opus Voice Relay (`~2.2 KB/s` per active talker, ~30–40 simultaneous speakers): **`~1.5 Mbps`**.
  - Total peak bandwidth: **`~10 Mbps`** — effortlessly supported by any standard `100 Mbps – 1 Gbps` VPS port!

### 2.3 Core PostgreSQL ACID Schema (RMT-Ready From Day 1)

```mermaid
erDiagram
    ACCOUNTS ||--o{ CHARACTERS : owns
    CHARACTERS ||--o{ CHARACTER_SKILLS : practices
    CHARACTERS ||--o{ ITEM_INSTANCES : carries
    CHARACTERS ||--o| MOTEL_LEASES : rents
    CHARACTERS ||--o{ CRIME_RECORDS : commits
    CHARACTERS ||--o| FALLEN_MEMORIAL : archived_on_death
    ECONOMY_ACCOUNTS ||--o{ ECONOMY_LEDGER : debits_credits
    NPC_HOUSEHOLDS ||--o{ NPCS : houses
    NPCS ||--o| ECONOMY_ACCOUNTS : wallet
    CHARACTERS ||--o| ECONOMY_ACCOUNTS : purse_and_vault
    WORLD_CORPSES ||--o{ ITEM_INSTANCES : holds_loot

    CHARACTERS {
        uuid id PK
        uuid account_id FK
        string name UK
        jsonb immutable_appearance
        string innate_trait
        string presence_state
        string criminal_flag
        float hp
        float stamina
        float energy
        float hunger
        float thirst
        float pos_x
        float pos_y
        float pos_z
        timestamp created_at
        timestamp died_at
    }

    ECONOMY_LEDGER {
        bigserial tx_id PK
        uuid tx_group_id
        uuid from_account_id FK
        uuid to_account_id FK
        bigint amount_copper
        string reason_code
        uuid ref_entity_id
        timestamp created_at
    }

    ITEM_INSTANCES {
        uuid item_uuid PK
        string template_id
        uuid owner_entity_id
        string container_type
        float durability
        float freshness
        float quality_grade
        uuid crafter_id
        timestamp created_at
    }
```

- **Why This Schema Protects Future RMT**:
  - Every coin move creates a balanced pair in `ECONOMY_LEDGER` (`CHECK (amount_copper > 0)`, strict ACID balance constraints).
  - Every physical item has a primary key `item_uuid` (`UUIDv7`) — it can belong to **at most ONE** `owner_entity_id` (a Player, an NPC stall, a World Corpse, or a Motel chest) at any instant. Duplication bugs are structurally impossible at the database layer!

---

## 3. Desktop Client Architecture (Godot 4.3+ — `\$0` Free Stack)

| Layer | Technology (100% Free / Open Source) | Design Standard |
| :--- | :--- | :--- |
| **Game Engine** | **Godot 4.3+ (Vulkan Forward+ Renderer)** | Compiles native lightweight `.exe` (Windows) and Linux desktop clients; crisp PBR shadows, volumetric forest mist, SDFGI/real-time sun cycle. |
| **Open-World Streaming** | Custom `250 m × 250 m` Chunk Loader (`196` chunks total) | Keeps only the player's `3×3` nearest chunks (`750 m × 750 m`) at full detail, distant hills as low-poly HLODs — smooth `60+ FPS` on mid-range GTX 1060 / RTX 3050 / integrated Vega desktop PCs! |
| **3D Avatars & Clothing** | **VRoid Studio + Blender + Mixamo** (`.glb` / `.vrm`) | Modular layered outfits/cloaks/weapons attached to unified humanoid skeleton; 9 equippable visual slots; permanent face/hair rig locked after creation. |
| **Textures & Environment** | **Poly Haven & AmbientCG (CC0 4K PBR)** + Modular Village Kit | Realistic cobblestone, weathered oak timber, plaster, wet mud, lush foliage wind shaders, reflective Emerald River water. |
| **Camera & Controls** | Dual **360° Eye-Aligned TPP + FPP** (`V` toggle) | Smooth spring-arm TPP aligned cleanly to avatar eye direction + immersive 3D-viewmodel FPP; minimalist diegetic HUD with zero cluttered keybind overlays. |
| **Voice Client** | Native **Opus Codec (`libopus`)** over UDP to Go Server | Hardware mic selector, Echo Cancellation (AEC), Voice Activity Detection (VAD) or Push-to-Talk, crisp 3D spatial attenuation for Restaurant talks & PvP combat voice. |

---

## 4. Development & Testing VPS Recommendation (`< Rp 200.000`, Indonesia + International)

For **2–3 weeks of development & live multi-player testing** (you in Indonesia + international testers):

| Rank | Provider & Plan | Region | Specs | Est. Cost (2–3 Weeks) | Notes |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1 (Free)** | **Oracle Cloud Always Free (Ampere A1 ARM)** | Singapore | `2–4 OCPU`, `12–24 GB RAM`, `200 GB SSD` | **Rp 0 (FREE)** | Best zero-cost server if Singapore capacity is available (requires debit/credit card verification; Pay-As-You-Go upgrade bypasses "Out of capacity" while staying `Rp 0` inside Always Free limits). |
| **2 (Easy IDR)** | **Biznet Gio NEO Lite `SS 2.2`** | Indonesia | `2 vCPU`, `2 GB RAM`, `60 GB SSD`, Free BW | **Rp 109.000 / month** | Accepts Indonesian QRIS / Virtual Account directly, `5–15 ms` Indonesia ping, easily fits our `~800 MB` Go + PostgreSQL footprint for 2–3 weeks of testing. |
| **3 (Best Global + ID)** | **Vultr Regular Performance (Hourly Billing)** | Singapore | `2 vCPU / 2 GB` (`\$15/mo`) or `2 vCPU / 4 GB` (`\$20/mo`) | **~Rp 120.000 – 160.000** (2 weeks active runtime) | Ideal ping for **Indonesia (`15–25 ms`) + International testers**. Billed strictly per hour — pause/snapshot when not testing! *(Hetzner SG is excluded due to its 2026 price hike above Rp 300k/mo.)* |

> [!TIP]
> **Smart Spending Strategy**: During the first phase of engineering, we build, simulate all `156` NPCs + `220` monsters, and run automated **`100`-bot concurrency & RMT-ledger stress tests locally for Rp 0**. Only rent your paid VPS right before inviting real players for live online testing!
