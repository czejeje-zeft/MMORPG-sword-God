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
    Explore --> Gather["Discover 8 World Chests, Waystones, and Break 3 Floor Seals"]
    Explore --> Combat["Engage 24 Monster Species"]

    Combat --> CombatFlow["Light Combo, Skills Q/E/R/1/2/3, Ult X, Parry, Switch"]
    CombatFlow -->|Player HP = 0 and Phoenix Tear Equipped| AutoRevive["Phoenix Tear Artifact Auto-Revive 45% HP"]
    AutoRevive --> CombatFlow
    CombatFlow -->|Player HP = 0| Respawn["Polygon Shatter -> Respawn at Monument of Life"]
    Respawn --> TownLoop

    CombatFlow -->|Monster HP = 0| Shatter["Monster Shatters -> Spawn 3D Loot Drops"]
    Shatter --> Collect["Pickup Col, Materials, Weapons, Artifacts + Seal Progress"]
    Collect --> ProgressCheck{"3 Floor Seals Broken & Ready?"}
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
    Idle["Explore / Move (WASD + Space Jump · TPP/FPP)"] --> LockOn["Lock-On Target (Tab/T) or Eye Aim"]
    LockOn --> Attack["LMB/J: 3-Hit Light Combo (Builds SP & Soul)"]
    LockOn --> Skill["Q/E/R/1/2/3: 6 Sword Skills · X/4: Ultimate Burst"]
    LockOn --> Defense["RMB/K: Guard / Timed Parry (Stuns Enemy)"]
    LockOn --> Evade["Shift: Dodge Roll (Invulnerability Frames)"]
    LockOn --> PartySwitch["Skill 3: Crimson Overdrive + Party Switch!"]

    Attack --> HitCheck{"Hit Connected?"}
    Skill --> HitCheck
    HitCheck -->|Yes| DamageCalc["Compute ATK, Crit, Stagger, Artifact Modifiers"]
    DamageCalc --> Feedback["Floating DMG Number, Hit Flash, Slash VFX, Audio"]
    Feedback --> EnemyState{"Enemy HP <= 0?"}
    EnemyState -->|No| Telegraph["Enemy Telegraphs Attack (Red Floor Ring)"]
    Telegraph --> Defense
    Telegraph --> Evade
    EnemyState -->|Yes| DropLoot["XP + Col + 3D Weapon/Artifact/Material Drop + Seal Kill"]
```

---

## 4. Controls & Ergonomics Matrix

Designed around standard **one-hand ergonomic WASD combat bindings** plus effortless **360° Mouse Drag / FPP / TPP camera control**, with full clickable HUD button equivalents:

| Action | Key / Mouse Input | Notes |
| :--- | :--- | :--- |
| Move | `W`, `A`, `S`, `D` | Camera/eye-aligned directional movement |
| Sprint / Dodge Roll | `Shift` (Tap = Dodge Roll, Hold = Sprint) | Dodge consumes 16 Stamina & grants i-frames |
| Jump / Swim Up | `Space` | Works on terrain, bridges, roofs, & water |
| Camera Orbit 360° | `Mouse Drag`, `Arrow Keys`, or `Mouse Look` | Drag anywhere in viewport without losing cursor |
| Toggle TPP ↔ FPP POV | `V`, `F5`, or `Scroll Wheel In/Out` | Switches smoothly between Over-the-Shoulder TPP & 3D FPP Viewmodel |
| Light Attack (3-Hit Combo) | `Left Click` (Click/Hold) or `J` | Generates Sword Skill Energy (`SP`) & `Soul Gauge` |
| Guard / Timed Parry | `Right Click` (Hold) or `K` | Blocking within 0.34s of impact triggers **PARRY!** |
| Sword Skills 1–6 | `Q` (Lunge), `E` (360° AoE), `R` (Wave), `1` (Blink), `2` (Heal/Aegis), `3` (Overdrive + Switch!) | Weapon-specific skills + glowing trails |
| SAO Ultimate Burst | `X` or `4` (at 100% Soul Gauge) | *Starburst Stream* / *Mother's Rosario* / *Eclipse Finale* |
| Lock-On / Cycle Target | `Tab` or `T` | Places rotating SAO target reticle on nearest mob |
| Interact / Pickup / Chests | `F` | Open World Chests, pick up loot, enter houses, use Forge/Shop/Mirror |
| Quick Potion / TP Crystal | `5` (HP Potion), `6` (Teleport Crystal) | Instant recovery or warp to Town Fountain |
| Panels & Chat | `I` (Gear), `M` (Map), `L` (Quests), `C` (Avatar Studio), `Enter` (Chat), `Esc` (Close) | Sleek translucent SAO modal overlays |

---

## 5. HUD & UI Layout Design (Minimalist Uncluttered SAO Aesthetic)

Instead of noisy floating buttons blocking the 3D scene, the HUD keeps the viewport open and focused:
1. **Top-Left Slim Player Frame**:
   - Character Name + Level + Archetype + Dual-Wield badge.
   - Segmented **HP Bar** (Emerald → Amber → Crimson), **SP Bar**, **Stamina Bar**, **XP Bar**, and active **Overdrive/Aegis Buff** timer.
2. **Top-Center Compass, Single Objective Ribbon & Target/Boss Bar**:
   - Real-time directional compass (`N/NE/E/...`) + current Biome Zone label.
   - Single active guidance line (`↗ Break Emerald Meadow Seal (0/3) (136m)`) pointing toward the next unbroken Floor Seal or Grand Citadel.
   - Contextual Target Box (expands into iconic **3-Layer Multi-Bar Display** Green → Yellow → Red with `x3` counter during Boss fights!).
3. **Top-Right Compact Minimap + Collapsible Drawer**:
   - Circular radar showing Safe Zone, Lake, Floor Seals, Citadel, nearby Mobs, Loot Drops, AI Party dots, and exact eye-direction player arrow.
   - 3 crisp pill toggles (`TPP/FPP`, `Menu`, `Map`) — clicking `Menu` opens the collapsible drawer containing Gear, Quests, Bestiary, Avatar Studio, Graphics/Audio/Time/MP toggles, Party Recruitment, and Controls Guide.
4. **Bottom-Center Ergonomic Skill Bar**:
   - `Q`, `E`, `R`, `1`, `2`, `3`, Ultimate `X`, and Potion `5` with live SP/cooldown indicators.
5. **Bottom-Left Auto-Fading Chat & Event Feed**:
   - Compact translucent log that gently fades when idle so the world stays uncluttered (`[Enter]` to focus & send messages).
6. **Context Interaction Prompt**:
   - Floating prompt appears only when near an NPC, Chest, Waystone, or Door (`[F] Open Adventurer Starter Chest`, `[F] Lisbeth's Blacksmith Forge`).
