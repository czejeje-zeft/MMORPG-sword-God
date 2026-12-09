# 04 — Bestiary (24 Monsters), Boss Encounters & Combat System

## 1. Complete 24-Monster Bestiary (Exceeds "At Least 20")

Every monster species features a distinct **procedural 3D articulated model**, distinct silhouette/colors, idle & attack animations, telegraph behavior, and specific loot drops.

### Tier 1: Emerald Starter Meadows (Lv 1–4)
| # | Monster Name | Lv | HP | Behavior & Attack Pattern | Signature Drops |
| :-: | :--- | :-: | :-: | :--- | :--- |
| **1** | **Frenzy Boar** | 1 | 70 | Neutral->Aggressive on sight; glows red & charges straight line | *Boar Meat, Tusk, Annealed Iron Blade (Uncommon)* |
| **2** | **Meadow Dire Wolf** | 2 | 95 | Fast hunter; circles slightly then lunges with bite | *Wolf Pelt, Fang, Windstrider Feather (Artifact - Rare)* |
| **3** | **Horned Meadow Stag** | 3 | 135 | Neutral until attacked; high-knockback antler sweep | *Boar Meat, Steel Foil (Rapier)* |
| **4** | **Little Nepenthes** | 3 | 110 | Stationary ambush plant; releases radial poison spore ring | *Nepenthes Nectar, Forest Spirit Core (Artifact)* |
| **5** | **Goblin Scavenger** | 4 | 140 | Humanoid with club; darts in, dodges back briefly at <25% HP | *Col Pouch, Goblin Dirk, Iron Kite Shield* |

### Tier 2: Whispering Pine & Ancient Forest (Lv 5–9)
| # | Monster Name | Lv | HP | Behavior & Attack Pattern | Signature Drops |
| :-: | :--- | :-: | :-: | :--- | :--- |
| **6** | **Shadow Lynx** | 5 | 185 | Agile stealth stalker; sudden pounce leap slash | *Lynx Claw, Shadow Fang (Dagger), Vampiric Fang (Artifact)* |
| **7** | **Forest Treant Sapling** | 6 | 260 | Heavy bark defense; slow windup seismic root slam | *Ancient Timber, Heart of Aincrad Shard (Artifact)* |
| **8** | **Venom Spider** | 6 | 190 | 8-leg animated arachnid; shoots web glob slowing player 25% | *Spider Silk, Antidote Crystal, Twin Viper Daggers* |
| **9** | **Kobold Sentinel** | 7 | 280 | Armored axe+shield warrior; blocks front unless flanked or Skill-broken | *Iron Ore, Kobold Axe, Heavy Kite Shield* |
| **10** | **Mossback Dire Bear** | 8 | 360 | Towering bruiser; wide sweeping double-claw AoE cone | *Bear Hide, Titan Broadsword (Rare)* |
| **11** | **Mist Stalker Wraith** | 9 | 290 | Floating spectral robes; phases and fires dark drain orb | *Ectoplasm Core, Dark Repulser Shard, Chrono Hourglass (Artifact)* |

### Tier 3: Crystal Lake, Riverbanks & Sunken Ruins (Lv 8–13)
| # | Monster Name | Lv | HP | Behavior & Attack Pattern | Signature Drops |
| :-: | :--- | :-: | :-: | :--- | :--- |
| **12** | **River Snapper Turtle** | 8 | 330 | Armored lake edge tank; retreats into shell for 2s damage reduction | *Turtle Shell Plate, Crystal of the Lake (Artifact)* |
| **13** | **Azure Slime Kinglet** | 9 | 250 | Translucent bouncing gel cube/sphere; splash slam | *Azure Gel, Healing Potion (Mid), Frostbite Rune (Artifact)* |
| **14** | **Lake Serpent Wyrmling** | 10 | 380 | Segmented sinuous water serpent; water jet lunge | *Serpent Scale, Lambent Light (Rapier - Rare)* |
| **15** | **Ruin Stone Golem** | 11 | 520 | Floating rune-joined stone titan; heavy ground stomp shockwave | *Rune Core, Dawnbreak Mace, Aegis Prism (Artifact)* |
| **16** | **Siren Harpy** | 12 | 350 | Winged coastal aerial mob; circles overhead then swoops | *Harpy Plume, Windstrider Feather, Valkyrie Lance (Rare)* |

### Tier 4: Obsidian Highlands & Ashlands (Lv 13–18)
| # | Monster Name | Lv | HP | Behavior & Attack Pattern | Signature Drops |
| :-: | :--- | :-: | :-: | :--- | :--- |
| **17** | **Obsidian Gargoyle** | 14 | 580 | Stone-winged highland sentinel; dive slam + shock ring | *Obsidian Shard, Karakurenai Katana (Rare)* |
| **18** | **Ashland Minotaur** | 15 | 740 | Giant horned bull brute; spinning greataxe whirlwind telegraph | *Minotaur Horn, Crimson Cleaver (Epic)* |
| **19** | **Flame Drake Wyvern** | 16 | 820 | Winged red drake; sweeps tail & telegraphs fiery cone breath | *Drake Scale, Phoenix Tear (Artifact - Epic)* |
| **20** | **Dread Knight** | 17 | 880 | Corrupted black-plated swordsman; actually performs glowing Sword Skills! | *Dread Crest, Elucidator (Epic 1H Sword)* |
| **21** | **Crystal Chimera** | 18 | 960 | Apex lion-serpent hybrid; 2-hit lunge + crystal shard burst | *Chimera Core, Astral Crystal Blade, Thunderclap Signet (Artifact)* |

### Tier 5: Mini-Bosses & Floor 1 Boss (Lv 12–22)
| # | Monster Name | Lv | HP | Biome / Arena | Signature Drops & Mechanics |
| :-: | :--- | :-: | :-: | :--- | :--- |
| **22** | **Nepenthes Queen** *(Mini-Boss)* | 12 | 1,450 | Deep Forest Clearing | Massive flower maw; summons 2 Little Nepenthes + poison waves; drops **Forest Spirit Core** & **Rare Weapon** |
| **23** | **Nicholas the Frost Sentinel** *(Mini-Boss)* | 16 | 2,400 | Sunken Ruins Sanctum | Giant crystal-armored knight; frostnova AoE rings; drops **Phoenix Tear** & **Frostbite Rune** |
| **24** | **Illfang the Kobold Lord** *(Floor 1 Boss)* | 22 | 5,400 *(3×1,800 Bars)* | Grand Labyrinth Citadel | **3-Phase SAO Boss**: Phase 1 (Green HP): Axe & Buckler + summons 2 Ruin Kobolds; Phase 2 (Yellow HP): Faster leap slams; Phase 3 (Red HP <33%): **Throws down Axe/Buckler & draws glowing Nodachi Katana** with sweeping crimson Sword Skills! **Last Attack Bonus**: **Coat of Midnight / Sovereign Relic + Legendary Weapon!** |

---

## 2. Monster AI State Machine

```mermaid
stateDiagram-v2
    [*] --> IdlePatrol
    IdlePatrol --> AlertAggro: "Player enters aggroRadius (outside Safe Zone)"
    AlertAggro --> Chase: "Move toward target using spatial obstacles"
    Chase --> TelegraphWindup: "Within attackRange & cooldown ready"
    TelegraphWindup --> ExecuteStrike: "Windup timer ends (0.6s-1.2s red ground ring/glow)"
    ExecuteStrike --> Chase: "Apply DMG unless Player Dodged or Parried"
    TelegraphWindup --> Staggered: "Hit by Player Timed Parry! (2.2s stun + 1.5x DMG taken)"
    Staggered --> Chase: "Recovery"
    Chase --> LeashReturn: "Distance from homeSpawn > 42m OR Target/Mob enters Safe Zone"
    AlertAggro --> LeashReturn: "Target leaves range"
    LeashReturn --> IdlePatrol: "Reached home & HP regenerated"
    Chase --> Dead: "HP <= 0"
    Staggered --> Dead: "HP <= 0"
    Dead --> RespawnWait: "Shatter VFX + Drop 3D Loot (Respawn 25s-60s)"
```

---

## 3. Ergonomic 7-Skill Combat System, Timed Parry & Dual Blades

Players wield **7 Ergonomic Combat Skills** mapped around `WASD` (`Q, E, R, 1, 2, 3` + Ultimate `X`/`4`) whose names, damage curves, and trail VFX adapt to your equipped weapon class and Dual-Wield stance:
- **`[Q]` Fast Gap-Closer Lunge**: *Sonic Leap* / *Linear* (Rapier) / *Tsujikaze* (Katana) / *Double Circular* (Dual Blades).
- **`[E]` 360° AoE Shockwave**: *Cyclone Tempest* / *Earthsplitter* (Greataxe) — expanding cyan-emerald ground shockwave striking all surrounding enemies.
- **`[R]` Ranged Sword Wave Projectile**: *Astral Crescent Wave* / *Starlight Lance* (Rapier) — fires a piercing energy crescent 20m along your exact eye look direction, adapting cleanly to sloped terrain.
- **`[1]` Shadow Blink Strike**: Instant i-frame dash behind/beside the forward target with burst strike (collision-clamped safely).
- **`[2]` Sacred Healing & Aegis Barrier Aura**: Restores `35% Max HP` immediately and projects a 6.5s wireframe Aegis dome cutting incoming damage by 50%.
- **`[3]` Crimson Overdrive + Party Switch!**: Grants `+40% ATK` and `+25% Move Speed` for 8s AND commands your active AI Party Ally to execute a **Switch!** dash strike (`+35%` next skill damage).
- **`[X / 4]` SAO Ultimate Burst (`100% Soul Gauge`)**: Unleashes *Starburst Stream* (Dual Blades, 8-hit vortex), *Mother's Rosario* (Rapier), or *Eclipse Finale* with dual shockwaves and camera shake!

### Timed Parry Mechanics
Holding Guard (`RMB` / `K`) reduces incoming damage by 70% (`86%` with a Shield equipped) at a small Stamina cost (attacking or casting a skill exits guard cleanly). Raising Guard within **0.34s** before a monster's telegraphed strike triggers a golden **PARRY!** ring, negating 100% damage, refunding `+24 SP` and `+25% Soul Gauge`, and **staggering the monster for 2.4 seconds** (`1.5×` critical vulnerability)! Aquatic monsters project their red telegraph rings clearly above the water surface so timed parries remain readable in Crystal Lake.
