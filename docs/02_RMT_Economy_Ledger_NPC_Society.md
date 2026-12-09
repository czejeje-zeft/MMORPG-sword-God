# Sword God Online (v2) — Master Bible, Volume 2
## RMT-Ready Macroeconomic Architecture, Double-Entry Ledger & 156-NPC Living Society

> **Scope of Volume 2**: Because this game is designed to support **Real Money Trading (RMT)** in future versions, the economy cannot behave like a toy MMO where NPCs print infinite gold out of thin air. From **Version 1**, every single coin, loaf of bread, steel sword, and monster carcass follows **real-world economic physics**: strict conservation of mass and currency, double-entry accounting, real production chains, finite NPC wallets, biological/durability sinks, and zero exploitable faucets.

---

## 1. Foundational Law of an RMT-Ready Economy

In ordinary MMOs, killing 1,000 slimes spawns 1,000 magic gold coins out of nowhere → runaway hyperinflation → currency becomes worthless → RMT collapses into bot-farming ruin.

In **Sword God Online (v2)**, we obey **Five Iron Economic Laws** from Day 1:

1. **Zero Magic Money Faucets**: Monsters **NEVER** drop minted currency (except rare ancient coins inside finite Dungeon vaults or coins previously looted by Goblins from actual travelers!). Monsters drop **physical biological resources** (meat carcasses, pelts, bones, tusks, glands, mana-stones).
2. **Double-Entry Immutable Ledger**: Every copper coin in existence has a cryptographic/database trail in PostgreSQL (`economy_ledger`). You cannot add `+100 Copper` to Player A without simultaneously subtracting `-100 Copper` from Account B (a Merchant's wallet, the Village Treasury, or a verified Minting event). Total sum of all transfers at every millisecond equals **0** (except audited physical ore minting).
3. **Finite Physical NPC Wallets & Inventories**: The Butcher cannot buy 500 Wild Boars if he only has `40 Silver` in his cashbox and `8` meat hooks in his cold cellar. He must first sell cuts of meat to the Restaurant and Market stalls to refill his coin purse!
4. **Conservation of Matter (Zero Infinite Vendor Stock)**: The Blacksmith cannot sell an Iron Longsword unless real Iron Ore was mined, smelted into ingots with charcoal, and forged on the anvil. Every sword has a unique `item_instance_uuid` and records **who forged it, from what materials, and its exact durability**.
5. **Hard Permadeath & Decay Sinks**: Gear breaks over time, food & monster corpses rot if unsold, people must eat/drink/pay rent/pay tuition/pay taxes every day, and when a player dies in the deep wilderness without anyone retrieving their body, their items permanently decay back into nature — keeping long-term currency and item values strong and scarcity real.

---

## 2. Monetary System, Minting & Macroeconomic Flow

### 2.1 Currency Standard (Physical & Banked)
- **Copper Coin (`1 C`)**: Everyday coin — bread (`2–4 C`), mug of ale (`3 C`), simple stew (`8–15 C`), Knight daily training fee (`10 C`).
- **Silver Coin (`1 S = 100 C`)**: Skilled trade coin — Motel room (`1–2 S / day`), butchered Wild Boar carcass (`60–140 C`), leather tunic (`2–5 S`), iron sword (`8–18 S`).
- **Gold Coin (`1 G = 100 S = 10,000 C`)**: High-value reserve coin — masterwork steel/monster-fang blade (`2–8 G`), dungeon expedition funding, Red Player bounties, future RMT trade unit.
- **Physical Weight Rule**: Coins carried in your pouch have slight weight (`100 coins ≈ 0.5 kg`) and **drop 100% on death** (or can be pickpocketed!). Players can store excess savings in the **Village Treasury Vault** (charged a small `1%` weekly custody fee) — however, **upon True Permadeath, the dead character's vault claim is legally forfeit to the Village Treasury** (justifying why Village Government never goes bankrupt and ensuring true permadeath stakes!).

### 2.2 The Only Legitimate Money Creation (Physical Ore Minting)
How does new currency enter the economy as the player base grows?
- **Only through Real Metal Extraction**: Miners (NPCs + Players) excavate raw **Copper, Silver, and Gold Ore** from the Quarry, Foothills, and Deep Dungeons (*Goblin War-Warren*, *Sunken Silver Vault*).
- Ore is sold to the **Village Chief's Mint**, smelted into pure bullion, stamped with the Village Seal into minted Coins, and credited to the **Village Treasury Reserve** (`MINT_EVENT` logged permanently in the audit ledger).
- The Minting Rate is dynamically throttled by the **Village Chief's Economic Governor** based on active population and price index (CPI): if prices rise too fast (inflation), the Chief raises vault storage rates & pauses minting; if silver gets too scarce (deflation), the Chief increases ore buyback prices to incentivize dungeon mining expeditions!

### 2.3 Macro Faucets vs. Sinks Balance Sheet

```mermaid
flowchart LR
    subgraph FAUCETS ["Controlled Real Value Creation"]
        ORE["Mined Copper/Silver/Gold Ore -> Village Mint"]
        BIO["Crops, Livestock, Timber, Herbs, Fish"]
        MOB["Wilderness & Dungeon Monster Corpses / Rare Cores"]
    end

    subgraph CIRCULATION ["Player & 156-NPC Circulation"]
        TR["Village Treasury (Taxes, Vault Fees, Permadeath Forfeits)"]
        NPC["NPC Artisans, Merchants, Restaurant, Motel, School"]
        PL["100 Real Players (Hunting, Crafting, Trading, Bounties)"]
    end

    subgraph SINKS ["Natural Real-World Sinks (Anti-Inflation)"]
        EAT["Daily Food, Water & Energy Consumption"]
        DECAY["Corpse & Food Spoilage Timers"]
        WEAR["Weapon/Armor Durability Wear & Repair Consumption"]
        FEES["Motel Rent, Academy Tuition, Knight Training Fees, Taxes"]
        DEATH["Permadeath Unrecovered Loot Decay & Vault Forfeit"]
    end

    ORE --> TR
    TR -->|"Knight Wages, Public Works, Red Player Bounties"| NPC
    TR -->|"Red Player Bounties & Ore Buyback"| PL
    BIO --> NPC
    MOB --> PL
    PL <-->|"Corpses, Gear, Food, Services"| NPC
    PL <-->|"Direct Trade & Future RMT Escrow"| PL
    NPC -->|"Taxes"| TR
    PL -->|"Rent, Tuition, Taxes"| TR
    PL --> EAT
    PL --> WEAR
    PL --> FEES
    PL --> DEATH
    NPC --> EAT
    NPC --> DECAY
```

---

## 3. Dynamic Pricing, Quality & Spoilage Mathematics

Every NPC merchant and craftsman computes live buy/sell prices deterministically every economic tick (`1–2 Hz`) without any random cheating.

### 3.1 Dynamic Supply & Demand Pricing Formula
For any item $i$ at vendor $v$ with target stock $S_{\text{target}}$, current physical stock $S_{\text{cur}}$, and base intrinsic cost $P_{\text{base}}$:

$$P_{\text{sell}}(i, v) = P_{\text{base}}(i) \cdot \operatorname{clamp}\!\left(\left(\frac{S_{\text{target}} + 1}{S_{\text{cur}} + 1}\right)^{\alpha},\ 0.55,\ 2.40\right) \cdot M_{\text{quality}} \cdot (1 + \tau_{\text{tax}})$$

- $\alpha \in [0.35, 0.65]$ controls price elasticity (staple food like bread is tightly regulated around `0.40`; luxury monster fangs/rare herbs fluctuate strongly around `0.65`).
- $M_{\text{quality}} \in [0.60, 1.80]$ reflects craftsmanship or **Butchery freshness/grade** (a clean kill + high *Butchery* skill yields `Grade A` prime meat worth `1.5×`; a mangled, half-rotted boar carcass pays `0.6×`).
- $\tau_{\text{tax}}$ is the Village Chief's live sales tax (`3%–8%`, automatically routed to the Village Treasury).
- **Vendor Buyback Spread**: Merchants offer $P_{\text{buy}} = 0.72 \cdot P_{\text{sell}}$ (improved up to `0.85` with high *Bartering* skill or *Silver Tongue* trait), **capped strictly by the merchant's available cash on hand**.

### 3.2 Physical Spoilage & Freshness Decay
Perishables carry a `freshness` score (`100% → 0%`) that ticks down in real time:
- **Raw Unskinned Monster Corpse**: Spoils in `2.5` in-game hours (`~25` real mins) in warm weather — forcing hunters to either field-dress it immediately or sprint back to the Village Butcher!
- **Fresh Butchered Cuts / Raw Fish**: Spoils in `8` in-game hours (`~80` real mins); extended `4×` if stored in the Butcher's ice-cellar or smoked/salted into **Jerky / Smoked Boar** (which lasts `7` in-game days — ideal for long Deep Forest dungeon expeditions!).
- **Cooked Restaurant Meals**: Best eaten fresh within `2` in-game hours for maximum **Energy & Stamina Buff**.

---

## 4. The Complete 156-NPC Living Village Society

NPCs are **real simulated residents**, not cardboard cutouts standing at a counter 24/7. Every NPC has:
- Full Name, Age, Gender, **Family Household ID** (Spouse, Children, Parents/Elders), Home Address (`House #01–#48`), Profession, Personal Wallet (`Copper/Silver`), Personal Hunger/Sleep meters, Inventory, and Knowledge/Memory log (including crimes witnessed!).

### 4.1 Complete Census of *Desa Pemula* (`156 NPCs` across `48 Households`)

| Sector | Role | Count | Real World Responsibilities |
| :--- | :--- | :---: | :--- |
| **Village Government & Mint** | Village Chief (*Kepala Desa*) | 1 | Sets village tax (`3–8%`), approves Red Player bounties, oversees Treasury & Mint, presides over public court. |
| | Treasury Clerk & Mint Master | 2 | Runs the Minting Press, maintains Vault Ledger, collects daily stall/motel taxes. |
| | Town Crier & Messengers | 2 | Walks plaza announcing live food shortages, bounties, and market notices. |
| **Knight Order & Training Center** | Knight Captain | 1 | Commands all patrols, dispatches Red Player strike squads, teaches Advanced Sword Mastery seminars. |
| | Drill Instructors (Training Center) | 3 | Run daily `07:00`, `13:00`, `17:00` training drills for NPC squires and paying players; referee 1v1 wooden-weapon spars. |
| | Gate Guards & Patrol Knights | 16 | 4 rotating shifts guarding North/South/East/West gates, patrolling Market, Restaurant, Farm perimeter, and hunting Red Players. |
| | Knight Squires (Trainees, ages 16–19) | 6 | Train daily at the Dojo, run supply errands, graduate into patrol backups during Red Player alerts. |
| **Village School & Academy** | Headmaster & Academy Scholars | 4 | Teach children `08:00–14:00`; run paid afternoon seminars for players (Monster Anatomy, Botany, Appraisal, Trade Law, Cartography). |
| | **Village Children (Ages 6–14)** | **22** | Belong to real Farmer/Artisan/Merchant families! Walk to School at `07:45`, study in classrooms, play tag in the courtyard at recess, walk home at `14:00`, help parents with light chores, eat dinner with family, sleep at `20:30`. **Never harmable without instant maximum Red Player notoriety & full Knight mobilization!** |
| **Primary Food & Material Producers** | Crop & Herb Farmers | 14 | Plant, water, and harvest Wheat, Carrots, Potatoes, Cabbages, Apples, and Kitchen Herbs in Ring 1 Outer Farmlands. |
| | Livestock Ranchers & Shepherds | 6 | Tend Cows (milk/beef), Sheep (wool), Chickens (eggs/poultry); herd flocks back into barns before dusk. |
| | Village Woodcutters & Charcoal Burners | 5 | Fell pine/oak on Ring 2 edge; supply firewood to Bakery, Restaurant, Homes, and charcoal to Blacksmith. |
| | Village Quarry Miners | 5 | Mine surface stone, clay, copper, and iron ore from East Foothills; haul ore carts to Blacksmith & Mint. |
| | Village Hunters & Fishermen | 6 | Hunt Ring 1–2 rabbits/stags and fish Emerald River so the village doesn't starve even on quiet player days (but cannot enter Deep Forest/Dungeons — players own the high-tier economy!). |
| **Artisans & Processors** | Master & Apprentice Butchers | 4 | Buy fresh monster corpses from players & livestock from ranchers; break them down into meat cuts, tallow, sinew, and bones. |
| | Millers & Bakers | 4 | Grind farmer wheat at the Windmill into flour; bake daily bread, pies, and travel rations. |
| | Blacksmiths & Smelters | 5 | Smelt ore into ingots; forge weapons, armor, tools, horseshoes, and repair damaged player gear. |
| | Tanners, Leatherworkers & Tailors | 5 | Cure monster pelts & sheep wool into cloaks, travel boots, backpacks, pouches, and layered outfits. |
| | Alchemists & Clinic Healers | 4 | Process wild/rare herbs and monster glands into wound salves, coagulant bandages, antidotes, and stamina tonics; treat wounded players/NPCs at the Clinic. |
| | Carpenters, Coopers & Fletchers | 3 | Craft arrows, wooden training weapons, bows, repair village gates, carts, and motel furniture. |
| **Commerce & Hospitality** | Grand Market Stall Vendors | 14 | Rent market stalls, purchase finished goods from artisans/farmers at wholesale, sell retail to citizens & players. |
| | Restaurant Head Chef, Cooks & Waitstaff | 6 | Buy fresh meat/veg/bread every morning; cook real pots of stew, roasted boar, tea, and ale; serve seated players & NPC families. |
| | Motel Innkeeper & Housekeepers | 4 | Manage the 40 physical room leases, hold room keys, enforce rent expiry/evictions, clean rooms. |
| | Cart Porters & Warehouse Hands | 4 | Physically haul crates and sacks between Farms, Butcher, Mill, Market, and Restaurant (players can literally see goods moving through town!). |
| **Elders & Homemakers** | Family Homemakers & Village Elders | 10 | Cook family meals at home, shop daily at the Market (creating real NPC consumer demand!), tend home gardens, gossip on benches, and serve as **eyewitnesses** across residential streets. |
| **TOTAL LIVING RESIDENTS** | **48 Real Households** | **156** | **100% server-simulated at `< 1 ms` CPU per economic tick in Go.** |

### 4.2 Sample 24-Hour Daily Schedules (Game Clock)

| Game Time | Farmer Family (Parent + Child) | Butcher | Restaurant Chef | Knight Patrol |
| :--- | :--- | :--- | :--- | :--- |
| `05:30` | Wake, eat home bread & eggs | Wake, clean hooks & sharpen cleavers | Light hearth fire, inspect pantry stock | Shift A relieves Night Shift at Gates |
| `06:30` | Parent walks to Outer Wheat Field | Opens Abattoir; buys morning livestock/hunter kills | Walks to Butcher, Baker & Market to buy fresh ingredients | Morning formation & roll call at Garrison |
| `07:45` | Child walks with friends to Village School | Processing carcasses; hanging smoked jerky | Simmering morning soup & roasting meat | Drill Instructors start Training Center session |
| `12:00` | Parent eats field lunch; Child plays in Schoolyard | Lunch break (apprentice watches counter) | Peak Lunch Rush (NPCs + Players eating for Energy!) | Midday Market & Farm Road patrol sweep |
| `14:00` | Child finishes School, walks home or helps gather eggs | Peak afternoon trade (Players returning from Forest with corpses!) | Prepping evening menu based on afternoon Butcher deliveries | Afternoon Knight sparring & Gate inspection |
| `17:30` | Parent hauls grain cart to Mill & sells to Miller | Closes fresh counter, moves surplus to ice cellar | Peak Dinner Rush + Tavern evening drinks & live socializing | Dusk lantern lighting; closing half-gates |
| `20:30` | Family eats dinner together; Child goes to bed | Eats dinner at Restaurant or home, counts silver ledger | Late-night tavern shift (reduced menu; guards nearby) | Night Watch takes Gate Towers & Street Lantern Patrol |
| `22:30` | Household sleeps (`0` street presence; doors locked) | Sleeps at home | Closes Kitchen (`23:30`), cleans up, sleeps (`00:00`) | Active night watch against Red Players & nocturnal beasts |

---

## 5. Production Chains & Real Crafting Loops

Every item in the game traces back to raw nature — nothing is conjured from thin air:

| Final Product | Raw Inputs (Nature / Monster) | Intermediate Processing | Producer | Real Gameplay Utility |
| :--- | :--- | :--- | :--- | :--- |
| **Hearty Boar Stew** | Wild Boar Corpse + Carrots + Clean Water + Firewood | Butcher cuts Boar Meat; Farmer grows Carrots | Restaurant Chef | Restores `+65 Hunger`, `+45 Energy`, `+15% Stamina Regen` for `30` real mins. |
| **Smoked Wolf Jerky** | Wolf/Boar Meat + Salt/Spices + Oak Smoke | Butcher smokes cuts (`4` game hrs) | Butcher / Player Cook | Lightweight expedition ration; lasts `7` in-game days without rotting. |
| **Wound Coagulant Salve** | *Crimson Bloodroot* (Deep Forest) + Boar Fat + Clean Cloth | Alchemist extracts paste | Alchemist | Stops severe bleeding in `3 sec` (literally saves you from permadeath!). |
| **Reinforced Wolf-Hide Cloak** | `3×` Intact Gray Wolf Pelts + Wool Lining + Sinew Thread | Tanner cures hides; Tailor stitches | Tanner + Tailor | Cuts cold/rain energy drain by `60%` + light slash protection + distinct visual look. |
| **Tempered Iron Longsword** | `4×` Iron Ore + `3×` Charcoal + Oak Grip + Leather Wrap | Smelter makes `2×` Iron Ingots; Blacksmith forges | Blacksmith | High durability & clean parry balance; visible maker's mark. |
| **Silver-Edged Fang Blade** | `2×` Steel Ingots + `2×` Alpha Wolf Fangs + `1×` Silver Ingot | Dungeon ore + Boss harvest | Master Blacksmith | High-tier RMT-worthy weapon; excels against armored & dungeon monsters. |

---

## 6. Anti-Exploit & Future RMT Readiness Blueprint (Built Into Version 1)

To ensure that when you later enable **Official Real Money Trading (RMT)** (e.g., player-to-player marketplace for Gold/Rare Gear/Estate Deeds with a transparent platform escrow fee), the economy is **rock-solid, legal-audit ready, and exploit-proof**, Version 1 enforces:

1. **Unique Item Serialization (`UUIDv7`)**: Every individual weapon, armor piece, rare herb, and stack transaction has an immutable lineage record (`created_by`, `source_event`, `trade_history`). If a bug ever caused a duplication attempt, the ACID database constraint rejects it immediately and flags an alert.
2. **Zero Admin-Spawn Pollution**: Production server binaries disable cheat/spawn commands by default; any emergency GM intervention writes to a publicly auditable anomaly table.
3. **Natural Anti-Bot Friction**:
   - **Permadeath + Dynamic Wilderness Packs + Red Players**: Automated macro-farming bots get killed by flanking wolves, dungeon ambushes, or opportunistic players and lose **100% of their gear and character** permanently!
   - **Physical Weight & Carrying Limits**: You cannot infinitely vacuum 10,000 items; you must haul carcasses/ore back physically to the village gates.
   - **Dynamic Market Saturation**: Even if someone tries to farm one easy mob nonstop, the Butcher's meat price drops to `0.55×` and his coin purse empties — killing bot profitability automatically.
4. **Clean Separation for Future Official RMT Layer**:
   - **Version 1–2**: Pure 100% in-game Copper/Silver/Gold economy running on the immutable PostgreSQL Double-Entry Ledger.
   - **Future RMT Release**: Connects an external **Escrow Trade Exchange** directly to the verified PostgreSQL Ledger (with KYC/payment gateway compliance, anti-chargeback hold windows, and `3–5%` official marketplace fee) — zero rewriting of the core game economy required because the accounting foundations are already bank-grade!
