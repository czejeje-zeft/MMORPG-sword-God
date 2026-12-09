# Sword God Online (v2) — Schedule 9 Plan Review, Master Flowcharts, 12 Customizable Avatars, 24 Monster Visuals & Weapon/Artifact Loot Atlas

> **Purpose**: Picking up right after `Schedule 8 (v2)` (which added 18 CC0 GLB 3D models, 9 Poly Haven PBR texture sets, and animated terrain/water/grass shaders), this document audits the codebase against every user requirement, identifies what did not make sense or remained disconnected, revises the architecture and world layout, and locks down complete **Game Flowcharts**, **12+ Customizable Character Archetypes**, **24 Distinct 3D Monster Designs**, and **Weapon & Artifact Drop Tables** for **Schedules 10–12**.

---

## 1. Plan Audit & Revision Findings (Reviewing Schedule 0–8)

A thorough line-by-line review of `server/` and `client/` at `Schedule 8` uncovered **6 concrete gaps / inconsistencies** that must be revised and wired cleanly before the game is genuinely playable end-to-end:

| # | Audit Finding | Why It Didn't Make Sense | Revision Plan (Schedules 10–12) |
| :-: | :--- | :--- | :--- |
| **1** | **East & West Main Avenues Encroached by Craftsmen Buildings** | In `DesaPemulaBuilder.gd`, Butcher (`(345, -20)`) and Alchemist (`(-340, -15)`) and server `ButcherRect` (`z ∈ [-60, 20]`) / `AlchemistRect` (`z ∈ [-60, 40]`) overlapped the East and West Gate main avenues (`z = 0`). | Shift `ButcherRect` south to `x ∈ [310, 390], z ∈ [-105, -35]` (`(345, -68)`) and `AlchemistRect` north to `x ∈ [-390, -290], z ∈ [35, 115]` (`(-340, +68)`) identically in `server/internal/world/heightmap.go` and `client/scripts/world/DesaPemulaBuilder.gd`. |
| **2** | **Client-Server Gameplay Loop Unwired in `server.go`** | Client sends `C_COMBAT_ACTION`, yet `server/internal/net/server.go` only handled `C_CREATE_CHARACTER`, `C_MOVE_INPUT`, `C_TALK_REQUEST`, and `C_TALK_RESPONSE`. No login resume (`C_AUTH_HELLO`), no live PvE/PvP combat, no `C_HARVEST_CORPSE`, no `C_INTERACT_NPC`, no `C_EQUIP_ITEM`, no `C_SAFE_REST`, and `EntityCorpse` was omitted from `S_WORLD_SNAPSHOT`. | Wire all 15 `C_*` opcodes and 16 `S_*` opcodes cleanly across `server/internal/net/server.go` and `client/scripts/net/NetworkClient.gd`. |
| **3** | **Fewer Than 10 Playable Character Looks & Stubbed Avatar Layers** | `CharacterCreatorUI.gd` hardcoded `face_preset`, `eye_color`, `hair_style`, `skin_tone`, and `build` to single values with 0 presets; `CharacterAvatar.gd` stubbed `apply_equipment_layers(_equip)` to `pass` when transitioning to GLBs. | Add **12 Distinct Customizable Anime-Fantasy Character Presets** + full customization of 6 faces, 8 hairstyles, 8 hair colors, 8 eye colors + heterochromia, 6 skin tones, 4 builds, height, 6 birthmarks, and **all 9 visible equipment layers** attached cleanly onto the GLB humanoid rigs (`UNDER_TUNIC` → `PRIMARY_WEAPON`, `SECONDARY_WEAPON`, `ARTIFACT` glow). Add optional `--bots=12` AI Adventurers in `sgo-server`. |
| **4** | **Missing Weapons, Artifacts & Mob Drops** | `economy/pricing.go` lacked `ARTIFACT` items and most weapon classes (`greatsword`, `dagger`, `spear`, `bow`, `rapier`); `monster/ecosystem.go` only spawned raw meat/pelt/ore templates and never dropped weapons or artifacts; `Ashen Knight`'s `CanParry` flag was unused; monsters never respawned ecologically. | Add **12 Weapons, 10 Artifacts, 9-Layer Armor/Outfits**, per-species weapon/artifact drop tables, boss active parry (`boss_ashen_knight`), ecological monster respawn timers, and visible 3D glowing drops/corpses. |
| **5** | **Only 2 Monster GLB Models & Missing World Navigation/Physics** | `CharacterAvatar.gd` mapped all 24 monster species onto just `mob_wolf` and `mob_goblin` without visual differentiation; Emerald River had zero bridges; buildings/palisade had no `StaticBody3D` collision shapes; terrain stopped abruptly outside the `3×3` active chunks (`375 m` view cutoff). | Build **24 Species-Specific 3D Silhouettes** (enhancing `mob_wolf.glb`, `mob_goblin.glb`, and sculpted species anatomy/antlers/slime-cores/boss armor), **2 Stone-Timber River Bridges**, Misty Lake Fishing Pier, Farmland Windmills/Barns/Fences, single-box building/wall colliders (`4` gates unobstructed), and a lightweight **Outer HLOD Terrain Ring** covering the full `3.5 km × 3.5 km` horizon at `60+ FPS`. |
| **6** | **Keybind Conflict & Skill Persistence Gap** | `skills/progression.go` never persisted XP/levels to SQLite `character_skills`; Knights in `ActPursuingCrim` didn't dynamically track moving Red Players; `E` was already bound to `HORIZONTAL_ARC` Sword Skill so NPC/Loot interaction needs a non-conflicting key (`G`). | Persist `character_skills` in SQLite, add dynamic Knight Squad pursuit & Orange-flag decay, standardize controls (`WASD` move, `LMB/RMB` slash/parry, `Q/E/R/F` Sword Skills, `G` Interact/Loot/Trade, `T` Request-to-Talk, `U` Duel, `I/Tab` Inventory/Outfits/Artifacts, `K` Skills, `V` TPP/FPP). |

---

## 2. Master Game Flowcharts

### 2.1 End-to-End Player & World Flow

```mermaid
flowchart TD
    START["Launch Desktop Client -> Connect ws://host:7777/ws"] --> AUTH["C_AUTH_HELLO (Account Username / Token)"]
    AUTH -->|"Living Character Exists"| SPAWN["S_WELCOME + Sync Inventory, 9-Layer Equip, 27 Skills & Position"]
    AUTH -->|"New Account OR Previous Character Died"| CREATOR["One-Time Character Creation Studio (12 Presets + Full Customization)"]
    CREATOR -->|"Lock Identity Forever (C_CREATE_CHARACTER)"| SPAWN

    SPAWN --> HUB["Desa Pemula (1km x 1km Walled Safe-Law Hub)"]
    HUB -->|"Train Safe Lv 0-25 (G)"| DOJO["Knight Dojo & Academy (Non-Lethal Wooden Sparring + Seminars)"]
    HUB -->|"Eat Meal / Socialize (G / T)"| REST["Golden Hearth Restaurant (Restore Energy + Short-Break + Request-to-Talk)"]
    HUB -->|"Rent Room & Sleep (G)"| MOTEL["Traveler's Rest Motel (40 Rooms -> SAFE_SLEEP_MOTEL)"]
    HUB -->|"Trade / Forge / Craft (G)"| ECON["Butcher, Blacksmith, Market, Tailor, Alchemist, Mint"]

    HUB -->|"Walk Out N/S/E/W Gate"| WILD["Concentric Wilderness (Ring 1 Farms -> Ring 2 River/Woods -> Ring 3 Deep Forest)"]
    WILD -->|"Explore Unmarked Landmarks"| DUNG["3 Open-World Hidden Dungeons & 4 Herbal Sanctuaries"]
    WILD -->|"Hunt 24 Monster Species"| COMBAT["Real-Time Parry/Poise/Sword-Skill Combat (20 Hz Server)"]
    DUNG --> COMBAT

    COMBAT -->|"Monster HP == 0"| DROP["Spawn Physical Corpse + Weapon/Artifact/Ore Drops"]
    DROP -->|"G: Loot / Field Butcher / Carry Whole"| HAUL["Haul Loot & Carcasses Back Through Forest & Gates"]
    HAUL --> ECON

    COMBAT -->|"Player HP == 0"| DEATH["ATOMIC PERMADEATH: Drop All Gear/Coin -> Hall of the Fallen -> Rebirth"]
    HUB -->|"Alt+F4 Outside Motel/Restaurant"| VULN["DISCONNECTED_VULNERABLE (Body Remains in World!)"]
    VULN -->|"Killed Offline"| DEATH
```

### 2.2 Combat, Active Parry, Witness Law & Automatic Combat Voice Flow

```mermaid
flowchart TD
    ACT["Player Action: LMB Slash / RMB Parry / Q-E-R-F Sword Skill"] --> CHECK{"Target Within Reach & Stamina OK?"}
    CHECK -->|"No"| MISS["Swing Misses / Exhausted"]
    CHECK -->|"Yes"| PARRY{"Defender Within 180ms Active Parry Window? (or Ashen Knight Boss)"}
    PARRY -->|"Yes"| RIPOSTE["0 Damage + 1.1s Poise Break Stagger + Flash Sparks + Parry Sound"]
    PARRY -->|"No"| DMG["Apply Mastery-Scaled Damage + Check Block/Guard Break + Bleed"]

    DMG -->|"Target = Monster"| MOBHP{"Monster HP <= 0?"}
    MOBHP -->|"Yes"| MOBDROP["Spawn Weighted Corpse + Roll Weapon/Artifact/Material Drops + Award Skill XP"]
    MOBHP -->|"No"| AGGRO["Monster Retaliates / Flanks / Flees (<20% HP)"]

    DMG -->|"Target = Player"| MODE{"Wooden Spar / Yield Duel?"}
    MODE -->|"Yes"| YIELD["HP Floors at 1 or 15% + Non-Lethal Yield (0% Permadeath)"]
    MODE -->|"No (Lethal PvP)"| HOTMIC["Server Immediately Activates COMBAT_HOT_MIC Opus Relay"]
    HOTMIC --> WITNESS["Witness Engine: 156 NPCs + Players (110° Cone + Building LoS + 42m Audio)"]
    WITNESS -->|"Witnessed & Victim Lawful"| FLAG["Escalate ORANGE_AGGRESSOR / RED_PLAYER + Dispatch Knight Squad"]
    WITNESS -->|"Target HP <= 0"| PKDEATH["Atomic Permadeath -> Physical Lootable Corpse + Bounty Payout"]
```

---

## 3. Game Avatar System — 12 Customizable Archetypes & 9 Visual Layers

Every player starts by picking one of **12 Anime-Fantasy Character Presets** (so players immediately have >10 distinct iconic heroes) **and** can freely customize every facial, hair, body, outfit, and innate trait attribute before locking their biological identity at birth. Afterward, **9 equipment layers + Artifact charm** continuously evolve how the character looks in 3D:

### 3.1 The 12 Playable Character Presets

| # | Archetype Preset | Visual Signature (Face, Hair, Eyes, Build) | Recommended Trait | Starting Look & Signature Gear |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Black Swordsman** | Sharp anime gaze, spiky raven hair, steel-grey eyes, Balanced `175 cm` | `IRON_LUNGS` | Midnight longcoat tunic, black boots, iron blade |
| **2** | **Flash Duelist** | Elegant oval face, long chestnut hair, hazel eyes, Lean `168 cm` | `KEEN_EYE` | Crimson-trimmed ivory tunic, fine leather boots |
| **3** | **Crimson Vanguard** | Strong jaw, short crimson hair, amber eyes, Broad `186 cm`, Left Brow Scar | `BROAD_SHOULDERS` | Heavy brigandine vest, iron greaves, heavy blade |
| **4** | **Emerald Ranger** | Freckled face, windswept forest-green ponytail, emerald eyes, Lean `170 cm` | `KEEN_EYE` | Moss-green ranger tunic, soft stalking boots |
| **5** | **Silver Shadow Scout** | Narrow fierce gaze, silver-white bob, violet eyes, Lean `165 cm` | `NIGHT_SIGHT` | Charcoal stealth tunic, dark wraps |
| **6** | **Sapphire Lancer** | Calm noble brow, swept cobalt hair, blue eyes, Athletic `181 cm` | `IRON_LUNGS` | Cobalt knight-squire surcoat, cuffed boots |
| **7** | **Amber Herbalist** | Warm expressive eyes, braided honey-blonde hair, amber eyes, Lean `163 cm` | `STEADY_HANDS` | Cream apothecary apron tunic, satchel straps |
| **8** | **Golden Quartermaster** | Charismatic smile, tousled golden hair, heterochromia eyes, Balanced `177 cm` | `SILVER_TONGUE` | Royal plum merchant coat, brass buckle |
| **9** | **Obsidian Ronin** | Stoic brow, tied obsidian topknot, dark eyes, Athletic `179 cm`, Silver Lock | `NIGHT_SIGHT` | Indigo hakama-style coat skirt, iron guard |
| **10** | **Master Forge Apprentice** | Broad cheek, short copper-brown hair, warm brown eyes, Broad `183 cm` | `STEADY_HANDS` | Charcoal leather apron, reinforced gauntlets |
| **11** | **Skyward Cartographer** | Bright eyes, wavy sky-blue hair, teal eyes, Balanced `172 cm`, Cheek Freckles | `SILVER_TONGUE` | Teal explorer tunic, rolled-map pack |
| **12** | **Twilight Beast-Tracker** | Weathered brow, wild ash-brown hair, gold eyes, Athletic `180 cm` | `BROAD_SHOULDERS` | Russet fur-trimmed tunic, wolf-tooth necklace |

### 3.2 Full Appearance & 9-Layer Equipment Architecture
- **Permanent Birth Customization**:
  - `face_preset` (6), `eye_color` (8 + heterochromia), `hair_style` (8 modeled 3D shapes: *Spiky*, *Long Straight*, *Ponytail*, *Twin-Tails*, *Bob*, *Topknot*, *Braided*, *Swept*), `hair_color` (8), `skin_tone` (6), `build` (`Lean`, `Balanced`, `Athletic`, `Broad`), `height_cm` (`155–195`), `birthmark` (6), `innate_trait` (6), `voice_profile` (4).
- **9 Visible Outfit & Equipment Layers + Artifact Charm**:
  1. `UNDER_TUNIC` (dyed linen/silk/wool base shirt & coat skirt)
  2. `TROUSERS` (cloth/leather/iron-greave leggings)
  3. `BOOTS` (travel boots, stealth wraps, steel sabatons)
  4. `CHEST_ARMOR` (leather jerkin, chain hauberk, steel breastplate, boss plate)
  5. `CLOAK` (draped wool, Wolf-Hide, Midnight Shadow Panther cloak)
  6. `GLOVES` (leather wraps, archery bracers, steel gauntlets)
  7. `BELT_SCABBARD` (hip/cross-back sheath & buckle)
  8. `BACKPACK` (explorer pack / pelt sling)
  9. `PRIMARY_WEAPON` & `SECONDARY_WEAPON` (1H Swords, Rapiers, Greatswords, Twin Daggers, Spears, War Cleaver, Ashwood Bow, Oak/Iron Shield, Wooden Dojo Blade)
  - **Plus `ARTIFACT` Slot**: Physical relic worn as an illuminated shoulder/chest crest or talisman granting grounded combat/survival modifiers!

---

## 4. World Map & Performance Revision (`3.5 km × 3.5 km`)

```mermaid
flowchart LR
    subgraph W ["3,500m x 3,500m Seamless World (196 Chunks, 1,225 Spatial Cells)"]
        direction TB
        V["Desa Pemula (1km x 1km): Clear N/S/E/W Avenues, 48 Homes, School, Dojo, Restaurant, 40-Room Motel, 24 Market Stalls, Craftsmen"]
        R1["Ring 1 Farmlands (500-750m): Windmills, Barns, Wheat Fields, Rail Fences"]
        R2["Ring 2 Frontier (750-1100m): Boar Meadows, 2 Emerald River Bridges, Misty Lake Pier, Pine Woods, Quarry Ruins"]
        R3["Ring 3 Deep Forest & Dungeons (1100-1750m): Ancient Canopy, 4 Herbal Sanctuaries, 3 Ornate Dungeon Portals"]
    end
```

- **Performance Budget (`60+ FPS` Smooth Desktop Target)**:
  - Active `3×3` high-resolution chunks (`20×20` subdivisions) + lightweight outer HLOD terrain ring (`6×6` subdivisions per chunk) so there are zero missing terrain voids and minimal triangle counts.
  - `MultiMeshInstance3D` instancing for all `850+` multi-tiered forest trees & farmland wheat/rocks.
  - Lightweight single-`BoxShape3D` `StaticBody3D` colliders per building and palisade wall segment (leaving the `28 m` N/S/E/W gates clear).

---

## 5. Complete 24 Monster Species, Weapons & Artifact Drop Atlas

Every monster drops physical weighted resources AND has an authentic chance to drop **Weapons** (especially armed Goblins, Hobgoblins, Skeletons, and Dungeon Bosses) and rare **Artifacts**:

| Monster / Boss | Zone | 3D Silhouette | Primary Drop / Carcass | Weapon / Artifact Drop |
| :--- | :--- | :--- | :--- | :--- |
| 1. Horned Field Rabbit | Ring 1 | Eared rabbit + horn | Tender Rabbit Meat (`3 kg`) | `artifact_lucky_horn` (*Lucky Rabbit Horn*) |
| 2. Crop Fox | Ring 1 | Slender fox + bushy tail | Fox Pelt (`7 kg`) | `artifact_amber_charm` (*Sunlit Amber Charm*) |
| 3. Meadow Slime | Ring 1 | Translucent green dome + core | Coagulant Gel (`5 kg`) | `potion_slime_gel` / `artifact_dew_core` |
| 4. Stray Young Boar | Ring 1 | Small tusked boar | Pork Cuts (`24 kg`) | `dagger_bone_hunting` (*Boar-Bone Skinning Knife*) |
| 5. Adult Wild Boar | Ring 2 | Heavy tusked boar | Whole Boar Carcass (`58 kg`) | `artifact_tusk_pendant` (*Ivory Tusk Pendant*) |
| 6. River Slime | Ring 2 | Translucent aqua dome + core | Pure Aqua-Gel (`8 kg`) | `artifact_river_tear` (*Emerald River Tear*) |
| 7. Dire Swamp Frog | Ring 2 | Crouched amphibian + eyes | Venison/Frog Cuts (`22 kg`) | `cloak_traveler_wool` |
| 8. Forest Stag | Ring 2 | Tall stag + branching antlers | Prime Venison (`75 kg`) | `bow_ashwood_hunter` (*Ashwood Hunter Bow*) |
| 9. Giant Emerald Pike | Ring 2 | Finned aquatic predator | Prime River Fish (`14 kg`) | `artifact_river_tear` (*Emerald River Tear*) |
| 10. Gray Forest Wolf | Ring 2 | Lupine hunter + tail | Whole Wolf Carcass (`36 kg`) | `artifact_wolf_fang_totem` (*Gray Wolf Fang Totem*) |
| 11. Goblin Scavenger | Ring 2 | Hunched green goblin + club | Iron Ore & Stolen Coin | `sword_goblin_scimitar` (*Jagged Goblin Scimitar*) |
| 12. Goblin Slinger | Ring 2 | Lean goblin + sling | Iron Ore & Flint | `dagger_shadow` (*Pilfered Steel Dagger*) |
| 13. Woodland Hornet Swarm | Ring 2 | Orbiting winged hornets | Crimson Bloodroot / Honey | `artifact_moonpetal_brooch` (*Wild Honey & Moonpetal Relic*) |
| 14. Alpha Dire Wolf | Ring 3 | Massive wolf + glowing eyes | Alpha Wolf Carcass (`68 kg`) | `blade_silver_fang`, `artifact_wolf_fang_totem` |
| 15. Timber Bear | Ring 3 | Hulking brown bear + claws | Prime Bear Cuts (`190 kg`) | `artifact_bear_claw_crest` (*Timber Bear Claw Crest*) |
| 16. Shadow Panther | Ring 3 | Lithe black panther + violet eyes | Midnight Shadow Pelt (`54 kg`) | `cloak_shadow_panther`, `artifact_night_eye_gem` (*Night-Eye Obsidian Gem*) |
| 17. Blood-Tusk Razorback | Ring 3 | Armored giant boar + crimson tusks | Armored Boar Cuts (`135 kg`) | `spear_blood_tusk` (*Blood-Tusk Halberd*) |
| 18. Hobgoblin Raider | Ring 3 | Broad armored hobgoblin + blade | Forged Iron & Ore (`72 kg`) | `sword_iron_long`, `chest_iron_brigandine`, `artifact_goblin_warhorn` |
| 19. Ancient Moss Treant | Ring 3 | Gnarled oak giant + canopy | Rare Bloodroot / Timber | `bow_heartwood_master` (*Heartwood Recurve Bow*), `artifact_heart_root_core` |
| 20. Skeleton Sentinel | Dungeon 1 | Articulated bone knight + shield | Silver Ore & Ancient Coins | `spear_catacomb_steel`, `shield_iron_kite`, `artifact_silver_signet` |
| 21. Giant Tunnel Centipede | Dungeon 1 | Segmented armored carapace | Acid Coagulant & Chitin (`48 kg`) | `chest_chitin_cuirass` (*Carapace Chitin Cuirass*) |
| 22. **BOSS: Root-Bound Guardian** | Dungeon 1 | Colossal root-stone golem | Silver Cache & Heart-Root | `rapier_lambent_light`, **`artifact_heart_root_core`** |
| 23. **BOSS: War-Chief Krag** | Dungeon 2 | Horned skull-helm warlord | Pure Silver Ore Cache | **`cleaver_warchief_krag`**, **`artifact_goblin_warhorn`** |
| 24. **BOSS: The Ashen Knight** | Dungeon 3 | Undead plate duelist (Active Parry!) | Raw Gold & Silver Ore | **`greatsword_ashen_knight`**, **`sword_elucidator_masterwork`**, **`artifact_sword_god_crest`** |

---

## 6. Second-Pass Plan Audit & Revision (Schedule 13 Review of Schedules 0–12)

Re-inspecting the implemented Go server (`server/`) and Godot 4.3+ client (`client/`) end-to-end exposed **9 remaining physical, performance, and gameplay-loop flaws** that did not make sense in live play. Schedules 14 and 15 resolve every single one cleanly:

| # | Second-Pass Audit Finding | Why It Didn't Make Sense | Revision Locked for Schedules 14–15 |
| :-: | :--- | :--- | :--- |
| **7** | **House #34 Overlapped Windmill & Bakery + Go/Godot Home Drift** | `DesaPemulaBuilder` placed House #34 at `(264, -331)` directly inside `MillBakeryRect` (`x∈[220,300], z∈[-340,-260]`), and Go `homePosFor` (`-430, 78, -445, 48`) drifted from Godot (`-420, 76, -435, 52`). | Share one exact deterministic `HouseholdPos(hh)` formula (`-420 + col*76`, `-435 + row*52`) between Go & Godot and relocate **Windmill & Bakery** cleanly to `(350, -205)` (`x∈[310,390], z∈[-245,-165]`), clear of all 48 houses and roads. |
| **8** | **Server Ignored Bridge & Misty Lake Pier Elevations** | `player_sim.go` used `HeightAt()` instead of `SurfaceHeightAt()`, causing players crossing the Emerald River bridges or standing on Misty Lake Pier (`x∈[-842,-814], z∈[-124,-116]`) to count as swimming underwater! | Implement `IsOnPier` and `SurfaceHeightAt` identically in `heightmap.go` and `WorldHeight.gd` so bridges and the pier keep players dry and elevated in sync. |
| **9** | **Avatar Equipment, Hair & Monsters Froze During Walk/Slash + 20 Hz Lag** | `CharacterAvatar.gd` placed `_visual_node` as a sibling of `_hair_anchor` / `_equip_anchor` / `_weapon_anchor`, so walking and slashing left hair/armor/weapons behind; plus `MainGame.gd` rebuilt all 15 equipment nodes 20 times/sec per remote player! | Parent all layers and monster parts under a shared `_anim_pivot`, dirty-check appearance/equipment updates (eliminating 99.9% of 20 Hz allocations), snap newly spawned entities, animate remote walkers/combat VFX, and fix FPP weapon model switching + slash tween. |
| **10** | **Creator Premature Close, Missing Potions, & Preset Gaps** | `CharacterCreatorUI` hid before server `S_WELCOME` (locking player out on duplicate name errors) and lacked `anime_06` / `short_crop` options; `DiegeticHUD` checked `MEDICINE` instead of `POTION`, making `coagulant_salve` & `bandage_linen` unusable! | Keep Creator open until `S_WELCOME`, add `anime_06` + `short_crop` + Randomizer, add `"POTION"` to `DiegeticHUD` use actions, display all 11 equip/artifact slots, and add Restaurant Terrace fallback interaction. |
| **11** | **Hardcoded 1H Sword XP & Missing Gathering / Crafting Loops** | Greatswords, Spears, Daggers, and Bows still leveled `one_handed_sword` at `2.6 m` melee reach; Herbal Sanctuaries, Misty Lake Fishing Pier, Quarry Ore Veins, and Artisan Crafting (Blacksmith/Alchemist/Tailor/Butcher) had no live gameplay actions. | Add weapon-class skill routing (`two_handed_sword`, `dagger`, `spear`, `bow_archery` `18 m` reach), `C_GATHER_RESOURCE` at Sanctuaries/Pier/Quarry, and `CRAFT` recipes at village artisans while preserving strict `UUIDv7` + `NetSystemSum == 0` RMT conservation. |

### 6.1 Revised Gathering, Crafting & Weapon-Class Loop Flowchart

```mermaid
flowchart LR
    EXP["Explore Open World (Ring 1-3 & Dungeons)"] --> GATH{"Node Nearby? [G]"}
    GATH -->|"Herbal Sanctuary"| HERB["Gather Crimson Bloodroot (+Herbalism XP)"]
    GATH -->|"Misty Lake Pier / River"| FISH["Cast Line -> Catch River Fish (+Fishing XP & Rare Artifact)"]
    GATH -->|"Foothill Quarry / Ruins"| MINE["Mine Raw Iron / Silver Ore (+Endurance XP)"]
    GATH -->|"Slay 24 Monster Species"| LOOT["Physical Corpse: Weapons, Artifacts, Pelts, Meat & Ore"]

    HERB --> ART["Return to Desa Pemula Artisans [G]"]
    FISH --> ART
    MINE --> ART
    LOOT --> ART

    ART -->|"Village Chief Mint"| MINT["MINT_ORE -> Audited Currency Injection"]
    ART -->|"Blacksmith / Alchemist / Tailor / Butcher"| CRAFT["CRAFT (Consume UUIDv7 Inputs + Double-Entry Fee -> New Gear/Salve/Jerky)"]
    CRAFT --> EQUIP["Equip [I]: Weapon Class Determines Combat Reach & Trained Skill!"]
    EQUIP --> EXP
```

---

## 7. Third-Pass Plan Audit & Revision (Terrain Valley, Shoreline Bridges & HUD/Craft Parity)

Running mathematical coordinate & elevation sweeps across the entire `3.5 km × 3.5 km` heightmap and cross-checking `server/` against `client/` uncovered **3 additional structural flaws** in Schedule 13's draft plan that we revise right now before coding Schedules 14–15:

| # | Third-Pass Audit Finding | Why It Didn't Make Sense | Revised Fix for Schedules 14–15 |
| :-: | :--- | :--- | :--- |
| **12** | **Unintended Flooded Southern/Western Valley & Underwater Bridge/Pier Ends** | In `HeightAt(x, z)`, negative trigonometric lobes dropped `wildY` down to `-16 m`, flooding Boar Meadows, South Farmlands, and leaving `BridgeWestW (-960, 0)` (`-6.77 m`), `BridgeSouth` ends (`-4.9..-6.4 m`), and `Misty Lake Pier` (`-828, -120`, `-5.7 m`) submerged or marooned far offshore! | Keep all 19 shared trigonometric constants while clamping rolling terrain hills `hillVal >= 2.2` before carving Emerald River & Misty Lake. Extend `RiverBridgeWestRoad` (`x ∈ [-1110, -800]`), `RiverBridgeSouth` (`x ∈ [-1060, -910]`), and `MistyLakePierRect` (`x ∈ [-844, -796], z ∈ [-124, -116]`) so both bridge abutments and the pier shore connect flush onto dry land (`+1.5m .. +4.4m`). |
| **13** | **Windmill vs GrandMarket Overlap, Missing Carpenter Building & Chief Manor Offset** | Relocating `MillBakeryRect` to `x ∈ [310, 390]` overlapped `GrandMarketRect` (`MaxX: 330`) by `20 m`; `society.go` placed 3 Carpenters at `(270, 70)` with no 3D workshop; and `DesaPemulaBuilder` placed Chief Manor at `(0, 92)` outside `ChiefManorRect` (`z ∈ [110, 210]`). | Place `MillBakeryRect` cleanly at `x ∈ [340, 420], z ∈ [-245, -165]` (`(380, -205)`), tighten `GrandMarketRect` (`MaxX: 310`), add `CarpenterRect` (`x ∈ [235, 300], z ∈ [40, 100]`) + 3D workshop in Godot, align Chief Manor to `(0, 122)`, and share `HouseholdPos(hh)` identically between Go & Godot. |
| **14** | **HUD Sell-Tab Role Mismatch, Hardcoded Motel Price & Unarmed/Shield XP Gaps** | `DiegeticHUD` checked `"TAILOR"` instead of `"TANNER_TAILOR"`, hardcoded `8 C/day` instead of server Motel tier rates (`100/180/320 C`), lacked aim-cone scoring on `18 m` bow shots, and gave zero combat XP to `shield_guard` blocks or `unarmed` strikes. | Use `"TANNER_TAILOR"` & `"MILLER_BAKER"` sell tabs, render live Motel `tier` & `daily_rate_copper`, add `shield_guard` block XP + `unarmed` unarmed XP + directional aim-cone filtering on `dir_yaw`, and add craftable `greatsword_iron_heavy` & `spear_iron_hunter` so all 5 martial classes are craftable early. |

### 7.1 Revised World Water, Bridge, Pier & Craftsmen Topology

```mermaid
flowchart LR
    WEST["West Wilderness Bank (x=-1110, y=+2.9m)"] ---|"Arched West Bridge [-1110..-800, z=0]"| VGATEW["Desa Pemula West Gate (-500, 0)"]
    LAKE["Misty Lake Basin (-980, -120, y=-5.2m)"] ---|"Misty Lake Fishing Pier [-844..-796, z=-120]"| ESHORE["East Lake Shore (x=-796, y=+1.6m)"]
    SWBANK["SW Bank (x=-1060, y=+2.2m)"] ---|"Caravan Bridge [-1060..-910, z=-460]"| SEBANK["SE Bank (x=-910, y=+2.2m)"]
    VGATEW --- PLAZA["Central Plaza (0, 0) & Chief Manor (0, 122..160)"]
    PLAZA --- MARKET["Grand Market [110..310, -240..-70]"]
    PLAZA --- CRAFT["Deconflicted Craft Quarter: Carpenter (268,70), Blacksmith (355,75), Butcher (350,-70), Tanner (427,-90), Windmill (380,-205)"]
```
