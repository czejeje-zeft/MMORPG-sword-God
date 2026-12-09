# 03 — 3D Game Avatar System, 12 Base Characters & Customization

## 1. Modular 3D Humanoid Rig Hierarchy

Every playable character, NPC hero, and AI MMORPG adventurer uses a shared **articulated hierarchical `THREE.Group` rig**, enabling smooth procedural animations (idle breathing, walk/run cycle, sprint lean, jump, swim stroke, 3-hit sword slash combos, directional dodge roll, parry guard, and dual-wielding) AND instant hot-swapping of any outfit, hair, accessory, or weapon without reloading models!

```mermaid
flowchart TD
    Root["AvatarRoot (Position & Facing Yaw)"] --> Pelvis["Pelvis / Hips"]
    Pelvis --> Torso["Torso / Chest Armor Mesh"]
    Pelvis --> SkirtBelt["Belt, Waist Coat Tails & Scabbard"]
    Pelvis --> LeftLeg["Left Hip -> Thigh -> Shin/Boot"]
    Pelvis --> RightLeg["Right Hip -> Thigh -> Shin/Boot"]

    Torso --> CapeMount["Back Cape / Cloak / Artifact Aura"]
    Torso --> Head["Neck -> Head Mesh (Skin Tone)"]
    Head --> Eyes["Eyes & Visor/Expression Layer"]
    Head --> Hair["Hairstyle 3D Mesh (10 Styles)"]
    Head --> Headgear["Accessory (Hood, Circlet, Helm, Scarf)"]

    Torso --> LeftShoulder["Left Shoulder Pauldron -> UpperArm -> Forearm"]
    Torso --> RightShoulder["Right Shoulder Pauldron -> UpperArm -> Forearm"]
    LeftShoulder --> OffhandSlot["Offhand Socket (Shield / 2nd Sword / Dagger)"]
    RightShoulder --> MainhandSlot["Mainhand Socket (Equipped 3D Weapon)"]
```

---

## 2. 12 Playable Base Character Archetypes (Exceeds "At Least 10")

Players can select any of these **12 distinct base characters** right from Character Creation (and switch archetypes or customize any feature later!). All non-selected archetypes also appear in the open world as named **AI Adventurers** you can meet, inspect, or recruit to your party!

| # | Name & Title | Role / Class | Default Weapon | Signature Look & Outfit | Stat Focus |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Kuroha** — *Black Swordsman* | Solo Striker | **Elucidator** (1H Obsidian Sword) | Midnight trenchcoat, silver shoulder buckle, spiky black hair, dual-scabbard back strap | High ATK & AGI |
| **2** | **Ashelia** — *Lightning Flash* | Rapier Duelist | **Lambent Light** (Rapier) | White & crimson Knights tunic, capelet, long chestnut hair with side braids | Highest Crit & Attack Speed |
| **3** | **Kaelen** — *Crimson Bastion* | Shield Paladin | **Titan Broadsword + Aegis Shield** | Heavy steel chestplate, scarlet cloak, spiky auburn hair, towering kite shield | Highest DEF & Max HP |
| **4** | **Silvia** — *Emerald Wind* | Forest Scout | **Shadow Fang** (Curved Dagger) | Hooded emerald cloak, nimble leather jerkin, emerald eyes, agile ponytail | Highest Move Speed & Evasion |
| **5** | **Ryuji** — *Gale Katana* | Iaijutsu Samurai | **Karakurenai** (Katana) | Navy & crimson haori coat, hakama pants, topknot hair, waist sash | Burst Skill Crit & Bleed |
| **6** | **Lyra** — *Dawnbreaker* | Battle Cleric | **Dawnbreak Mace + Iron Kite** | Azure-gold battle robe, armored gauntlets, golden bob hair, glowing mace | Balanced DEF & Self-Heal Boost |
| **7** | **Vexen** — *Nightveil* | Twin Assassin | **Twin Viper Daggers** | Obsidian shroud & half-mask, dark slate hair, twin belt daggers | Backstab Crit & Stamina Regen |
| **8** | **Freya** — *Sky Valkyrie* | Spear Lancer | **Valkyrie Lance** | Silver-cobalt scale mail, winged silver circlet, flowing platinum hair | Long Reach & Armor Pierce |
| **9** | **Thorne** — *Iron Reaver* | Heavy Berserker | **Crimson Cleaver** (Greataxe) | Fur-lined dark iron armor, horned pauldrons, scarred face, messy mane | Massive Single-Hit Cleave |
| **10** | **Iris** — *Astral Weaver* | Crystal Spellblade | **Astral Crystal Blade** | Starlight indigo cape, gilded tunic, violet-blue twin-tails, floating focus | Max SP & Fast Cooldowns |
| **11** | **Aegis** — *Golden Commander* | Holy Vanguard | **Radiant Edge + Gold Shield** | White-gold sovereign plate, royal crimson cape, noble swept hair | All-Rounder Leader Aura |
| **12** | **Sora** — *Horizon Wanderer* | Sky Ranger | **Annealed Blade** | Azure adventurer vest, woven travel scarf, windswept chestnut hair | Bonus XP & Drop Luck |

---

## 3. Deep Avatar Customization Matrix (Thousands of Combinations)

From ANY of the 12 base characters above, players can fully customize their appearance in the **Avatar Studio** (both at Character Creation and inside the **Player House Wardrobe Mirror**):

1. **Body Build (4 Presets)**:
   - *Slim / Nimble* (`scaleXZ: 0.90, height: 0.98`)
   - *Balanced Hero* (`scaleXZ: 1.00, height: 1.00`)
   - *Petite / Swift* (`scaleXZ: 0.85, height: 0.90`)
   - *Broad Vanguard* (`scaleXZ: 1.18, height: 1.08`)
2. **Hairstyles (10 Distinct 3D Hair Meshes)**:
   - `Spiky Hero`, `Long Flowing`, `Side-Braid Princess`, `High Ponytail`, `Sleek Bob`, `Ronin Topknot`, `Messy Rogue`, `Twin-Tails`, `Noble Swept`, `Wild Mane`
3. **Face, Skin & Eye Palette**:
   - **6 Skin Tones** (Porcelain, Warm Ivory, Olive Tan, Bronze, Deep Amber, Moonlit Pale)
   - **4 Eye Expressions** (Determined Hero, Sharp Duelist, Gentle Alchemist, Calm Stoic) + custom Iris Color picker
   - **12 Hair Color Presets + Full Custom Color Picker**
4. **Armor / Outfit Sets (8 Modular 3D Styles with Distinct Silhouettes)**:
   - `Trenchcoat Swordsman` (Long flared coat tails + chest strap)
   - `Knights of Dawn` (Regal surcoat + front tabard + plated chest)
   - `Heavy Sovereign Plate` (Layered steel cuirass + heavy faulds + pauldrons)
   - `Forest Ranger Tunic` (Asymmetric leather bandolier + belt satchel)
   - `Eastern Ronin Haori` (Wide-sleeve collar + waist sash + hakama coat tails)
   - `Shadow Assassin Shroud` (Fitted armor + forearm blades + high cowl collar)
   - `Valkyrie Scale Mail` (Segmented armored chest + winged hip plates)
   - `Astral Scholar Coat` (Rune-trimmed tunic + arcane sash + flowing coattails)
5. **Color Dye System (3 Independent Channels)**:
   - **Primary Color** (Main coat / chestplate)
   - **Secondary Color** (Sleeves / trousers / undersuit)
   - **Accent / Trim Color** (Pauldrons / belt / glowing trim)
6. **Headgear & Back Accessories**:
   - *Headgear*: `None`, `Ranger Hood` (open-front, tucks long hair cleanly), `Winged Circlet`, `Half-Mask`, `Knight Visor`, `Adventurer Bandana`
   - *Back*: `None`, `Flowing Cape`, `Traveler Scarf`, `Dual Scabbards`, `Crystal Wings`

> **Persistence**: The entire avatar blueprint serializes to a compact `< 400 byte` JSON config (`AvatarConfig`), saved in `localStorage` and broadcast over WebSocket to sync exact custom looks across players!

---

## 4. Living AI MMORPG Players, Town NPCs & Party "Switch!" System

To ensure the open world genuinely feels like an active MMORPG even when playing solo:
- **14 Roaming AI Adventurers** occupy the world simultaneously (representing the non-chosen base archetypes + randomized customized adventurers with realistic MMO player tags like `[Lv.5] Kuroha`, `[Lv.7] Ashelia`, `[Lv.10] Kaelen_Alt`), joined by **4 Dedicated Town Service NPCs** (*Guild Commander*, *Blacksmith Lisbeth*, *Merchant Agil*, and *Scout Argo*).
- **AI Adventurer Behaviors**:
  - Walk town cobblestones, browse near the Blacksmith & Fountain, patrol roads, and chat dynamically.
  - **Party Recruitment**: Open `Menu -> AI Party Allies` to recruit up to **2 AI Companions** who follow you across the world and actively fight alongside you!
  - **SAO "Switch!" Mechanic (`[3]` Overdrive & Switch!)**: Grants you `+40% ATK` / `+25% Move Speed` while your party companion leaps forward, executes a stun-strike, and boosts your next Sword Skill damage by **+35%**!
