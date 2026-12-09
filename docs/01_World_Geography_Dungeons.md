# Sword God Online (v2) — Master Bible, Volume 1
## World Geography, Living Village Blueprint, Wilderness Ecology & Hidden Dungeons

> **Scope of Volume 1**: Exact spatial architecture of the `3.5 km × 3.5 km` v1 world (`12.25 km²`), every district and building of *Desa Pemula* (Starter Village), concentric wilderness rings from outer farmlands to deep ancient forests, hidden herb sanctuaries, rare dungeon discovery mechanics, climate/time cycles, and the realistic anime-fantasy visual/audio standard.

---

## 1. World Coordinate System & Macro Spatial Layout

The v1 server hosts a single seamless, non-instanced landmass of **`3,500 m × 3,500 m`** (`X ∈ [-1750, +1750]`, `Z ∈ [-1750, +1750]`), centered on the Town Square Fountain of *Desa Pemula* at `(0, 0)`.

- **Terrain Streaming Unit**: Divided into `14 × 14 = 196` terrain chunks (`250 m × 250 m` each) for Godot 4 LOD streaming, and `35 × 35 = 1,225` spatial interest cells (`100 m × 100 m` each) on the Go authoritative server.
- **No Loading Screens**: Walking from your Motel room, through the Market, out the South Gate, across the Outer Farmlands, into the Whispering Forest, and down into a discovered Dungeon entrance is **100% physically continuous**.

```mermaid
flowchart TD
    subgraph RING3 ["Ring 3: Deep Ancient Forest, Ravines & Hidden Dungeons (1100m - 1750m)"]
        D1["NW: Twilight Canopy & Ancient Mossy Catacomb (Hidden Dungeon)"]
        D2["NE: Blood-Wolf Ridge & Sunken Iron Vault (Hidden Dungeon)"]
        D3["SW: Misty Marsh & Forgotten Herbal Sanctuary"]
        D4["SE: Shattered Quarry & Goblin War-Warren (Hidden Dungeon)"]

        subgraph RING2 ["Ring 2: Frontier Forest, Riverlands & Hunting Grounds (750m - 1100m)"]
            F1["North: Whispering Pine Woods (Wolf Packs & Stags)"]
            F2["West: Emerald River & Misty Lake (Fishing, Clay, Slimes)"]
            F3["East: Foothill Ruins & Copper Veins (Goblin Scavengers)"]
            F4["South: Boar Meadows & Merchant Caravan Road"]

            subgraph RING1 ["Ring 1: Outer Farmlands & Pastures (500m - 750m)"]
                FM1["Golden Wheat Fields, Windmills & Barns"]
                FM2["Vegetable Plots, Herb Gardens & Apple Orchards"]
                FM3["Cattle, Sheep & Poultry Pastures (Light Knight Patrols)"]

                subgraph CORE ["Core: Desa Pemula / Starter Village (1000m x 1000m Walled Settlement)"]
                    V["Town Square, Chief Manor & Mint, Knight Garrison & Training Center, Village School & Academy, Grand Market, Restaurant, Motel, Craftsmen Quarter, Family Homes"]
                end
            end
        end
    end
```

---

## 2. Starter Village (*Desa Pemula* — `1,000 m × 1,000 m`)

Enclosed by a `6 m` high stone-and-timber palisade wall (`X ∈ [-500, +500]`, `Z ∈ [-500, +500]`) with 8 corner/mid-wall watchtowers and 4 fortified gates (**North, South, East, West**). Every gate has double oak doors (closed partially at night, manned 24/7 by rotating Knight squads) that physically block wilderness monsters from wandering in.

### 2.1 Complete District & Building Directory

| District | Coordinates (Approx.) | Buildings & Facilities | Living World Purpose |
| :--- | :--- | :--- | :--- |
| **1. Central Plaza (*Alun-Alun*)** | `(-90..+90, -90..+90)` | Stone Fountain, **Memorial Monument (Hall of the Fallen)**, **Official Bounty & Tax Notice Board**, Town Crier podium | Social hub, memorial of permadead players, public Red Player wanted posters, dynamic market price announcements. |
| **2. Civic & Governance Ward** | North-Center `(-120..+120, +90..+240)` | **Village Chief's Manor & Courtroom**, **Village Treasury & Mint**, Tax & Land Registry Office | Houses the Chief, Clerk, and Minting Press. Sets tax rates, issues Knight salaries, mints verified Silver/Copper coin from mined ore, hears disputes. |
| **3. Knight Garrison & Training Center** | Northeast `(+120..+420, +120..+420)` | **Knight Barracks**, **Open-Air Training Yard & Dojo**, Archery Range, Armory, **Holding Cells / Prison**, North-East Watchtower | Headquarters of 24 Knight NPCs. Runs daily drills for NPC squires **and player training sessions** (wooden-sword sparring, parry drills, conditioning). |
| **4. Village School & Academy (*Akademi Desa*)** | Northwest `(-420..-120, +120..+340)` | **Children's Schoolhouse (3 Classrooms)**, **Scholar's Library & Lecture Hall**, Botanical Study Garden, Playground Courtyard | NPC children attend school `08:00–14:00`. Players can pay tuition to Scholars & Master Artisans for structured lessons (Monster Anatomy, Herbalism, Appraisal, Commerce, Mapmaking). |
| **5. Grand Market (*Pasar Rakyat*)** | Southeast `(+90..+360, -260..-60)` | **24 Modular Market Stalls** (produce, meat, bread, cloth, potions, tools, weapons), Covered Auction/Trade Pavilion, Goods Weighing Station, Wagon Loading Yard | Real-time physical trade center. Every stall displays physical stock from real NPC/player production. Players can rent empty stalls daily to sell crafted goods. |
| **6. Hospitality Row** | Southwest `(-320..-90, -240..-60)` | **The Golden Hearth Restaurant & Tavern** (2 floors, 18 tables, outdoor terrace, kitchen, cellar), **Traveler's Rest Motel / Inn** (3 floors, 40 physical lockable rooms, reception desk, courtyard stable) | Primary Safe Rest zones. Restaurant cooks real meals from Butcher/Farmer stock (restores Energy/Hunger + Short-Break safe rest + social table seating). Motel provides paid Long-Rest locked rooms. |
| **7. Craftsmen Quarter** | East `(+260..+470, -120..+120)` | **Blacksmith Forge & Smelter**, **Butcher's Abattoir & Smokehouse**, **Tannery & Leatherworks**, **Tailor & Weaver Shop**, **Alchemist Apothecary**, **Windmill & Bakery**, **Carpenter & Fletcher** | The industrial heart of the village. Players haul physical monster corpses directly to the Butcher's cart/hook; Blacksmiths forge real weapons from smelted ore + monster fangs. |
| **8. Inner Commons & Shrine** | West `(-470..-240, -120..+120)` | **Small Herb & Kitchen Gardens**, Village Well, **Healer's Clinic**, **Quiet Memorial Shrine** | Everyday rural life, emergency medical treatment for severe bleeds/fractures (paid in coin), quiet meeting spots. |
| **9. Residential Family Quarters** | South & Outer Ring `(-460..+460, -470..-250)` + West/North pockets | **48 Individual NPC Family Houses** (cottages, two-story merchant homes, artisan apartments, small backyards with laundry lines, chicken coops, woodpiles) | Every single one of the ~150+ NPCs has a real assigned bed, home, family unit (parents, kids, elders), and household pantry! |

### 2.2 Detailed Interior Design of Key Interactive Buildings

#### A. The Golden Hearth Restaurant & Tavern
- **Layout**: Entrance foyer → Main dining hall with 14 wooden tables (4 chairs each) + long bar counter (8 stools) → 4 semi-private alcove booths → Open serving window to the Kitchen (players can literally watch the Chef chopping Boar meat and stirring stew!) → Cold pantry cellar.
- **Gameplay Mechanics**:
  - Walk up to Waitstaff or Bar Counter to view **today's live menu** (auto-generated from real pantry stock!).
  - Sit at an empty chair/table → eat/drink with animations to restore **Hunger, Thirst, and Energy/Stamina Cap**.
  - **Social Table System**: While seated, other players can approach and send a *"Request to Talk & Join Table"* popup. Accepting slides out an adjacent chair, sits them down, and opens private live voice chat.
  - **Short-Break Safe Zone**: While seated with an active meal/drink order, disconnecting enters `SHORT_BREAK_SAFE` (protected up to 45 real minutes, guarded by tavern security/Knights).

#### B. Traveler's Rest Motel / Inn
- **Layout**: Ground-floor Reception Desk (Innkeeper NPC + Room Key Rack showing visually which keys are out!) → Common Lounge → Floors 2 & 3 with **40 physical rooms** (28 Standard Rooms, 10 Medium Rooms with Storage Chests, 2 Deluxe Suites with Lockable Strongboxes).
- **Gameplay Mechanics**:
  - Rent a specific physical room number (e.g., `Room 204`) for `1`, `3`, or `7` real days (paid upfront in Silver/Copper).
  - Receive a physical **Room Key Item** (or biometric/ledger room bind so pickpockets can't steal your offline safety, while physical guests can be invited in!).
  - Lock door from inside → lie on bed → click **Enter Deep Rest** → server writes ACID transaction `SAFE_SLEEP` and cleanly hibernates your character until you log back in or rent expires.

#### C. Knight Training Center & Dojo
- **Layout**: Sand-packed Sparring Pit (with spectator benches), 12 Straw Training Dummies, Heavy Timber Strength Logs, Footwork Obstacle Course, Wooden Weapon Rack (blunted practice swords, spears, shields, bows), Instructor Platform.
- **Gameplay Mechanics**:
  - **Non-Lethal Sparring Zone**: Weapons picked from the Training Rack deal **blunt stamina/bruise damage only** — HP floors at `1` (`KNOCKOUT / YIELD`), meaning **zero permadeath risk** inside sanctioned wooden-weapon sparring!
  - **Daily Knight Drills**: At `07:00`, `13:00`, and `17:00` game time, Knight Instructors lead real group drills (Parry timing, Footwork, Shield Stance). Players who pay a small daily training fee (`5–15 Copper`) gain a **Training Focus Multiplier (`1.5×` early skill XP)** up to `Lv 25` (foundational mastery).
  - **Official 1v1 Wooden-Weapon Challenge**: Players can challenge each other or Knight Instructors in the ring (auto-activates Combat Voice between duelists!).

#### D. Village School & Academy (*Akademi Desa*)
- **Layout**: Warm stone-and-timber campus with a bell tower (rings at `08:00`, `12:00`, `14:00`), Children's Classrooms, Adult Scholar Lecture Hall, Herb Drying Greenhouse, Reading Tables.
- **Living Atmosphere**: Every morning (`07:30–08:00`), ~20 NPC children walk from residential homes to the schoolyard, chatting and running; during noon recess they play tag in the courtyard; at `14:00` they walk home or help parents on the farms/stalls.
- **Player Education**: Players can attend paid seminars taught by NPC Scholars & Master Craftsmen to unlock/accelerate **Knowledge Skills** (*Monster Anatomy* for cleaner corpse harvesting, *Botany & Herbalism* to spot rare deep-forest herbs, *Appraisal*, *Basic Accounting & Trade Law*, *Cartography*).

---

## 3. Concentric Wilderness World-Building (`2.5 km × 2.5 km` Outer Expanse)

The world outside the walls is intentionally layered like classic anime fantasy (*Mushoku Tensei*, *Frieren*, *Goblin Slayer*, *SAO*): the closer you stay to civilization, the safer and more pastoral the land; the farther you push into the dark woods, the wilder, richer, and deadlier it becomes.

### 3.1 Ring 1 — Outer Farmlands & Pastoral Belt (`500 m – 750 m` from Center)
- **Visuals**: Sunlit rolling hills, golden wheat swaying in the wind, irrigation ditches fed by Emerald River, stone-and-wood farmhouses, rotating wooden windmills, split-rail fences, grazing sheep & cows, dirt cart tracks leading to the 4 gates.
- **NPC Presence**: 20+ Farmer & Rancher NPCs work the fields from dawn (`06:00`) to dusk (`18:00`), hauling harvested sacks of grain and crates of vegetables via handcarts straight into the Village Mill and Market.
- **Threat Level — Very Low (Tier 0–1)**:
  - Mostly peaceful, except **crop-raiding pests**: Horned Rabbits, Crop Foxes, Field Slimes, and occasional stray Young Wild Boars sneaking in from the treeline.
  - **Dynamic Protection**: A 2-Knight mounted/foot patrol sweeps the farm road every 30 game minutes; Farmers run toward the nearest gate if a Dire Wolf or Red Player enters the fields.

### 3.2 Ring 2 — Frontier Forest, Riverlands & Foothills (`750 m – 1,100 m`)
- **Sub-Biomes**:
  1. **Boar Meadows (South)**: Tall grass, berry thickets, oak groves. Prime early hunting zone for Wild Boars and Giant Horned Rabbits.
  2. **Emerald River & Misty Lake (West)**: Crystal flowing river (`15–30 m` wide, swimmable with current/stamina drain), wooden fishing piers, reed beds, River Slimes, Dire Frogs, Freshwater Trout & Pike (fishable & sellable to Restaurant!).
  3. **Whispering Pine Woods (North/Northwest)**: Dense tall conifers, fallen logs, mushroom patches, roaming **Gray Wolf Packs (3–5 wolves)**, Forest Stags, Woodcutter logging camps.
  4. **Old Quarry & Foothill Ruins (East)**: Exposed granite cliffs, iron/copper surface veins, crumbling watchtower ruins occupied by **Goblin Scavengers** who ambush careless solo travelers and hoard stolen village tools.
- **Threat Level — Moderate (Tier 2–3)**: Solo unprepared players can easily die here if surrounded or caught bleeding without bandages.

### 3.3 Ring 3 — Deep Ancient Forest, Ravines & Hidden Wonders (`1,100 m – 1,750 m`)
- **Visuals**: Massive ancient trees (`30–50 m` tall) blocking much of the sunlight, thick ground mist, bioluminescent twilight fungi at night, moss-covered monoliths, steep ravines, eerie ambient soundscape (distant howls, creaking canopy, wind).
- **Threat Level — Extreme (Tier 4–5)**: Apex predators (**Shadow Panthers**, **Timber Bears**, **Alpha Dire Wolves**, **Hobgoblin Raiders**, **Forest Treants/Golems**). Nighttime here is lethal without torches, *Night Sight*, or a coordinated party.
- **High-Reward Rare Discoveries**:
  1. **Hidden Herbal Sanctuaries (Dynamic Spawning Micro-Biomes)**:
     - Secluded sunlit forest glades, waterfall alcoves, or hollow ancient tree roots hidden off the main trails.
     - Grow ultra-rare **Alchemy & Medicinal Herbs** (*Moonpetal Lily*, *Crimson Bloodroot*, *Silverleaf Sage*, *Amber Dew-Moss*) needed for high-tier coagulants, antidote elixirs, and energy tonics.
     - **Exploration Design**: Not shown on any mini-map! Players must actually explore, use **Herbalism / Tracking** skills, read terrain clues (fireflies, mossy water, bird calls), and remember landmarks (or draw/sell hand-marked maps to other players!).
  2. **Hidden Dungeons & Monster Lairs (Rare Organic Discoveries)**:
     - Concealed behind waterfalls, collapsed cliff crevices, overgrown vine-covered stone doorways, or deep cave sinks.
     - **v1 Launch Dungeons (3 Distinct Handcrafted + Dynamic-State Dungeons)**:

| Dungeon Name | Region & Concealment | Theme & Layout | Inhabitants & Boss | Economic & Strategic Value |
| :--- | :--- | :--- | :--- | :--- |
| **1. The Mossy Root-Catacomb** | NW Deep Ancient Forest (hidden under a colossal dead Ironwood tree's roots) | 2-level flooded stone ruin with collapsed pillars, narrow choke points, dark corridors requiring torches/lanterns | Cave Slimes, Skeleton Sentinels, Giant Tunnel Centipedes; **Boss: Root-Bound Guardian** | Ancient Silver Coins, rare *Glowcap* alchemy fungi, high-grade Bone/Chitin for Blacksmithing. |
| **2. The Goblin War-Warren** | SE Shattered Quarry (behind a camouflaged boulder fissure) | Interconnected mining tunnels, wooden walkways, trap wires, forged scrap barricades | Goblin Scouts, Slingers, Shamans, Hobgoblin Brutes; **Boss: War-Chief Krag** | Pure Iron & Silver Ore veins (major legal currency/metal source!), stolen trade goods, forged steel weapons. |
| **3. The Sunken Silver Vault** | NE High Wolf Ridge (ravine cave sealed by ancient weathered masonry) | Deep vertical cavern with subterranean stream, ancient forge chamber, dark ambush ledges | Alpha Cave Wolves, Stone Gargoyles, Shadow Stalkers; **Boss: The Ashen Knight (Undead Construct)** | **Raw Silver & Gold Ore** (directly mintable at Village Treasury!), rare ancient blade blueprints, Unique Meta Skill catalyst trigger. |

### 3.4 Dungeon Rules (True Open-World, Zero Magic Teleportation)
- **Non-Instanced & Physical**: Dungeons exist physically inside the world. Two rival parties can enter the same dungeon, cooperate, negotiate via **Request-to-Talk**, or betray each other in the dark (no village witnesses down there!).
- **No "Exit Dungeon" Button**: Whatever heavy ore, chests, or boss corpses you loot inside, you must **physically carry back out** through the Deep Forest to the Village Gates — creating legendary anime-style extraction tension!
- **Ecological Reset (Not Instant Respawn)**: Clearing a dungeon depletes its monsters for `12–48` in-game hours; new monsters slowly migrate back in from deeper sealed fissures, preventing brainless spawn-camping and protecting the RMT economy.

---

## 4. Time, Day/Night Cycle & Weather Simulation

- **Time Scale**: **1 In-Game Day = 2 Real Hours** (12 in-game days per real 24h day).
  - Dawn: `05:30–07:00` (20 real mins of warm golden light; farmers wake, bakers light ovens).
  - Day: `07:00–18:00` (~55 real mins; school open, market bustling, Knight training drills).
  - Dusk: `18:00–19:30` (~7.5 real mins; lanterns lit across village, kids return home, tavern fills up).
  - Night: `19:30–05:30` (~37.5 real mins; genuinely dark in the forest — lanterns/torches essential; nocturnal wolves & shadow beasts leave the Deep Forest and prowl closer to Ring 2).
- **Dynamic Weather Engine** (server-synced to all 100 players):
  - *Clear / Breezy*, *Overcast*, *Light Rain*, *Heavy Storm* (muffles footsteps for stealth, extinguishes unshielded campfires, slows muddy farm carts, makes cold/wet fatigue drain energy faster unless wearing a leather/wool cloak!), and *Morning Forest Mist* (reduces visibility to `~25 m` in Ring 2–3).

---

## 5. Visual Style & Audio Direction ("Realistic Anime-Fantasy")

- **Aesthetic Target**: Grounded physical realism in lighting, architecture, foliage, weather, and material shaders (PBR metal, wet stone, woven wool, brushed steel, skin subsurface scattering) paired with **expressive, well-proportioned anime-fantasy characters** — never blocky/low-poly, never plastic-cartoonish. Think *Sword Art Online: Alicization* / *Frieren* / *Mushoku Tensei* brought into a playable 3D desktop engine.
- **Camera & Immersion**:
  - Seamless toggle (`V`) between **360° Eye-Aligned Third-Person (TPP)** and **True First-Person (FPP)** with animated 3D arms/weapons.
  - **Clean Minimalist HUD**: No permanent cluttered keybind walls. Health/Stamina/Hunger appear as subtle diegetic gauges (or fade away out of combat); pressing `Tab` or opening your leather journal shows details.
- **Spatial 3D Audio**:
  - Village sounds change dynamically by district and hour: hammer clanging at the Blacksmith, sizzling stew & low chatter at the Restaurant, children's bell & laughter at the School, rhythmic wooden-sword clacks at the Knight Training Yard, wind and crickets outside the walls.
