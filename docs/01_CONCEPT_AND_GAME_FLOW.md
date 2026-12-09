# 01 — Concept & Complete Game Flow

## 1. Vision & SAO-Inspired Pillars

**Sword God Online: Chronicles of Aethelgard** captures the magic, atmosphere, and tactical sword-action thrill of *Sword Art Online*'s Aincrad Floor 1 while running smoothly at 60 FPS directly in a 3D WebGL viewport.

### Core Design Pillars
1. **Immediate Action-MMORPG Immersion**:
   - Real-time 3D third-person sword combat—no sluggish tab-target auto-attack waiting. Light combos, **Sword Skills** with glowing cyan/crimson trails, directional **Dodge Rolls**, and timed **Parry / Guard** counters.
   - **SAO Combat Signatures**:
     - **HP Color State Shifts**: Emerald (>50% HP) → Amber (20–50% HP) → Crimson (<20% HP) with urgent heartbeat pulse.
     - **Polygon Shatter Death VFX**: Defeated monsters (and defeated players before respawn) burst into glowing geometric shards.
     - **Switch! Party Mechanic**: Command an AI Party Companion to intercept aggro and execute a synchronized combo strike with bonus damage.
     - **Last Attack Bonus**: Landing the final blow on Mini-Bosses and the Floor Boss guarantees bonus rare/legendary loot.
     - **Safe Zone Barrier**: Inside *Sword Haven* town walls, combat damage is nullified and HP/Stamina rapidly regenerate (indicated by subtle holographic barrier boundary).
2. **Living Open World**:
   - Seamless exploration across Town, Forest, River, Crystal Lake, Highlands, and Boss Citadel without loading screens.
   - **Enterable 3D Houses**: Step inside the Player Home, Guild Tavern, and Open Blacksmith Pavilion.
   - **AI Adventurers**: The world is populated by other Adventurer avatars walking roads, fighting boars/wolves, resting near the Crystal Fountain, and speaking in dynamic MMORPG proximity chat—making it feel like a living server even in offline solo play (with real-time WebSocket multiplayer available as well).
3. **Deep Expression & Loot Chase**:
   - **12 Distinct Base Character Archetypes** (surpassing the 10-character goal) combined with **modular outfit, hair, color, accessory, and weapon customization** yielding thousands of distinct looks.
   - **24 Monster Species** (surpassing the 20-monster goal) with specific biome habitats and targeted **Weapon + Artifact** drops.
4. **Silky Smooth Performance First**:
   - Instanced geometry, spatial partitioning, pooled VFX, and adaptive quality tiers ensure smooth play across laptops and desktops.

---

## 2. End-to-End Game Flow Flowchart

```mermaid
flowchart TD
    Boot["Launch Game Engine and Load Assets"] --> Title["Title Screen: Live 3D Town Camera"]
    Title -->|New Game| CharStudio["Character Creation and Avatar Studio"]
    Title -->|Continue Save| LoadSave["Load LocalStorage Character and World"]
    Title -->|Join MP Server| ConnectWS["Connect WebSocket Sync or Fallback Solo"]

    CharStudio --> PickBase["Choose from 12 Base Character Presets"]
    PickBase --> Customize["Customize Body, Hair, Outfit, Dyes, Weapon"]
    Customize --> LinkStart["Link Start Warp Dive Transition"]
    LoadSave --> WorldSpawn["Spawn in Town of Beginnings or Player House"]
    ConnectWS --> WorldSpawn
    LinkStart --> WorldSpawn

    WorldSpawn --> TownLoop["Safe Zone: Town of Beginnings"]
    TownLoop --> Quests["Guild Tavern: Accept Floor Quests and Bounties"]
    TownLoop --> Forge["Blacksmith: Upgrade Weapons +1 to +10"]
    TownLoop --> PlayerHome["Enterable Player House: Rest, Chest, Wardrobe Mirror"]
    TownLoop --> PartyMgmt["Recruit AI Party Ally for Switch Combos"]

    TownLoop --> Explore["Explore Open World: Forest, River, Lake, Highlands"]
    Explore --> Gather["Discover Landmarks, Waystones, and World Chests"]
    Explore --> Combat["Engage 24 Monster Species"]

    Combat --> CombatFlow["Light Combo, Sword Skills, Dodge, Timed Parry, Switch"]
    CombatFlow -->|Player HP = 0 and Phoenix Tear Equipped| AutoRevive["Phoenix Tear Artifact Auto-Revive 40% HP"]
    AutoRevive --> CombatFlow
    CombatFlow -->|Player HP = 0| Respawn["Polygon Shatter -> Respawn at Monument of Life"]
    Respawn --> TownLoop

    CombatFlow -->|Monster HP = 0| Shatter["Monster Shatters -> Spawn 3D Loot Drops"]
    Shatter --> Collect["Pickup Col, Materials, Weapons, and Artifacts"]
    Collect --> ProgressCheck{"Ready for Floor Boss Lv 14+?"}
    ProgressCheck -->|Keep Grinding| Explore
    ProgressCheck -->|Enter Grand Citadel| BossFight["Floor 1 Boss: Illfang the Kobold Lord"]

    BossFight -->|Defeated| FloorClear["Floor 1 Cleared Banner + Last Attack Legendary Drop"]
    FloorClear --> Endless["Unlock Freeplay NG+ Scaling and Dual Blades Mastery"]
    Endless --> Explore
```

---

## 3. Player Combat & Core Loop Sequence

```mermaid
flowchart LR
    Idle["Explore / Move (WASD + Space Jump)"] --> LockOn["Lock-On Target (Tab/Q) or Free Aim"]
    LockOn --> Attack["LMB: 3-Hit Light Combo (Builds SP)"]
    LockOn --> Skill["Keys 1-4: Sword Skills (Glow Trail + High DMG)"]
    LockOn --> Defense["RMB: Guard / Timed Parry (Stuns Enemy)"]
    LockOn --> Evade["Shift: Dodge Roll (Invulnerability Frames)"]
    LockOn --> PartySwitch["Key E/R: Party Switch! Taunt + Combo Burst"]

    Attack --> HitCheck{"Hit Connected?"}
    Skill --> HitCheck
    HitCheck -->|Yes| DamageCalc["Compute ATK, Element, Crit, Artifact Modifiers"]
    DamageCalc --> Feedback["Floating DMG Number, Hit Flash, Slash VFX, Audio"]
    Feedback --> EnemyState{"Enemy HP <= 0?"}
    EnemyState -->|No| Telegraph["Enemy Telegraphs Attack (Red Floor/Glow)"]
    Telegraph --> Defense
    Telegraph --> Evade
    EnemyState -->|Yes| DropLoot["XP + Col + 3D Weapon/Artifact/Material Drop"]
```

---

## 4. Controls & Ergonomics Matrix

Designed for immediate familiarity (standard PC MMORPG / action-RPG bindings) with full UI button equivalents so nothing is hidden behind obscure keys:

| Action | Key / Mouse Input | Notes |
| :--- | :--- | :--- |
| Move | `W`, `A`, `S`, `D` / Arrow Keys | Camera-relative directional movement |
| Sprint / Dodge Roll | `Shift` (Tap = Dodge Roll, Hold = Sprint) | Dodge consumes Stamina & grants 0.35s i-frames |
| Jump / Swim Up | `Space` | Works on terrain, bridges, roofs, & water |
| Camera Orbit | Mouse Move (Action Lock `V`) OR `RMB`-Drag | Supports both Pointer-Lock & cursor-free drag |
| Light Attack (3-Hit Combo) | `Left Click` or `J` | Generates Sword Skill Energy (`SP`) |
| Guard / Timed Parry | `Right Click` (Hold) or `K` | Blocking within 0.25s of impact triggers **PARRY!** |
| Sword Skills 1–4 | `1`, `2`, `3`, `4` | Weapon-type specific skills + glowing trails |
| Party Switch! Attack | `R` | Commands AI ally to rush in & draw aggro |
| Lock-On / Cycle Target | `Tab` or `Q` | Places rotating SAO target reticle on nearest mob |
| Interact / Pickup / Enter Door | `F` | Talk to NPCs, pick up loot, enter houses, activate Waystones |
| Quick Potion / Teleport Crystal | `5` (HP Potion), `6` (Teleport Crystal) | Instant recovery or warp to Town Fountain |
| Radial SAO Menu / Panels | `M` (World Map), `I` (Inventory), `C` (Avatar/Gear), `L` (Quests), `Esc` (System) | Opens sleek translucent SAO-style panels |

---

## 5. HUD & UI Layout Design (SAO Aesthetic, High Clarity)

Instead of cluttered opaque boxes, the UI follows a crisp, translucent **NerveGear Slate & Luminous Cyan/Emerald** visual language:
1. **Top-Left Player Unit Frame**:
   - Character Portrait Badge + Name + Level + Class Archetype.
   - Segmented **HP Bar** (shifts Emerald → Amber → Crimson smoothly).
   - **SP Bar** (Cyan Sword Skill energy) + **Stamina Bar** (Gold/Amber).
   - **Equipped Artifacts Micro-Icons** (up to 2 active glowing badges).
   - **Party Companion Mini-Bar** directly below (shows ally HP & `Switch! [R]` readiness).
2. **Top-Center Dynamic Target / Boss Bar + Compass**:
   - Appears smoothly when targeting or engaging a mob (Name, Level, Tier badge, HP bar, Debuffs).
   - Boss battles expand into an iconic **3-Layer Multi-Bar Display** (Green → Yellow → Red bars with `x3` counter!).
   - Subtle Day/Night Clock & Biome Name indicator (`Safe Zone: Sword Haven` vs `Danger Zone: Whispering Forest`).
3. **Top-Right Minimap**:
   - Circular rotating radar showing terrain contours, river/lake silhouette, roads, player arrow, party dot, nearby mobs (color-coded by level), loot beams, and quest markers.
4. **Bottom-Center Action Skill Bar**:
   - 4 Sword Skill slots (`1–4`) with visual radial cooldown sweeps, `Switch [R]`, `Potion [5]`, `TP Crystal [6]`.
5. **Bottom-Left Chat & Event Feed**:
   - Compact translucent log showing loot pickups, level ups, quest updates, and lively AI Adventurer / Multiplayer messages (with quick chat input `[Enter]`).
6. **Context Interaction Prompt**:
   - Clean floating prompt near center-bottom (`[F] Enter Player House`, `[F] Talk to Lisbeth (Blacksmith)`, `[F] Pick Up: Dark Repulser (Rare)`).
